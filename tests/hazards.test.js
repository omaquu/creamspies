import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campaign, plan, advanceHazards, action } from '../campaign.js';
import { MAPS } from '../maps.js';
test('all entries have distinct elevations or coordinates and correct hazard budgets', () => {
  for (const m of MAPS) {
    const teams = [];
    for (const route of [0, 1, 2]) {
      const p = { id: 'host', x: 0, z: 20.8, vote: -1, ready: false };
      let s = {
        ...campaign(),
        phase: 'truck',
        players: { host: p },
        host: 'host',
        events: [],
        serial: 0,
        time: 0,
        briefTime: 1,
      };
      for (const i of [{ use: true }, { map: m.id }, { vote: route }, { ready: true }]) {
        assert.ok(!plan(s, { host: i }));
        assert.equal(s.phase, 'truck');
      }
      assert.ok(plan(s, { host: { launch: true } }));
      advanceHazards(s);
      assert.ok(s.lasers.every((a) => Number.isFinite(a.y)));
      assert.equal(s.stage, 1);
      teams.push(s);
    }
    assert.equal(teams[1].presses.length, teams[0].presses.length * 2);
    assert.equal(teams[1].lasers.length, teams[2].lasers.length * 2);
    assert.equal(teams[2].players.host.y, 3.8);
    assert.ok(teams[0].players.host.x < 0);
    assert.ok(teams[1].players.host.x > 0);
  }
});
