"""Provision the TODO environments from a dedicated Resend key file."""
import argparse
import hmac
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

from provision import REPO, REPO_ID, TARGETS

SECRET = "SMTP_PASSWORD"
API = "secretmanager.googleapis.com"


def command(tool, *args, payload=None):
    binary = shutil.which(tool)
    if not binary:
        raise SystemExit(f"Missing {tool} on PATH.")
    env = dict(os.environ, CLOUDSDK_CORE_DISABLE_FILE_LOGGING="true",
               CLOUDSDK_CORE_LOG_HTTP="false", CLOUDSDK_CORE_DISABLE_USAGE_REPORTING="true",
               GH_PROMPT_DISABLED="1", GH_HOST="github.com")
    env.pop("GH_DEBUG", None)
    try:
        proc = subprocess.run([binary, *args], input=payload, capture_output=True,
                              timeout=180, env=env, check=False)
    except (OSError, subprocess.TimeoutExpired):
        raise SystemExit(f"{tool} unavailable or timed out.") from None
    if proc.returncode:
        # Never forward a response body, command line, OAuth credential or secret.
        reason = "Check access and authentication"
        for marker, message in [
            (b"credentials.db", "The gcloud credentials directory is not writable"),
            (b"ProxyError", "The network proxy refused the connection"),
            (b"PERMISSION_DENIED", "Account lacks permission"),
            (b"auth login", "Sign in with the project administrator account"),
        ]:
            if marker in proc.stderr:
                reason = message
                break
        action = "configure Firebase email" if tool == "node" else " ".join(args[:2])
        raise SystemExit(f"{tool} {action} failed. {reason}.")
    return proc.stdout.strip()


def read_key(path):
    try:
        raw = Path(path).read_bytes()
        encoding = "utf-16" if raw.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
        key = raw.decode(encoding).strip().encode("ascii")
    except (OSError, UnicodeError):
        raise SystemExit("Cannot read the Resend key file. Check its path and encoding.") from None
    if not re.fullmatch(rb"re_[a-zA-Z0-9_-]{16,}", key):
        raise SystemExit("Expected a file containing a single usable Resend key.")
    return key


def setup(key_file, account=None, apply=False, run=command, *, secret_manager_only=False):
    if account and not re.fullmatch(r"[\w.+-]+@[\w.-]+", account, flags=re.ASCII):
        raise SystemExit("Invalid Google account name.")
    account_args = [f"--account={account}"] if account else []

    def cloud(project, *args, payload=None):
        return run("gcloud", *args, "--project=" + project, "--quiet", *account_args, payload=payload)

    def version(project):
        return cloud(project, "secrets", "versions", "access", "latest", "--secret=" + SECRET)

    def gh(env, *args, payload=None):
        return run("gh", "secret", *args, "--app", "actions", "--env", env,
                   "--repo", REPO, payload=payload)

    def present(env):
        rows = json.loads(gh(env, "list", "--json", "name"))
        return any(row["name"] == SECRET for row in rows)

    # Verify both targets before reading any credentials or changing either project.
    plan = []
    for env, (project, number) in TARGETS.items():
        print(f"Checking {env} ({project})", flush=True)
        info = json.loads(cloud(project, "projects", "describe", project, "--format=json"))
        if str(info["projectNumber"]) != number or info["projectId"] != project:
            raise SystemExit("Unexpected Google Cloud project.")
        services = json.loads(cloud(project, "services", "list", "--enabled",
                                    "--filter=config.name=" + API, "--format=json"))
        enabled = any(item["config"]["name"] == API for item in services)
        print(f"{env} | Secret Manager enabled = {enabled}")
        plan.append((env, project, enabled))
    if not secret_manager_only:
        repo = json.loads(run("gh", "api", "repos/" + REPO))
        if str(repo["id"]) != REPO_ID or not repo["permissions"]["admin"]:
            raise SystemExit("Repository admin access is required.")
        for env in TARGETS:
            policy = json.loads(run("gh", "api", f"repos/{REPO}/environments/{env}"))
            if not (policy.get("deployment_branch_policy") or {}).get("custom_branch_policies"):
                raise SystemExit("Expected deployment restrictions are missing.")
            if env == "production" and not any(r["type"] == "required_reviewers" for r in policy["protection_rules"]):
                raise SystemExit("Production reviewer protection is missing.")
            print(f"{env} | GitHub secret exists = {present(env)}")
    if not apply:
        print("Preflight only. No secret payloads read and no changes made.")
        return

    key = read_key(key_file)
    # Check for a conflict in either existing store before creating a new version.
    pending = []
    for env, project, enabled in plan:
        if not enabled:
            cloud(project, "services", "enable", API)
        secrets = json.loads(cloud(project, "secrets", "list", "--format=json"))
        exists = any(s["name"].endswith("/" + SECRET) for s in secrets)
        if exists and json.loads(cloud(project, "secrets", "versions", "list", SECRET, "--format=json")):
            if not hmac.compare_digest(version(project), key):
                raise SystemExit(f"{env} already has a different key. Existing version preserved.")
        else:
            pending.append((env, project, exists))
    for env, project, exists in pending:
        print(f"Configuring {env}", flush=True)
        if not exists:
            cloud(project, "secrets", "create", SECRET, "--replication-policy=automatic")
        if not json.loads(cloud(project, "secrets", "versions", "list", SECRET, "--format=json")):
            cloud(project, "secrets", "versions", "add", SECRET, "--data-file=-", payload=key)
        if not hmac.compare_digest(version(project), key):
            raise SystemExit(f"{env} Secret Manager version does not match the key file.")
    print("Verified SMTP_PASSWORD in both TODO Secret Manager projects.")
    if secret_manager_only:
        return
    for env, project, _ in plan:
        if not present(env):
            gh(env, "set", SECRET, payload=key)
            if not present(env):
                raise SystemExit(f"{env} GitHub secret was not created.")
            print(f"{env} GitHub secret created and metadata verified.")
        else:
            print(f"{env} GitHub secret exists. Preserved without reading or replacing it.")
        token = cloud(project, "auth", "print-access-token")
        conf = Path(__file__).with_name("configure-mail.mjs")
        data = json.dumps({"accessToken": token.decode("ascii"), "key": key.decode("ascii")}).encode()
        result = run("node", str(conf), project, "--gcloud-smtp", payload=data)
        if result != b"Resend":
            raise SystemExit(f"{env} relay verification failed.")
        print(f"{env} Secret Manager version and Firebase SMTP settings verified.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--key-file", required=True, type=Path, help="Path to the TODO Resend key outside this repository.")
    parser.add_argument("--secret-manager-only", action="store_true", help="Skip GitHub and Firebase configuration.")
    parser.add_argument("--account", help="Use this gcloud account without changing the active one.")
    parser.add_argument("--apply", action="store_true")
    options = parser.parse_args()
    try:
        setup(options.key_file, options.account, options.apply, secret_manager_only=options.secret_manager_only)
    except (KeyError, ValueError, TypeError, AttributeError):
        sys.exit("Unexpected tool response. No private output shown.")
