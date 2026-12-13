"""One-time setup. Defaults to a local plan, never changes billing or release gates."""
import argparse
import base64
import os
import secrets
import json
from pathlib import Path
import shutil
import subprocess

TARGETS = {
    "test": ("todo-test-3e90b", "765749504763"),
    "production": ("todo-c739d", "280606548665"),
}
REPO = "jmor119/todo"
OWNER_ID = "9622683"
REPO_ID = "1494331037"
REGION = "australia-southeast1"
POOL = "loops-github"
ISSUER = "https://token.actions.githubusercontent.com"


def policy(target):
    refs = "assertion.ref.startsWith('refs/tags/v')"
    if target == "test":
        refs = f"(assertion.ref == 'refs/heads/main' || {refs})"
    return " && ".join([
        f"assertion.repository_id == '{REPO_ID}'",
        f"assertion.repository_owner_id == '{OWNER_ID}'",
        f"assertion.environment == '{target}'",
        "assertion.event_name in ['push','workflow_dispatch']",
        f"assertion.workflow_ref == '{REPO}/.github/workflows/ci.yml@' + assertion.ref",
        f"assertion.job_workflow_ref == '{REPO}/.github/workflows/deploy.yml@' + assertion.ref",
        refs,
    ])


def command(tool, *args, data=None):
    executable = shutil.which(tool)
    if not executable:
        raise SystemExit(f"Install and authenticate {tool} first.")
    env = dict(os.environ, CLOUDSDK_CORE_DISABLE_FILE_LOGGING="true", CLOUDSDK_CORE_LOG_HTTP="false",
               CLOUDSDK_CORE_DISABLE_USAGE_REPORTING="true", GH_PROMPT_DISABLED="1", GH_HOST="github.com")
    env.pop("GH_DEBUG", None)
    result = subprocess.run([executable, *args], input=data, text=True, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=False, env=env, timeout=300)
    if result.returncode:
        raise SystemExit(f"{tool} {' '.join(args[:2])} failed. Check account, permissions and project prerequisites.")
    return result.stdout.strip()


def provision_cipher(project, runtime, records):
    """Generate a fresh encryption key once per project. Never read an existing payload."""
    name = "LOOPS_DATA_KEY"
    known = records("secrets", "list", "--filter=name:" + name)
    found = any(item["name"].endswith("/" + name) for item in known)
    if not found:
        value = base64.b64encode(secrets.token_bytes(32)).decode("ascii")
        command("gcloud", "secrets", "create", name, "--replication-policy=automatic",
                "--data-file=-", "--project=" + project, "--quiet", data=value)
    versions = records("secrets", "versions", "list", name)
    if len(versions) != 1 or versions[0].get("state") != "ENABLED" or not versions[0]["name"].endswith("/1"):
        raise SystemExit("Review the existing encryption key versions. No key was replaced.")
    records("secrets", "add-iam-policy-binding", name, "--member=serviceAccount:" + runtime,
            "--role=roles/secretmanager.secretAccessor", "--condition=None")


