// Starfall Merge — tiny hand-rolled circle physics.
// Runs in the browser (attaches to window.StarfallPhysics) and in Node
// (module.exports) so the same code powers the game and the tests.
(function (global) {
  'use strict';

  // Celestial progression. Radii grow so a fresh drop of tier N can only ever
  // become tier N+1, and every tier fits comfortably inside the well.
  var TIERS = [
    { name: 'Stardust',     r: 14,  color: '#cfe0ff' },
    { name: 'Meteoroid',    r: 18,  color: '#9fb3d1' },
    { name: 'Comet',        r: 24,  color: '#7ee8d3' },
    { name: 'Asteroid',     r: 30,  color: '#a9926a' },
    { name: 'Moon',         r: 38,  color: '#d9d9e6' },
    { name: 'Planet',       r: 47,  color: '#6fa8dc' },
    { name: 'Gas Giant',    r: 57,  color: '#d9a86c' },
    { name: 'Brown Dwarf',  r: 68,  color: '#b5714f' },
    { name: 'Red Dwarf',    r: 80,  color: '#e06a4a' },
    { name: 'Sun',          r: 93,  color: '#ffcf4d' },
    { name: 'Blazing Star', r: 107, color: '#ff7a1a' }
  ];

  // Only the smaller bodies are ever dropped by the player.
  var SPAWN_MAX_TIER = 4;

  function createWorld(width, height) {
    var margin = 20;
    var top = 90; // rim of the well; there is open space above it to aim.
    return {
      width: width,
      height: height,
      well: { x: margin, y: top, w: width - margin * 2, h: height - top - margin },
      gravity: 2100,
      tiers: TIERS,
      bodies: [],
      score: 0,
      nextId: 1,
      mergeEvents: []
    };
  }

  function createBody(world, tier, x, y) {
    return {
      id: world.nextId++,
      tier: tier,
      r: world.tiers[tier].r,
      x: x,
      y: y,
      vx: 0,
      vy: 0
    };
  }

  function addBody(world, body) {
    world.bodies.push(body);
    return body;
  }

  function clampWalls(world) {
    var w = world.well;
    var left = w.x, right = w.x + w.w, floor = w.y + w.h;
    for (var i = 0; i < world.bodies.length; i++) {
      var b = world.bodies[i];
      if (b.x - b.r < left) {
        b.x = left + b.r;
        if (b.vx < 0) b.vx *= -0.2;
      }
      if (b.x + b.r > right) {
        b.x = right - b.r;
        if (b.vx > 0) b.vx *= -0.2;
      }
      if (b.y + b.r > floor) {
        b.y = floor - b.r;
        if (b.vy > 0) b.vy *= -0.2;
        b.vx *= 0.97; // floor friction so piles settle
      }
      // The top is open on purpose — bodies are dropped from above the rim.
    }
  }

  function solveCollisions(world) {
    var b = world.bodies;
    for (var i = 0; i < b.length; i++) {
      for (var j = i + 1; j < b.length; j++) {
        var A = b[i], B = b[j];
        var dx = B.x - A.x, dy = B.y - A.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var min = A.r + B.r;
        if (dist === 0) {
          // Perfectly overlapping: nudge apart deterministically.
          B.x += min * 0.5;
          continue;
        }
        if (dist < min) {
          var overlap = min - dist;
          var nx = dx / dist, ny = dy / dist;
          var mA = A.r * A.r, mB = B.r * B.r, tot = mA + mB;
          A.x -= nx * overlap * (mB / tot);
          A.y -= ny * overlap * (mB / tot);
          B.x += nx * overlap * (mA / tot);
          B.y += ny * overlap * (mA / tot);
          // Damp the approaching velocity with a little bounce.
          var rvx = B.vx - A.vx, rvy = B.vy - A.vy;
          var vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            var rest = 0.08;
            var jimp = -(1 + rest) * vn / (1 / mA + 1 / mB);
            A.vx -= (jimp / mA) * nx;
            A.vy -= (jimp / mA) * ny;
            B.vx += (jimp / mB) * nx;
            B.vy += (jimp / mB) * ny;
          }
        }
      }
    }
  }

  // Same-tier bodies that are touching combine into the next tier up.
  function processMerges(world) {
    var b = world.bodies;
    var removed = {};
    var added = [];
    var maxTier = world.tiers.length - 1;
    for (var i = 0; i < b.length; i++) {
      if (removed[i]) continue;
      for (var j = i + 1; j < b.length; j++) {
        if (removed[j]) continue;
        var A = b[i], B = b[j];
        if (A.tier !== B.tier || A.tier >= maxTier) continue;
        var dx = B.x - A.x, dy = B.y - A.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < A.r + B.r + 0.5) {
          removed[i] = true;
          removed[j] = true;
          var nt = A.tier + 1;
          var nb = createBody(world, nt, (A.x + B.x) / 2, (A.y + B.y) / 2);
          nb.vx = (A.vx + B.vx) / 2;
          nb.vy = (A.vy + B.vy) / 2;
          added.push(nb);
          world.score += nt + 1;
          world.mergeEvents.push({ tier: nt, x: nb.x, y: nb.y });
          break; // each body merges at most once per step
        }
      }
    }
    if (added.length) {
      var kept = [];
      for (var k = 0; k < b.length; k++) {
        if (!removed[k]) kept.push(b[k]);
      }
      world.bodies = kept.concat(added);
    }
  }

  function step(world, dt) {
    world.mergeEvents = [];
    var b = world.bodies;
    for (var i = 0; i < b.length; i++) {
      var body = b[i];
      body.vy += world.gravity * dt;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
    }
    clampWalls(world);
    for (var k = 0; k < 6; k++) {
      solveCollisions(world);
      clampWalls(world);
    }
    processMerges(world);
    clampWalls(world);
  }

  var API = {
    TIERS: TIERS,
    SPAWN_MAX_TIER: SPAWN_MAX_TIER,
    createWorld: createWorld,
    createBody: createBody,
    addBody: addBody,
    step: step,
    solveCollisions: solveCollisions,
    processMerges: processMerges,
    clampWalls: clampWalls
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  } else {
    global.StarfallPhysics = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
