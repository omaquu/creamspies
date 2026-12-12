"""Exercise the packer in an isolated copy with unrelated local files."""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from runpy import run_path
from shutil import copyfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as work:
    base = Path(work)
    for directory in ('', 'tests', 'dist', 'assets/pbr'):
        folder = base / directory
        folder.mkdir(parents=True, exist_ok=True)
        for source in (root / directory).iterdir():
            if source.is_file() and source.suffix not in ('.zip', '.png'):
                # Populate empty placeholders; only the test packer needs actual code.
                if source == root / 'tests/package.py':
                    copyfile(source, folder / source.name)
                else:
                    (folder / source.name).write_text('fixture')
    unrelated = ['local.json', 'draft.md', 'personal.js', 'tests/notes.py']
    for filename in unrelated:
        (base / filename).write_text('not part of the game')
    with redirect_stdout(StringIO()):
        run_path(str(base / 'tests/package.py'), run_name='__main__')
    with ZipFile(base / 'dist/Cream Spies - Project.zip') as archive:
        included = {name.removeprefix('CreamSpies/') for name in archive.namelist()}
        assert included.isdisjoint(unrelated), included.intersection(unrelated)
        assert {'main.js', 'dist/Cream Spies.html', 'tests/package_test.py'} <= included
print('PASS: release archive excludes unrelated files')
