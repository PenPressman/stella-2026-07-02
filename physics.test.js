'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const P = require('./physics.js');

function centeredWorld() {
  return P.createWorld(420, 620);
}

test('same-tier orbs touching merge into the next tier up', () => {
  const world = centeredWorld();
  const cx = world.width / 2;
  const cy = world.well.y + 120;
  const r = P.TIERS[0].r;
  // Two tier-0 orbs overlapping, well clear of walls and floor.
  P.addBody(world, P.createBody(world, 0, cx - r * 0.5, cy));
  P.addBody(world, P.createBody(world, 0, cx + r * 0.5, cy));
  assert.strictEqual(world.bodies.length, 2);

  P.step(world, 1 / 120);

  assert.strictEqual(world.bodies.length, 1, 'two orbs should become one');
  assert.strictEqual(world.bodies[0].tier, 1, 'result should be one tier higher');
  assert.ok(world.score > 0, 'a merge should award points');
  assert.strictEqual(world.mergeEvents.length, 1, 'one merge event recorded');
});

test('the top tier does not merge further', () => {
  const world = centeredWorld();
  const top = P.TIERS.length - 1;
  const cx = world.width / 2;
  const cy = world.well.y + 200;
  const r = P.TIERS[top].r;
  P.addBody(world, P.createBody(world, top, cx - r * 0.5, cy));
  P.addBody(world, P.createBody(world, top, cx + r * 0.5, cy));

  P.step(world, 1 / 120);

  assert.strictEqual(world.bodies.length, 2, 'max-tier orbs must stay separate');
  assert.strictEqual(world.score, 0);
});

test('different tiers never merge', () => {
  const world = centeredWorld();
  const cx = world.width / 2;
  const cy = world.well.y + 120;
  P.addBody(world, P.createBody(world, 0, cx - 8, cy));
  P.addBody(world, P.createBody(world, 2, cx + 8, cy));

  P.step(world, 1 / 120);

  assert.strictEqual(world.bodies.length, 2);
  assert.strictEqual(world.score, 0);
});

test('gravity pulls a free orb downward', () => {
  const world = centeredWorld();
  const b = P.addBody(world, P.createBody(world, 0, world.width / 2, world.well.y + 40));
  const y0 = b.y;
  P.step(world, 1 / 60);
  assert.ok(b.vy > 0, 'downward velocity should be positive');
  assert.ok(b.y > y0, 'orb should have moved down');
});

test('walls and floor keep an orb inside the well', () => {
  const world = centeredWorld();
  // Start it outside the left wall and let it drop for a while.
  const b = P.addBody(world, P.createBody(world, 3, world.well.x - 50, world.well.y + 30));
  for (let i = 0; i < 400; i++) P.step(world, 1 / 120);
  const w = world.well;
  assert.ok(b.x - b.r >= w.x - 0.6, 'stays right of the left wall');
  assert.ok(b.x + b.r <= w.x + w.w + 0.6, 'stays left of the right wall');
  assert.ok(b.y + b.r <= w.y + w.h + 0.6, 'stays above the floor');
});

test('the page loads its key elements and scripts', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.match(html, /<canvas[^>]*id=["']game["']/, 'has the game canvas');
  assert.match(html, /physics\.js/, 'includes the physics script');
  assert.match(html, /game\.js/, 'includes the game script');
  assert.match(html, /id=["']score["']/, 'has a score display');
});
