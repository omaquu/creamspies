"""Package the runnable game and source without caches, dev servers or private files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
# Explicit so a downloaded source tree can be repackaged safely without Git.
sources = '''
.gitattributes .gitignore ART.md QA.md README.md assets/pbr/README.md
package-lock.json package.json bundle.mjs index.html hud.css styles.css
actors.js briefing.js campaign.js celShading.js gadgets.js gameLogic.js hud.js
icons.js main.js maps.js navigation.js networkVoip.js orbit.js proceduralAudio.js
proceduralModels.js proceduralTextures.js scenery.js security.js shaders.js
snapshots.js stage.js title.js visuals.js district.js street.js night.js nightView.js bosses.js bossArt.js vesper.js scorePlan.js opera.js express.js job.js jobScene.js playbill.js
aria.js carriagePlan.js dialogue.js dialogueBank.js ensemble.js getaway.js getawayArt.js leap.js roomView.js rooms.js trainArt.js wingPlan.js wingsArt.js
'''.split()
tests = '''
actors.test.js briefing.test.js cloud.mjs co-op.mjs creatures.test.js fallback.mjs field.mjs
ensemble.test.js getaway.test.js rail.test.js trainArt.test.js voices.test.js wings.test.js wingsArt.test.js
score.test.js journey.mjs serial.mjs curtain.mjs express.test.js opera.test.js approach.mjs gallery.mjs district.test.js bosses.test.js music.test.js street.test.js noir.test.js nightView.test.js prowl.mjs hazards.test.js logic.test.js maps.test.js materials.test.js navigation.test.js
network.test.js orbit.test.js package.py package_test.py panels.mjs path.mjs pbr.mjs
planning.test.js play.mjs progression.test.js review.py route.mjs rules.test.js
scenarios.mjs security.test.js snapshots.test.js title.test.js world.test.js
'''.split()
files = [root / name for name in sources] + [root / 'tests' / name for name in tests]
files.append(root / 'dist/Cream Spies.html')
for path in files:
    if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(root):
        raise ValueError(f'Invalid release file: {path}')
archive = root/'dist/Cream Spies - Project.zip'
with ZipFile(archive,'w',ZIP_DEFLATED,compresslevel=9) as z:
    for path in sorted(set(files)):
        z.write(path, 'CreamSpies/'+path.relative_to(root).as_posix())
with ZipFile(archive) as z:
    assert z.testzip() is None
    required = 'index.html styles.css main.js celShading.js shaders.js proceduralModels.js proceduralTextures.js proceduralAudio.js maps.js gadgets.js networkVoip.js gameLogic.js security.js campaign.js'.split()
    assert all(z.getinfo('CreamSpies/'+f).file_size > 0 for f in required)
    html = z.read('CreamSpies/dist/Cream Spies.html').decode('utf-8')
    assert 'type="importmap"' not in html and 'href="./styles.css"' not in html and 'id="source-boot"' not in html
    print(archive, archive.stat().st_size, 'bytes;',len(z.namelist()),'files; CRC and manifest OK')
    print(*z.namelist(),sep='\n')
