import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { cameraRig } from '../orbit.js';
test('spine, reticle and view stay on one centerline at every yaw, including tight corners', () => {
  const c = new T.PerspectiveCamera(60, 16 / 9, 0.047, 110);
  const rig = cameraRig(c, { solids: [] });
  for (const [x, z, phase] of [
    [0, 20.8, 'truck'],
    [0, -12, 'heist'],
    [18, 10, 'heist'],
    [2.2, 11, 'heist'],
  ]) {
    for (const yaw of [0, 0.38, 1.52, 2.4, Math.PI, -1.75]) {
      const visible = rig.update({ x, y: 0, z }, yaw, -0.263, phase);
      if (!visible) continue;
      const spine = new T.Vector3(x, 1, z).project(c);
      assert.ok(Math.abs(spine.x) < 1e-6, `off-axis by ${spine.x}`);
      if (z !== -12) continue;
      const feet = new T.Vector3(x, 0, z).project(c),
        ears = new T.Vector3(x, 2.12, z).project(c);
      assert.ok(ears.y < -0.01 && feet.y > -0.69 && feet.y < -0.39, 'reticle clear, paws above HUD');
      const height = (ears.y - feet.y) / 2;
      assert.ok(height > 0.21 && height < 0.32, `screen coverage ${height}`);
    }
  }
});
test('truck and factory orbit cannot pass through a wall, cover or vent roof', () => {
  const cam = new T.PerspectiveCamera(61, 1.5, 0.04, 90),
    layout = {
      solids: [
        { type: 'crate', x: 0, z: 3, w: 3, d: 2, h: 3 },
        { type: 'vent', x: 4, z: 0, w: 2, d: 5, h: 1.55 },
      ],
    };
  const rig = cameraRig(cam, layout);
  const p = { x: 0, y: 0, z: 20.8, yaw: 0 };
  rig.update(p, 0, -0.27, 'truck');
  assert.ok(cam.position.z < 25.1 && cam.position.z > 24);
  p.x = 2.1;
  p.z = 10.4;
  rig.update(p, 0, -0.27, 'heist');
  assert.ok(cam.position.x <= 2.46, 'keep the right hinge out of frame');
  p.x = 0;
  p.z = 0;
  rig.update(p, 0, -0.27, 'heist');
  assert.ok(cam.position.z < 2 && cam.position.z > 1);
  p.x = 4;
  p.crouch = true;
  rig.update(p, 0, -0.27, 'heist');
  assert.ok(cam.position.y < 1.46);
  assert.ok(cam.position.x < 5 && cam.position.x > 3);
});
test('jail cutaway fits a centered face between the bars and the timing prompt at any capture yaw', () => {
  const c = new T.PerspectiveCamera(60, 16 / 9, 0.047, 100),
    rig = cameraRig(c, { solids: [] });
  for (const x of [10.55, 12, 13.45]) {
    assert.ok(rig.update({ jailed: true, x, z: 9, y: 0 }, 1.7, -0.263, 'heist'));
    const face = new T.Vector3(x, 1.77, 9).project(c);
    assert.ok(Math.abs(face.x) < 0.001 && face.y > 0 && face.y < 0.56);
    assert.ok(c.position.z > 7.1 && c.position.z < 7.5);
  }
});
test('high grate lets an infiltrator look down while the chase camera switches to vent view', () => {
  const camera = new T.PerspectiveCamera(),
    p = { x: 5, z: -31, y: 3.8, crouch: true, grate: true },
    rig = cameraRig(camera, { solids: [{ type: 'vent', base: 3.8, h: 5.35, x: 5, z: -31, w: 2.7, d: 5 }] });
  assert.equal(rig.update(p, 0, -1, 'heist'), false);
  assert.ok(camera.position.y > 4 && camera.position.y < 5.2);
  assert.ok(camera.getWorldDirection(new T.Vector3()).y < -0.7);
});
test('expanded rear galleries leave the camera outside the old perimeter but inside the new shell', () => {
  const c = new T.PerspectiveCamera(),
    rig = cameraRig(c, { solids: [], north: -62, halfWidth: 32 });
  rig.update({ x: 26, y: 0, z: -58 }, Math.PI, -0.263, 'heist');
  assert.ok(c.position.z < -61 && c.position.z > -62);
  rig.update({ x: 28, y: 0, z: -58 }, -Math.PI / 2, -0.263, 'heist');
  assert.ok(c.position.x > 31 && c.position.x < 32);
});
test('medium cover behind the player does not force first person or shift the aim', () => {
  const c = new T.PerspectiveCamera(60, 1.7, 0.047, 100),
    rig = cameraRig(c, { solids: [{ type: 'crate', x: 0, z: -8.5, w: 2, h: 1.85, d: 2 }] });
  const p = { x: 0, y: 0, z: -11 };
  assert.ok(rig.update(p, 0, -0.2, 'heist'));
  assert.ok(
    c.position.z > -6.2 && c.position.y > 4.5,
    'raise the lens over the near edge instead of pushing in'
  );
  const target = rig.aim();
  assert.ok(target.tz < p.z && Math.abs(target.tx) < 1e-6);
});
test('garage wall and loading shutter trim cannot block the spawn camera', () => {
  const c = new T.PerspectiveCamera(),
    rig = cameraRig(c, { solids: [] });
  rig.update({ x: 18, y: 0, z: 10 }, 0, -0.263, 'heist');
  assert.ok(c.position.z < 13.36 && c.position.z > 12);
});
