/* Animal Maze — drag (or tap) to walk an animal through a garden maze to its
   house. Every win is the next level, and mazes grow from 4x3 to 12x7, so it
   keeps getting harder. Each visit starts at level 1. */

(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d", { alpha: false });

  var W = 800, H = 600, time = 0;
  var scene = GGScene.create({ ground: 0.72 });
  var pick = GGScene.pick;

  /* cols x rows on the long side x short side; the last one repeats. */
  var LEVELS = [[4, 3], [5, 3], [5, 4], [6, 4], [7, 4], [7, 5], [8, 5], [9, 5], [9, 6], [10, 6], [11, 6], [12, 7]];
  var REACH = 2;       /* a touch can pull the animal at most this many cells */
  var WALK_SPEED = 7;  /* cells per second */
  var HINT_AFTER = 14; /* seconds idle before the path home lights up */

  var level = 0;

  var maze = null, animal = "lion", lastAnimal = "";
  var start = 0, home = 0, cur = 0;
  var trail = [], walkQueue = [], stars = [];
  var fx = 0, fy = 0;          /* animal position, in cells */
  var hop = 0;                 /* little bounce while walking */
  var arriving = false, won = false, wonT = 0;
  var dragging = false, lastInteraction = 0, hintUntil = 0;
  var happyT = 0;              /* animal grins after grabbing a star */
  var STAR_POP = 0.4, STAR_FLY = 0.7;  /* seconds: star bursts big, then flies to the badge */

  var cell = 60, ox = 0, oy = 0;

  function cx(c) { return c % maze.cols; }
  function cy(c) { return (c / maze.cols) | 0; }
  function px(col) { return ox + (col + 0.5) * cell; }
  function py(row) { return oy + (row + 0.5) * cell; }

  function cellAt(x, y) {
    var col = Math.floor((x - ox) / cell), row = Math.floor((y - oy) / cell);
    if (col < 0 || row < 0 || col >= maze.cols || row >= maze.rows) return -1;
    return row * maze.cols + col;
  }

  function layout() {
    if (!maze) return;
    var top = 84, side = 18, bottom = 18;
    /* +0.4 cell leaves room for the hedge border drawn around the maze */
    cell = Math.min((W - side * 2) / (maze.cols + 0.4), (H - top - bottom) / (maze.rows + 0.4));
    ox = (W - cell * maze.cols) / 2;
    oy = top + (H - top - bottom - cell * maze.rows) / 2;
  }

  function prompt() {
    GGAudio.say("Help the " + animal + " get home!");
  }

  function newLevel() {
    var size = LEVELS[Math.min(level, LEVELS.length - 1)];
    var cols = W >= H ? size[0] : size[1];
    var rows = W >= H ? size[1] : size[0];
    maze = GGMaze.make(cols, rows);

    /* Start in a random corner; home goes as far away as the maze allows. */
    var corners = [0, cols - 1, (rows - 1) * cols, rows * cols - 1];
    start = pick(corners);
    home = GGMaze.farthest(maze, start);
    cur = start;
    trail = [start];
    walkQueue = [];
    fx = cx(start);
    fy = cy(start);

    /* Bonus stars sit in dead ends, so finding them means exploring. */
    var nStars = level === 0 ? 0 : level < 3 ? 1 : level < 6 ? 2 : 3;
    var spots = GGMaze.deadEnds(maze).filter(function (c) { return c !== start && c !== home; });
    GGScene.shuffle(spots);
    stars = spots.slice(0, nStars).map(function (c) { return { cell: c, got: false, t: 0, flyT: -1 }; });

    var names = GGAnimals.names.filter(function (n) { return n !== lastAnimal; });
    animal = pick(names);
    lastAnimal = animal;

    arriving = false;
    won = false;
    hintUntil = 0;
    lastInteraction = time;
    layout();
    if (GGAudio.isUnlocked()) GGAudio.say("Help the " + animal + " get home!", { delay: 600 });
  }

  function moveTo(n) {
    if (trail.length > 1 && trail[trail.length - 2] === n) trail.pop();
    else trail.push(n);
    cur = n;
    walkQueue.push(n);
    GGAudio.tap();

    for (var i = 0; i < stars.length; i++) {
      if (stars[i].cell === n && !stars[i].got) {
        var sx = px(cx(n)), sy = py(cy(n));
        stars[i].got = true;
        stars[i].flyT = 0;
        happyT = 1.2;
        GGAudio.sparkle();
        GGAudio.pop();
        scene.confetti(sx, sy);
        scene.sparkle(sx, sy);
      }
    }
    if (n === home) arriving = true;
  }

  /* Walk toward a touched cell, but only if it is a step or two along the
     maze: a tap far away cannot solve the maze for her. */
  function stepToward(target) {
    if (won || arriving || target < 0 || target === cur) return;
    var p = GGMaze.path(maze, cur, target);
    if (!p || p.length - 1 > REACH) return;
    for (var i = 1; i < p.length; i++) moveTo(p[i]);
  }

  function winLevel() {
    won = true;
    wonT = 0;
    var x = px(cx(home)), y = py(cy(home));
    GGAudio.cheer();
    GGAudio.animal(animal);
    GGAudio.say("Home sweet home!", { delay: 900 });
    scene.celebrate({ animal: animal, x: x, y: y, duration: 3 });
    scene.confetti(x, y);
    level++;
  }

  /* ---------------------------------------------------------- dragging */

  function pointerCell(e) {
    var rect = canvas.getBoundingClientRect();
    var src = e.touches && e.touches[0] ? e.touches[0] : e;
    return cellAt((src.clientX - rect.left) * (W / rect.width), (src.clientY - rect.top) * (H / rect.height));
  }

  function onMove(e) {
    if (!dragging || !maze) return;
    lastInteraction = time;
    stepToward(pointerCell(e));
  }

  function onUp() { dragging = false; }

  if (window.PointerEvent) {
    canvas.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  } else {
    canvas.addEventListener("touchmove", onMove, { passive: true });
    canvas.addEventListener("mousemove", onMove);
    window.addEventListener("touchend", onUp);
    window.addEventListener("mouseup", onUp);
  }

  /* ------------------------------------------------------------ update */

  function update(dt) {
    var i;
    if (walkQueue.length) {
      var t = walkQueue[0], tx = cx(t), ty = cy(t);
      var dx = tx - fx, dy = ty - fy, d = Math.sqrt(dx * dx + dy * dy);
      var step = WALK_SPEED * dt;
      if (d <= step) { fx = tx; fy = ty; walkQueue.shift(); }
      else { fx += (dx / d) * step; fy += (dy / d) * step; }
      hop = Math.min(1, hop + dt * 8);
    } else {
      hop = Math.max(0, hop - dt * 6);
      if (arriving && !won) winLevel();
    }

    happyT = Math.max(0, happyT - dt);
    for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.t += dt;
      if (s.flyT >= 0) {
        var before = s.flyT;
        s.flyT += dt;
        if (before < STAR_POP + STAR_FLY && s.flyT >= STAR_POP + STAR_FLY) {
          /* landed in the badge */
          GGAudio.sparkle();
          scene.sparkle(badgeStarX(i), BADGE_Y + BADGE_H / 2);
        }
      }
    }

    if (won) {
      wonT += dt;
      if (wonT > 3.4) newLevel();
      return;
    }

    if (GGAudio.isUnlocked() && time - lastInteraction > HINT_AFTER) {
      lastInteraction = time;
      hintUntil = time + 4;
      prompt();
    }
  }

  /* -------------------------------------------------------------- draw */

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* Corridors are thick round-capped strokes between connected cells, which
     gives a soft garden path with no wall geometry to compute. */
  function corridorPath() {
    ctx.beginPath();
    for (var c = 0; c < maze.cells.length; c++) {
      var x = px(cx(c)), y = py(cy(c));
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.01, y);
      if (maze.cells[c] & GGMaze.E) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
      if (maze.cells[c] & GGMaze.S) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    }
  }

  function drawMaze() {
    var pad = cell * 0.18;
    var mw = cell * maze.cols, mh = cell * maze.rows;

    /* Hedge block */
    ctx.fillStyle = "rgba(30,70,20,0.25)";
    roundRect(ox - pad, oy - pad + 6, mw + pad * 2, mh + pad * 2, cell * 0.35);
    ctx.fill();
    var g = ctx.createLinearGradient(0, oy - pad, 0, oy + mh + pad);
    g.addColorStop(0, "#5fb848");
    g.addColorStop(1, "#3c8a32");
    ctx.fillStyle = g;
    roundRect(ox - pad, oy - pad, mw + pad * 2, mh + pad * 2, cell * 0.35);
    ctx.fill();
    ctx.strokeStyle = "#2f6e27";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    /* Path: a shadow pass, then the sand */
    ctx.save();
    ctx.translate(0, 3);
    corridorPath();
    ctx.strokeStyle = "#c9a165";
    ctx.lineWidth = cell * 0.66;
    ctx.stroke();
    ctx.restore();
    corridorPath();
    ctx.strokeStyle = "#fbe7bd";
    ctx.lineWidth = cell * 0.62;
    ctx.stroke();

    /* Trail she has walked */
    if (trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(px(cx(trail[0])), py(cy(trail[0])));
      for (var i = 1; i < trail.length; i++) ctx.lineTo(px(cx(trail[i])), py(cy(trail[i])));
      ctx.strokeStyle = "rgba(255,128,60,0.7)";
      ctx.lineWidth = cell * 0.16;
      ctx.stroke();
    }
  }

  function drawHint() {
    if (time > hintUntil || won) return;
    var p = GGMaze.path(maze, cur, home);
    if (!p) return;
    var pulse = 0.5 + 0.5 * Math.sin(time * 8);
    for (var i = 1; i < Math.min(p.length, 4); i++) {
      ctx.fillStyle = "rgba(255,255,255," + (0.55 + pulse * 0.4) + ")";
      ctx.beginPath();
      ctx.arc(px(cx(p[i])), py(cy(p[i])), cell * (0.1 + pulse * 0.04), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function starShape(x, y, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (i * Math.PI) / 5;
      var rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function drawStars() {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      if (s.got) continue;
      var x = px(cx(s.cell)), y = py(cy(s.cell)) + Math.sin(s.t * 3 + i) * cell * 0.04;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(s.t * 2 + i) * 0.2);
      starShape(0, 0, cell * 0.26);
      ctx.fillStyle = "#ffd93d";
      ctx.fill();
      ctx.strokeStyle = "#e08a00";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  function goldStar(x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    starShape(0, 0, r);
    ctx.fillStyle = "#ffd93d";
    ctx.fill();
    ctx.strokeStyle = "#e08a00";
    ctx.lineWidth = Math.max(2.5, r * 0.12);
    ctx.stroke();
    starShape(-r * 0.12, -r * 0.14, r * 0.42);
    ctx.fillStyle = "rgba(255,255,230,0.7)";
    ctx.fill();
    ctx.restore();
  }

  /* A grabbed star bursts big with a glow ring, then arcs up into its slot
     in the badge, so she sees it counted. */
  function drawFlyingStars() {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      if (s.flyT < 0 || s.flyT >= STAR_POP + STAR_FLY) continue;
      var x0 = px(cx(s.cell)), y0 = py(cy(s.cell)), r0 = cell * 0.26;
      if (s.flyT < STAR_POP) {
        var u = s.flyT / STAR_POP;
        var grow = 1 + 1.6 * Math.sin(u * Math.PI * 0.6) / Math.sin(Math.PI * 0.6);
        /* Glow and an expanding ring */
        var g = ctx.createRadialGradient(x0, y0, 0, x0, y0, r0 * 3.2);
        g.addColorStop(0, "rgba(255,240,150," + (0.75 * (1 - u * 0.4)) + ")");
        g.addColorStop(1, "rgba(255,240,150,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x0, y0, r0 * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,200,40," + (1 - u) + ")";
        ctx.lineWidth = 6 * (1 - u) + 1;
        ctx.beginPath();
        ctx.arc(x0, y0, r0 * (1 + u * 2.6), 0, Math.PI * 2);
        ctx.stroke();
        goldStar(x0, y0, r0 * grow, u * Math.PI * 1.2);
      } else {
        var v = (s.flyT - STAR_POP) / STAR_FLY;
        var e = v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v);
        var x1 = badgeStarX(i), y1 = BADGE_Y + BADGE_H / 2;
        var x = x0 + (x1 - x0) * e;
        var y = y0 + (y1 - y0) * e - Math.sin(v * Math.PI) * cell * 0.8;
        var r = r0 * 2.6 + (13 - r0 * 2.6) * e;
        goldStar(x, y, r, Math.PI * 1.2 + v * Math.PI * 2);
      }
    }
  }

  function drawHouse() {
    var x = px(cx(home)), y = py(cy(home));
    var s = cell * 0.8;
    var bounce = won ? Math.abs(Math.sin(wonT * 8)) * s * 0.08 : 0;
    ctx.save();
    ctx.translate(x, y + s * 0.05 - bounce);
    /* Walls */
    ctx.fillStyle = "#ffb3c6";
    ctx.strokeStyle = "#7a3a2a";
    ctx.lineWidth = 3;
    roundRect(-s * 0.32, -s * 0.08, s * 0.64, s * 0.42, s * 0.06);
    ctx.fill();
    ctx.stroke();
    /* Roof */
    ctx.fillStyle = "#e8453c";
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, -s * 0.06);
    ctx.lineTo(0, -s * 0.42);
    ctx.lineTo(s * 0.42, -s * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    /* Door */
    ctx.fillStyle = "#8c5b3c";
    roundRect(-s * 0.09, s * 0.1, s * 0.18, s * 0.24, s * 0.05);
    ctx.fill();
    ctx.stroke();
    /* Heart window */
    ctx.fillStyle = "#fff6a8";
    ctx.beginPath();
    ctx.arc(s * 0.19, s * 0.06, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawAnimal() {
    var x = px(fx), y = py(fy);
    var lift = -Math.abs(Math.sin(time * 14)) * cell * 0.08 * hop
      - Math.abs(Math.sin(happyT * 9)) * cell * 0.18 * Math.min(1, happyT);
    var sc = (cell * 0.82) / 100;
    var t = hop > 0 ? time * 2 : time * 0.2;
    /* Contact shadow */
    ctx.fillStyle = "rgba(60,40,10,0.22)";
    ctx.beginPath();
    ctx.ellipse(x, y + cell * 0.32, cell * 0.3, cell * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    if (won) return;  /* the celebration shows the big happy animal */
    GGAnimals.draw(ctx, animal, x, y + lift, sc, t, happyT > 0 ? "happy" : "");
  }

  /* Badge: level number, then one slot per bonus star in this maze. */
  var BADGE_Y = 16, BADGE_H = 48;
  function badgeWidth() { return 96 + stars.length * 38; }
  function badgeStarX(i) { return W / 2 - badgeWidth() / 2 + 96 + 13 + i * 38; }

  function drawBadge() {
    var label = String(level + (won ? 0 : 1));
    var w = badgeWidth(), h = BADGE_H, x = W / 2 - w / 2, y = BADGE_Y;
    ctx.fillStyle = "rgba(255,253,245,0.92)";
    roundRect(x, y, w, h, 24);
    ctx.fill();
    ctx.strokeStyle = "#e0a040";
    ctx.lineWidth = 4;
    ctx.stroke();
    starShape(x + 28, y + h / 2, 15);
    ctx.fillStyle = "#ffd93d";
    ctx.fill();
    ctx.strokeStyle = "#e08a00";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#8a3a00";
    ctx.font = "900 30px 'Avenir Next', 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + 64, y + h / 2 + 1);

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], sx = badgeStarX(i), sy = y + h / 2;
      if (s.got && s.flyT >= STAR_POP + STAR_FLY) {
        /* landed: a little pop when it arrives */
        var since = s.flyT - STAR_POP - STAR_FLY;
        goldStar(sx, sy, 15 * (1 + 0.6 * Math.max(0, Math.sin(Math.min(1, since / 0.35) * Math.PI))), 0);
      } else {
        starShape(sx, sy, 15);
        ctx.fillStyle = "rgba(200,170,120,0.3)";
        ctx.fill();
        ctx.strokeStyle = "rgba(160,120,70,0.5)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
  }

  function render() {
    scene.draw(ctx);
    drawMaze();
    drawHint();
    drawStars();
    drawHouse();
    drawAnimal();
    drawBadge();
    drawFlyingStars();
    scene.drawParticles(ctx);
  }

  GGShell.mount({
    canvas: canvas,
    ctx: ctx,
    resize: function (w, h) {
      W = w;
      H = h;
      scene.resize(w, h);
      layout();
    },
    start: newLevel,
    tap: function (x, y) {
      lastInteraction = time;
      if (won || arriving) return;
      var c = cellAt(x, y);
      if (c === cur) {
        GGAudio.animal(animal);
        prompt();
        dragging = true;
        return;
      }
      if (c < 0) { prompt(); return; }
      dragging = true;
      stepToward(c);
    },
    frame: function (dt, t) {
      time = t;
      scene.update(dt);
      update(dt);
      render();
    }
  });
})();
