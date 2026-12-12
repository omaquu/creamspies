import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { districtPlan, streetPlayer } from '../street.js';
import { streetCamera, rooftopDestination, nightProps } from '../nightView.js';
test('camera stays above cornice, follows a jumping cat, and keeps the wire in view', () => {
  const plan = districtPlan(0, 0),
    cam = new T.PerspectiveCamera(60, 1.77, 0.04, 160),
    rig = streetCamera(cam, plan);
  const p = streetPlayer();
  for (const m of plan.marks) {
    Object.assign(p, m);
    rig.update(p, 0, -0.31);
    assert.ok(cam.position.y > m.y + 0.4);
    const v = new T.Vector3(m.x, m.y + 1, m.z).project(cam);
    assert.ok(Math.abs(v.x) < 0.001);
    assert.ok(v.y > -0.95 && v.y < 0.56);
  }
  Object.assign(p, { x: 0, z: 68.9, y: 0 });
  assert.equal(rooftopDestination(plan, p).label, 'Fire escape');
  Object.assign(p, { z: 65, y: 3.8 });
  assert.equal(rooftopDestination(plan, p).label, 'Canopy');
});
