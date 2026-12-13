import contextlib
import io
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from mail_secrets import API, REPO_ID, SECRET, TARGETS, setup


class MailSetup(unittest.TestCase):
    def setUp(self):
        self.source = "source-example"
        self.key = b"re_" + b"z" * 30
        self.values = {self.source: self.key}
        self.github = set()
        self.reads = []
        self.writes = []
        self.protected = True

    def cli(self, tool, *args, payload=None):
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
        if args[:4] == ("secrets", "versions", "access", "latest"):
            self.assertIn("--secret=" + SECRET, args)
            self.reads.append(p)
            return self.values[p]
        self.assertNotEqual(p, self.source)
        projects = dict(TARGETS.values())
        self.assertIn(p, projects)
        if args[:2] == ("projects", "describe"):
            return json.dumps({"projectNumber": projects[p], "projectId": p})
        if args[:2] == ("services", "list"):
            return json.dumps([{"config": {"name": API}}] if p == TARGETS["test"][0] else [])
        if args[:2] == ("services", "enable"):
            self.assertEqual(args[2], API)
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

    def apply(self, enabled=True):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            setup(self.source, apply=enabled, run=self.cli)
        self.assertNotIn(self.key.decode(), output.getvalue())

    def test_preview_never_fetches_payloads_or_writes(self):
        self.apply(False)
        self.assertFalse(self.reads or self.writes)

    def test_read_only_source_and_repeatable_provisioning(self):
        self.apply()
        self.assertEqual(self.github, set(TARGETS))
        self.assertEqual(self.reads, [self.source] + [p for p, _ in TARGETS.values()])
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
        self.assertFalse(self.reads or self.writes)

    def test_placeholder_cannot_reach_either_environment(self):
        self.values[self.source] = b"placeholder"
        with self.assertRaisesRegex(SystemExit, "usable Resend key"):
            self.apply()
        self.assertFalse(self.writes)
