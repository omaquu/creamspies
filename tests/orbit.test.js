import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { cameraRig } from '../orbit.js';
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
test('high grate lets an infiltrator look down while the chase camera switches to vent view', () => {
  const camera = new T.PerspectiveCamera(),
    p = { x: 5, z: -31, y: 3.8, crouch: true, grate: true },
    rig = cameraRig(camera, { solids: [{ type: 'vent', base: 3.8, h: 5.35, x: 5, z: -31, w: 2.7, d: 5 }] });
  assert.equal(rig.update(p, 0, -1, 'heist'), false);
  assert.ok(camera.position.y > 4 && camera.position.y < 5.2);
  assert.ok(camera.getWorldDirection(new T.Vector3()).y < -0.7);
});
test('garage wall and loading shutter trim cannot block the spawn camera', () => {
  const c = new T.PerspectiveCamera(),
    rig = cameraRig(c, { solids: [] });
  rig.update({ x: 18, y: 0, z: 10 }, 0, -0.263, 'heist');
  assert.ok(c.position.z < 13.36 && c.position.z > 12);
});
