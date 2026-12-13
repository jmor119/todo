"""Compare packaged clients with the tested web artifact. Requires Python 3.10+."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('--windows', type=Path)
parser.add_argument('--apk', type=Path)
parser.add_argument('--bundle', type=Path)
args = parser.parse_args()
if not any((args.windows, args.apk, args.bundle)):
    parser.error('Choose at least one client artifact')
assets = {p.name: p.read_bytes() for p in Path('dist').iterdir() if p.is_file()}
if 'index.html' not in assets or 'app.js' not in assets:
    raise SystemExit('Web build missing')

def compare(filename, read):
    for name, expected in assets.items():
        if read(name) != expected:
            raise SystemExit(f'{filename} contains stale or modified {name}')
    print(f'{filename}: verified {len(assets)} assets, SHA256 {sha256(filename.read_bytes()).hexdigest()}')

if args.windows:
    exe = args.windows / 'ClosingTheLoops.exe'
    if not exe.is_file():
        raise SystemExit('Missing Windows launcher')
    compare(exe, lambda name: (args.windows / 'app' / name).read_bytes())

for path, prefix, dex in [(args.apk, 'assets/', 'classes.dex'),
                          (args.bundle, 'base/assets/', 'base/dex/classes.dex')]:
    if path:
        with ZipFile(path) as archive:
            if dex not in archive.namelist() or archive.testzip():
                raise SystemExit(f'Invalid Android package {path}')
            compare(path, lambda name: archive.read(prefix + name))