def setup(target, apply, deploy_test=False):
    if deploy_test and (target != "test" or not apply):
        raise SystemExit("--deploy-test requires test --apply.")
    project, number = TARGETS[target]
    runtime = f"loops-runtime@{project}.iam.gserviceaccount.com"
    deploy = f"loops-deploy@{project}.iam.gserviceaccount.com"
    pool_path = f"projects/{number}/locations/global/workloadIdentityPools/{POOL}"
    provider = f"{pool_path}/providers/actions"
    print(f"{target} | {project} | {REGION} | {REPO}")
    print("Runtime", runtime, "Deployment", deploy)
    print("Federation condition", policy(target))
    if not apply:
        print("Plan only. Enable services, create Firestore, registry and identities, configure GitHub environment variables.")
        return

    def cloud(*args):
        return command("gcloud", *args, "--project=" + project, "--quiet", "--format=json")

    def gh(*args, data=None):
        return command("gh", *args, data=data)

    def records(*args):
        return json.loads(cloud(*args) or "[]")

    cfg = json.loads((Path(__file__).resolve().parents[1] / "private" / (project + ".json")).read_text("utf-8"))
    if cfg.get("projectId") != project or not cfg.get("appId", "").startswith("1:" + number + ":web:"):
        raise SystemExit("Missing matching public web configuration.")
    repo = json.loads(gh("api", "repos/" + REPO))
    if str(repo["id"]) != REPO_ID or str(repo["owner"]["id"]) != OWNER_ID or not repo["permissions"]["admin"]:
        raise SystemExit("Expected repository and admin access required.")
    if str(records("projects", "describe", project)["projectNumber"]) != number:
        raise SystemExit("Wrong project.")
    if not records("billing", "projects", "describe", project).get("billingEnabled"):
        raise SystemExit("No billing linked. This script never links billing.")
    path = "repos/" + REPO + "/environments/" + target
    meta = json.loads(gh("api", path))
    if not (meta.get("deployment_branch_policy") or {}).get("custom_branch_policies"):
        raise SystemExit("Missing environment restrictions.")
    if target == "production" and not any(rule["type"] == "required_reviewers" for rule in meta["protection_rules"]):
        raise SystemExit("Missing production reviewer.")
    allowed = {("tag", "v*")}
    if target == "test":
        allowed.add(("branch", "main"))
    rules = json.loads(gh("api", path + "/deployment-branch-policies"))
    if rules["total_count"] != len(allowed) or {(r["type"], r["name"]) for r in rules["branch_policies"]} != allowed:
        raise SystemExit("Unexpected deployment branches or tags.")
    print("Enabling project services.")
    cloud("services", "enable", *[s + ".googleapis.com" for s in [
        "firestore", "firebaserules", "secretmanager", "run", "artifactregistry", "iam", "iamcredentials",
        "sts", "firebasehosting", "firebase", "identitytoolkit", "cloudresourcemanager"]])
    databases = records("firestore", "databases", "list")
    existing = next((db for db in databases if db["name"].endswith("/(default)")), None)
    if existing:
        if existing["type"] != "FIRESTORE_NATIVE" or existing["locationId"] != REGION:
            raise SystemExit("Existing database differs from the plan. No database was changed.")
    else:
        cloud("firestore", "databases", "create", "--database=(default)", "--location=" + REGION,
              "--type=firestore-native", "--delete-protection")
    repos = records("artifacts", "repositories", "list", "--location=" + REGION)
    registry = next((r for r in repos if r["name"].endswith("/loops")), None)
    if not registry:
        cloud("artifacts", "repositories", "create", "loops", "--repository-format=docker", "--location=" + REGION)
    elif registry["format"] != "DOCKER":
        raise SystemExit("Unexpected registry format.")
    print("Configuring separate runtime and deployment identities.")
    accounts = {a["email"] for a in records("iam", "service-accounts", "list")}
    for address in [runtime, deploy]:
        if address not in accounts:
            cloud("iam", "service-accounts", "create", address.split("@")[0])
    provision_cipher(project, runtime, records)
    for account, roles in [(runtime, ["datastore.user"]), (deploy, [
            "run.admin", "firebasehosting.admin", "firebaserules.admin",
            "serviceusage.serviceUsageConsumer", "firebase.viewer"])]:
        for role in roles:
            cloud("projects", "add-iam-policy-binding", project, "--member=serviceAccount:" + account,
                  "--role=roles/" + role, "--condition=None")
    cloud("iam", "service-accounts", "add-iam-policy-binding", runtime,
          "--member=serviceAccount:" + deploy, "--role=roles/iam.serviceAccountUser")
    cloud("artifacts", "repositories", "add-iam-policy-binding", "loops", "--location=" + REGION,
          "--member=serviceAccount:" + deploy, "--role=roles/artifactregistry.writer")
    pools = ("iam", "workload-identity-pools")
    if not any(p["name"] == pool_path for p in records(*pools, "list", "--location=global")):
        cloud(*pools, "create", POOL, "--location=global")
    args = ["--location=global", "--workload-identity-pool=" + POOL]
    providers = records(*pools, "providers", "list", *args)
    mapping = {"google.subject": "assertion.sub", "attribute.repository_id": "assertion.repository_id"}
    if not providers:
        cloud(*pools, "providers", "create-oidc", "actions", *args, "--issuer-uri=" + ISSUER,
              "--attribute-mapping=" + ",".join(k + "=" + v for k, v in mapping.items()),
              "--attribute-condition=" + policy(target))
    elif (len(providers) != 1 or providers[0]["name"] != provider or
          providers[0].get("oidc", {}).get("issuerUri") != ISSUER or
          providers[0].get("attributeCondition") != policy(target) or
          providers[0].get("attributeMapping") != mapping):
        raise SystemExit("Existing federation differs from the plan. Review its trust before binding.")
    cloud("iam", "service-accounts", "add-iam-policy-binding", deploy,
          f"--member=principalSet://iam.googleapis.com/{pool_path}/attribute.repository_id/{REPO_ID}",
          "--role=roles/iam.workloadIdentityUser")
    for variable, value in {
        "FIREBASE_PROJECT": project,
        "RUNTIME_SERVICE_ACCOUNT": runtime,
        "FIREBASE_WEB_APP_ID": cfg["appId"],
        "DEPLOY_SERVICE_ACCOUNT": deploy,
        "WORKLOAD_IDENTITY_PROVIDER": provider,
    }.items():
        gh("variable", "set", variable, "--env", target, "--repo", REPO, data=value)
    if deploy_test:
        gh("variable", "set", "DEPLOY_TEST", "--repo", REPO, "--body", "true")
        gh("workflow", "run", "ci.yml", "--ref", "main", "--repo", REPO)
        print("Test deployment enabled and main build requested. Check Actions for the release result.")
    else:
        print("Environment configured. Release gates unchanged.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", choices=TARGETS)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--deploy-test", action="store_true", help="Enable automatic test releases and build main.")
    options = parser.parse_args()
    setup(options.target, options.apply, options.deploy_test)
