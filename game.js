// Starfall Merge — rendering, input and the game loop.
(function () {
  'use strict';

  var P = window.StarfallPhysics;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var nextEl = document.getElementById('next-name');
  var overlay = document.getElementById('overlay');
  var overlayScore = document.getElementById('overlay-score');
  var restartBtn = document.getElementById('restart');

  var W = canvas.width, H = canvas.height;
  var world, current, nextTier, dropX, canDrop, running, best;
  var dangerTimer = 0;

  // A quiet starfield behind the well (fixed so it doesn't flicker).
  var stars = [];
  (function seedStars() {
    var s = 1;
    function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
    for (var i = 0; i < 90; i++) {
      stars.push({ x: rnd() * W, y: rnd() * H, r: rnd() * 1.3 + 0.2, a: rnd() * 0.6 + 0.2 });
    }
  })();

  function loadBest() {
    try { return parseInt(localStorage.getItem('starfall-best'), 10) || 0; }
    catch (e) { return 0; }
  }
  function saveBest(v) {
    try { localStorage.setItem('starfall-best', String(v)); } catch (e) {}
  }

  function pickSpawnTier() {
    return Math.floor(Math.random() * (P.SPAWN_MAX_TIER + 1));
  }

  function spawnHoverY() {
    return world.well.y - 40;
  }

  function newCurrent() {
    current = { tier: nextTier, r: P.TIERS[nextTier].r };
    nextTier = pickSpawnTier();
    nextEl.textContent = P.TIERS[nextTier].name;
    canDrop = true;
  }

  function reset() {
    world = P.createWorld(W, H);
    best = loadBest();
    dropX = W / 2;
    nextTier = pickSpawnTier();
    dangerTimer = 0;
    newCurrent();
    running = true;
    overlay.classList.add('hidden');
    updateHud();
  }

  function updateHud() {
    scoreEl.textContent = world.score;
    if (world.score > best) { best = world.score; saveBest(best); }
    bestEl.textContent = best;
  }

  function clampDropX(x) {
    var w = world.well;
    var r = current ? current.r : 14;
    return Math.max(w.x + r, Math.min(w.x + w.w - r, x));
  }

  function drop() {
    if (!running || !canDrop || !current) return;
    var b = P.createBody(world, current.tier, clampDropX(dropX), spawnHoverY());
    b.vy = 60;
    P.addBody(world, b);
    current = null;
    canDrop = false;
    // Small pause before the next orb becomes droppable.
    setTimeout(function () { if (running) newCurrent(); }, 380);
  }

  // Game over when a settled body pokes above the rim for a moment.
  function checkGameOver(dt) {
    var rim = world.well.y;
    var poking = false;
    for (var i = 0; i < world.bodies.length; i++) {
      var b = world.bodies[i];
      var speed = Math.abs(b.vx) + Math.abs(b.vy);
      if (b.y - b.r < rim && speed < 40) { poking = true; break; }
    }
    dangerTimer = poking ? dangerTimer + dt : 0;
    if (dangerTimer > 1.1) endGame();
  }

  function endGame() {
    running = false;
    updateHud();
    overlayScore.textContent = world.score;
    overlay.classList.remove('hidden');
  }

  // ---- rendering -------------------------------------------------------

  function drawBackground() {
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawWell() {
    var w = world.well;
    ctx.save();
    ctx.strokeStyle = 'rgba(140,160,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x, w.y + w.h);
    ctx.lineTo(w.x + w.w, w.y + w.h);
    ctx.lineTo(w.x + w.w, w.y);
    ctx.stroke();
    // rim / danger line
    ctx.strokeStyle = 'rgba(255,120,120,0.25)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x + w.w, w.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawOrb(x, y, r, tier, ghost) {
    var color = P.TIERS[tier].color;
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.5;
    // glow
    var glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.6);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = (ghost ? 0.25 : 0.45);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    // body
    ctx.globalAlpha = ghost ? 0.5 : 1;
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, color);
    g.addColorStop(1, shade(color, -0.35));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r + r * amt)));
    g = Math.max(0, Math.min(255, Math.round(g + g * amt)));
    b = Math.max(0, Math.min(255, Math.round(b + b * amt)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function render() {
    drawBackground();
    drawWell();
    for (var i = 0; i < world.bodies.length; i++) {
      var b = world.bodies[i];
      drawOrb(b.x, b.y, b.r, b.tier, false);
    }
    if (running && current && canDrop) {
      var x = clampDropX(dropX);
      // aim line
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(x, spawnHoverY() + current.r);
      ctx.lineTo(x, world.well.y + world.well.h);
      ctx.stroke();
      ctx.restore();
      drawOrb(x, spawnHoverY(), current.r, current.tier, false);
    }
  }

  // ---- loop ------------------------------------------------------------

  var last = 0, acc = 0;
  var FIXED = 1 / 120;

  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running) {
      acc += dt;
      while (acc >= FIXED) {
        P.step(world, FIXED);
        acc -= FIXED;
      }
      if (world.mergeEvents.length) updateHud();
      checkGameOver(dt);
    }
    render();
    requestAnimationFrame(frame);
  }

  // ---- input -----------------------------------------------------------

  function pointerX(e) {
    var rect = canvas.getBoundingClientRect();
    var cx = (e.touches ? e.touches[0].clientX : e.clientX);
    return (cx - rect.left) * (W / rect.width);
  }

  canvas.addEventListener('mousemove', function (e) { dropX = pointerX(e); });
  canvas.addEventListener('mousedown', function (e) { dropX = pointerX(e); drop(); });
  canvas.addEventListener('touchmove', function (e) { dropX = pointerX(e); e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchstart', function (e) { dropX = pointerX(e); drop(); e.preventDefault(); }, { passive: false });
  restartBtn.addEventListener('click', reset);

  reset();
  requestAnimationFrame(frame);

  // Expose a little state for smoke-testing in a headless browser if desired.
  window.__starfall = { world: function () { return world; }, drop: drop, reset: reset };
})();
