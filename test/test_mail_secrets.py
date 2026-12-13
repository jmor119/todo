import contextlib
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from mail_secrets import API, REPO_ID, SECRET, TARGETS, setup


class MailSetup(unittest.TestCase):
    def setUp(self):
        self.key_file = Path("synthetic.txt")
        self.key = b"re_" + b"z" * 30
        reader = patch.object(Path, "read_bytes", return_value=self.key + b"\r\n")
        self.read_file = reader.start()
        self.addCleanup(reader.stop)
        self.values = {}
        self.enabled = {TARGETS["test"][0]}
        self.tools = set()
        self.projects = dict(TARGETS.values())
        self.github = set()
        self.reads = []
        self.writes = []
        self.protected = True

    def cli(self, tool, *args, payload=None):
        self.tools.add(tool)
        self.assertNotIn(self.key.decode(), " ".join(args))
        if tool == "node":
            config = json.loads(payload)
            self.assertEqual(config["key"].encode(), self.key)
            self.assertEqual(config["accessToken"], "temp")
            self.assertEqual(args[-1], "--gcloud-smtp")
            self.writes.append(("relay", args[-2]))
            return b"Resend"
        if tool == "gh":
            if args[0] == "api":
                return json.dumps({"id": REPO_ID, "permissions": {"admin": True},
                                   "deployment_branch_policy": {"custom_branch_policies": True},
                                   "protection_rules": [{"type": "required_reviewers"}] if self.protected else []})
            env = args[args.index("--env") + 1]
            self.assertIn(env, TARGETS)
            if args[:2] == ("secret", "list"):
                return json.dumps([{"name": SECRET}] if env in self.github else [])
            self.assertEqual(args[:3], ("secret", "set", SECRET))
            self.assertEqual(payload, self.key)
            self.writes.append(("github", env))
            self.github.add(env)
            return b""
        self.assertEqual(tool, "gcloud")
        p = next(x.split("=")[1] for x in args if x.startswith("--project="))
        self.assertIn(p, self.projects)
        if args[:4] == ("secrets", "versions", "access", "latest"):
            self.assertIn("--secret=" + SECRET, args)
            self.reads.append(p)
            return self.values[p]
        if args[:2] == ("projects", "describe"):
            return json.dumps({"projectNumber": self.projects[p], "projectId": p})
        if args[:2] == ("services", "list"):
            return json.dumps([{"config": {"name": API}}] if p in self.enabled else [])
        if args[:2] == ("services", "enable"):
            self.assertEqual(args[2], API)
            self.enabled.add(p)
            self.writes.append(("enable", p))
            return b""
        if args[:2] == ("secrets", "list"):
            return json.dumps([{"name": "/secrets/" + SECRET}] if p in self.values else [])
        if args[:2] == ("secrets", "create"):
            self.writes.append(("create", p))
            return b""
        if args[:3] == ("secrets", "versions", "list"):
            return json.dumps([{"state": "ENABLED"}] if p in self.values else [])
        if args[:3] == ("secrets", "versions", "add"):
            self.assertIn("--data-file=-", args)
            self.assertEqual(payload, self.key)
            self.values[p] = payload
            self.writes.append(("version", p))
            return b""
        self.assertEqual(args[:2], ("auth", "print-access-token"))
        return b"temp"

    def apply(self, enabled=True, only=False):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            setup(self.key_file, apply=enabled, run=self.cli, secret_manager_only=only)
        self.assertNotIn(self.key.decode(), output.getvalue())

    def test_preview_never_fetches_payloads_or_writes(self):
        self.apply(False)
        self.read_file.assert_not_called()
        self.assertFalse(self.reads or self.writes)

    def test_repeatable_provisioning(self):
        self.apply()
        self.assertEqual(self.github, set(TARGETS))
        self.assertEqual(self.reads, list(self.projects))
        self.assertEqual(self.writes[-1], ("relay", TARGETS["production"][0]))
        self.writes.clear()
        self.apply()
        self.assertFalse(any(op in ("version", "github", "create") for op, _ in self.writes))

    def test_wrong_destination_key_stops_production(self):
        self.values[TARGETS["test"][0]] = b"different"
        with self.assertRaisesRegex(SystemExit, "different key"):
            self.apply()
        self.assertFalse(self.writes)

    def test_no_key_read_without_production_review(self):
        self.protected = False
        with self.assertRaisesRegex(SystemExit, "reviewer"):
            self.apply()
        self.read_file.assert_not_called()
        self.assertFalse(self.reads or self.writes)

    def test_placeholder_cannot_reach_either_environment(self):
        self.read_file.return_value = b"placeholder"
        with self.assertRaisesRegex(SystemExit, "usable Resend key"):
            self.apply()
        self.assertFalse(self.writes)

    def test_secret_manager_only_uses_gcloud_and_is_repeatable(self):
        self.read_file.return_value = (self.key.decode() + "\r\n").encode("utf-16")
        self.apply(only=True)
        self.assertEqual(self.values, dict.fromkeys(self.projects, self.key))
        self.assertEqual(self.reads, list(self.projects))
        self.assertIn(("enable", TARGETS["production"][0]), self.writes)
        self.writes.clear()
        self.apply(only=True)
        self.assertEqual(self.tools, {"gcloud"})
        self.assertFalse(self.writes)

    def test_production_conflict_does_not_write_test(self):
        prod = TARGETS["production"][0]
        self.enabled.add(prod)
        self.values[prod] = b"different"
        with self.assertRaisesRegex(SystemExit, "different key"):
            self.apply(only=True)
        self.assertFalse(self.writes)

    def test_wrong_project_number_stops_before_reading_key(self):
        self.projects[TARGETS["production"][0]] = "123"
        with self.assertRaisesRegex(SystemExit, "Unexpected Google Cloud project"):
            self.apply(only=True)
        self.read_file.assert_not_called()
        self.assertFalse(self.reads or self.writes)

    def test_multiple_keys_cannot_reach_either_environment(self):
        self.read_file.return_value = self.key + b"\n" + self.key
        with self.assertRaisesRegex(SystemExit, "single usable Resend key"):
            self.apply(only=True)
        self.assertFalse(self.reads or self.writes)

