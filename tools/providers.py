"""Install project-specific OAuth clients. No credentials are passed to GitHub."""
import argparse
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import URLError
from provision import command, REPO, REPO_ID, TARGETS

NAME = 'LOOPS_OAUTH_CONFIG'
SUPPORTED = {'google', 'microsoft', 'jira', 'go'}
SOCIAL = {'google.com', 'microsoft.com'}


def validate(document, project):
    if document.get('project') != project:
        raise SystemExit('Provider file belongs to another project.')
    for group, allowed in [('sources', SUPPORTED), ('social', SOCIAL)]:
        records = document.get(group, {})
        if not isinstance(records, dict) or not records.keys() <= allowed:
            raise SystemExit('Unknown provider or section.')
        for pair in records.values():
            if not isinstance(pair, dict) or pair.keys() != {'id', 'secret'}:
                raise SystemExit('Expected an OAuth client id and secret for each entry.')
            if any(not isinstance(v, str) or not 5 <= len(v) <= 2048 or any(c.isspace() for c in v)
                   for v in pair.values()):
                raise SystemExit('Check the OAuth client values.')
    if not document.get('social') and not document.get('sources'):
        raise SystemExit('No providers supplied.')


def identity(project, token, provider=None, values=None):
    address = f'https://identitytoolkit.googleapis.com/admin/v2/projects/{project}/defaultSupportedIdpConfigs'
    data = None
    if provider is not None:
        if provider not in SOCIAL:
            raise SystemExit('Unsupported identity provider.')
        address += '?idpId=' + provider
        data = json.dumps({'clientId':values['id'], 'clientSecret':values['secret'], 'enabled':True}).encode()
    request = Request(address, data, {'Authorization':'Bearer ' + token, 'Content-Type':'application/json'})
    try:
        with urlopen(request, timeout=25) as stream:
            result = json.load(stream)
    except (URLError, OSError, ValueError):
        raise SystemExit('Firebase provider operation failed. Verify the project and OAuth registration.') from None
    if provider is not None:
        if not result.get('enabled'):
            raise SystemExit('Firebase did not confirm activation.')
        return
    return {r['name'].split('/')[-1]: r for r in result.get('defaultSupportedIdpConfigs', [])}


def setup(target, apply):
    project, number = TARGETS[target]
    path = Path(__file__).resolve().parents[1] / 'private' / (project + '.providers.json')
    raw = json.loads(path.read_text(encoding='utf-8-sig'))
    validate(raw, project)
    sources, social = raw.get('sources', {}), raw.get('social', {})
    print(project, 'sources', sorted(sources), 'sign-in', sorted(social))
    if not apply:
        return
    def cloud(*args, data=None):
        return command('gcloud', *args, '--project='+project, '--quiet', data=data)
    repo = json.loads(command('gh', 'api', 'repos/'+REPO))
    if str(repo['id']) != REPO_ID or not repo['permissions']['admin']:
        raise SystemExit('Expected repository administrator.')
    if cloud('projects', 'describe', project, '--format=value(projectNumber)') != number:
        raise SystemExit('Unexpected project number.')
    def variable(name, value):
        command('gh', 'variable', 'set', name, '--repo', REPO, '--env', target, '--body', value)
    if social:
        token = cloud('auth', 'print-access-token')
        known = identity(project, token)
        for provider, pair in social.items():
            if provider in known:
                if not known[provider].get('enabled') or known[provider].get('clientId') != pair['id']:
                    raise SystemExit('Existing social provider differs. No replacement was attempted.')
            else:
                identity(project, token, provider, pair)
        variable('LOOPS_SOCIAL', ','.join(sorted(social)))
    if sources:
        names = cloud('secrets', 'list', '--format=value(name)')
        if not any(name.split('/')[-1] == NAME for name in names.splitlines()):
            cloud('secrets', 'create', NAME, '--replication-policy=automatic', '--data-file=-',
                  data=json.dumps(sources, separators=(',', ':')))
        # Never silently replace a deployed registration or activate a different version.
        value = cloud('secrets', 'versions', 'access', 'latest', '--secret='+NAME)
        if json.loads(value) != sources:
            raise SystemExit('Existing source configuration differs. Review rotation manually.')
        version = cloud('secrets', 'versions', 'describe', 'latest', '--secret='+NAME, '--format=value(name)').split('/')[-1]
        if not version.isdigit():
            raise SystemExit('Unknown OAuth configuration version.')
        cloud('secrets', 'add-iam-policy-binding', NAME, '--role=roles/secretmanager.secretAccessor',
              '--member=serviceAccount:loops-runtime@'+project+'.iam.gserviceaccount.com', '--condition=None')
        variable('LOOPS_OAUTH_VERSION', version)
    print('Provider configuration prepared. Deploy the updated API to apply.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', choices=TARGETS)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    try:
        setup(args.target, args.apply)
    except (OSError, TypeError, ValueError, AttributeError, KeyError):
        raise SystemExit('Check the private provider file and external account setup.') from None
