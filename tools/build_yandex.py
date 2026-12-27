"""The archive of «Под клетками» for the console of Yandex Games: the game as it is plus their SDK.

    python3 tools/build_yandex.py            # from the last commit → out/pod-kletkami-yandex.zip
    python3 tools/build_yandex.py --here     # from the files as they are now, committed or not
    python3 tools/build_yandex.py --here DIR # also unpacked into DIR (must not exist): the tests run it

What differs from a plain page (index.html): the SDK script /sdk.js, which only their server has; data-platform="yandex", by
which the game knows where it is; src/app/yandex.js instead of main.js as the entry point.
Checked here against their requirements: index.html in the root, no spaces or Cyrillic in the names, under 100 MB unpacked.
"""
import io, pathlib, re, subprocess, sys, tarfile, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
PARTS = ['index.html', 'src', 'ui', 'sprites']
ZIP = ROOT/'out'/'pod-kletkami-yandex.zip'
CHANGES = [('<html lang="ru">', '<html lang="ru" data-platform="yandex">'),
           ('<link rel="stylesheet" href="src/styles.css">', '<script src="/sdk.js"></script>\n<link rel="stylesheet" href="src/styles.css">'),
           ('<script type="module" src="src/app/main.js"></script>', '<script type="module" src="src/app/yandex.js"></script>')]

def files(here):
    if here:
        out = {}
        for p in PARTS:
            for f in ([ROOT/p] if (ROOT/p).is_file() else sorted((ROOT/p).rglob('*'))):
                if f.is_file() and not f.name.startswith('.'): out[f.relative_to(ROOT).as_posix()] = f.read_bytes()
        return out
    tar = subprocess.run(['git', '-C', str(ROOT), 'archive', 'HEAD', *PARTS], capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        return {m.name: t.extractfile(m).read() for m in t.getmembers() if m.isfile()}

def build(here=False):
    got = files(here); page = got['index.html'].decode()
    for a, b in CHANGES:
        if page.count(a) != 1: sys.exit(f'index.html has changed, there must be exactly one {a}')
        page = page.replace(a, b)
    got['index.html'] = page.encode()
    if 'src/app/yandex.js' not in got: sys.exit('there is no src/app/yandex.js: is it committed?')
    bad = [n for n in got if not re.fullmatch(r'[A-Za-z0-9._/-]+', n)]
    if bad: sys.exit(f'names Yandex Games does not take: {bad}')
    size = sum(map(len, got.values()))
    if size > 100 * 2**20: sys.exit(f'{size / 2**20:.1f} MB unpacked, Yandex Games takes 100')
    return got, size

if __name__ == '__main__':
    args = sys.argv[1:]; here = '--here' in args; to = [a for a in args if not a.startswith('--')]
    got, size = build(here)
    if to:
        out = pathlib.Path(to[0]); out.mkdir(parents=True)
        for n, b in got.items(): (out/n).parent.mkdir(parents=True, exist_ok=True); (out/n).write_bytes(b)
        print(f'{out}: {len(got)} files, {size / 2**20:.1f} MB')
    else:
        ZIP.parent.mkdir(exist_ok=True)
        with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
            for n, b in got.items(): z.writestr(n, b)
        what = 'the files as they are now' if here else subprocess.run(['git', '-C', str(ROOT), 'log', '-1', '--format=%h %s'], capture_output=True, text=True).stdout.strip()
        print(f'{ZIP}: {len(got)} files, {size / 2**20:.1f} MB unpacked, {ZIP.stat().st_size / 2**20:.1f} MB zipped, from {what}')