class DeploymentKey(unittest.TestCase):
    def test_create_one_cipher_key_and_grant_only_the_runtime(self):
        import base64
        import provision
        project = TARGETS["test"][0]
        runtime = "loops-runtime@" + project + ".iam.gserviceaccount.com"
        name = f"projects/{project}/secrets/LOOPS_DATA_KEY"
        flags = []
        def records(*args):
            if args[:2] == ("secrets","list"):
                return []
            if args[:3] == ("secrets","versions","list"):
                return [{"state":"ENABLED","name":name+"/versions/1"}]
            flags.append(args)
        with patch.object(provision, "command") as create:
            provision.provision_cipher(project, runtime, records)
        create.assert_called_once()
        value = create.call_args.kwargs["data"]
        self.assertEqual(len(base64.b64decode(value)), 32)
        self.assertNotIn(value, create.call_args.args)
        self.assertIn("--data-file=-",create.call_args.args)
        self.assertEqual(len(flags),1)
        self.assertIn("--member=serviceAccount:"+runtime,flags[0])
        self.assertIn("LOOPS_DATA_KEY",flags[0])

    def test_no_replacement_or_implicit_promotion(self):
        import provision
        rows = [{"name":"projects/test/secrets/LOOPS_DATA_KEY"}]
        with patch.object(provision, "command") as calls:
            with self.assertRaisesRegex(SystemExit, "existing encryption"):
                provision.provision_cipher("test","runtime",lambda *args: rows)
            with self.assertRaisesRegex(SystemExit, "requires test"):
                provision.setup("production",True,True)
            calls.assert_not_called()

class ConnectorSetup(unittest.TestCase):
    def test_source_clients_are_bound_to_the_project(self):
        import providers
        project = TARGETS["test"][0]
        doc = {"project": project, "sources":{"go":{"id":"example-id","secret":"example-secret"}}}
        providers.validate(doc, project)
        with self.assertRaises(SystemExit):
            providers.validate(doc, TARGETS["production"][0])
        doc["sources"]["go"]["url"]="https://example.test"
        with self.assertRaises(SystemExit):
            providers.validate(doc, project)
