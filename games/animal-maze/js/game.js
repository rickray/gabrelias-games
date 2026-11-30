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

  function starsForStage(st) {
    return st < 2 ? 3 : st < 4 ? 4 : 5;
  }
  function badgeWidth(st) {
    return 62 + starsForStage(st) * 38;
  }
  var KEY_PALETTES = [
    { fill: "#ffd93d", dark: "#b86b00", light: "#fff8c8", door: "#d88a24", doorDark: "#6a3a08" }, /* Gold */
    { fill: "#ff5468", dark: "#9e162c", light: "#ffb8c2", door: "#e04658", doorDark: "#6e1020" }, /* Ruby Red */
    { fill: "#4ac4ff", dark: "#1460a8", light: "#c0f0ff", door: "#349ae0", doorDark: "#0e3e6e" }, /* Sky Blue */
    { fill: "#b06eff", dark: "#5c24a8", light: "#e2c8ff", door: "#8e4ee0", doorDark: "#3c1470" }, /* Royal Purple */
    { fill: "#48d87a", dark: "#167a3e", light: "#b8ffd0", door: "#2eb860", doorDark: "#0e5226" }, /* Emerald Green */
    { fill: "#ff66c4", dark: "#a81872", light: "#ffc4e8", door: "#e048a6", doorDark: "#6e104a" }  /* Hot Pink */
  ];
  var level = 0, stage = 0, stageDone = 0;

  var maze = null, animal = "lion", lastAnimal = "";
  var start = 0, home = 0, cur = 0;
  var trail = [], walkQueue = [], locks = [];
  var fx = 0, fy = 0;          /* animal position, in cells */
  var hop = 0;                 /* little bounce while walking */
  var arriving = false, won = false, wonT = 0;
  var starLanded = false, starPopT = 0;
  var dragging = false, lastInteraction = 0, hintUntil = 0;
  var prompted = false;        /* "Help the __ get home!" plays once per maze */
  var happyT = 0;              /* animal grins after grabbing a key or unlocking a door */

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

    /* Color-coded keys & matching locked doors along the path home:
       Level 1 has none; each next level adds 1 more up to 6 distinct colors. */
    var nPairs = Math.min(KEY_PALETTES.length, stage);
    var pairs = GGMaze.placeKeysAndDoors(maze, start, home, nPairs);
    locks = [];
    for (var pi = 0; pi < pairs.length; pi++) {
      var pr = pairs[pi];
      locks.push({
        colorIndex: pr.colorIndex,
        pal: KEY_PALETTES[pr.colorIndex % KEY_PALETTES.length],
        keyCell: pr.keyCell,
        hasKey: false,
        doorA: pr.doorA,
        doorB: pr.doorB,
        unlocked: false,
        openT: 0,
        wiggleT: 0,
        pulseT: 0,
        t: pi * 1.1
      });
    }

    var names = GGAnimals.names.filter(function (n) { return n !== lastAnimal; });
    animal = pick(names);
    lastAnimal = animal;

    arriving = false;
    won = false;
    wonT = 0;
    starLanded = false;
    starPopT = 0;
    hintUntil = 0;
    prompted = false;
    lastInteraction = time;
    layout();
    if (GGAudio.isUnlocked()) {
      prompted = true;
      GGAudio.say("Help the " + animal + " get home!", { delay: 600 });
    }
  }

  function findBlockingLock(a, b) {
    for (var i = 0; i < locks.length; i++) {
      var lk = locks[i];
      if (lk.unlocked) continue;
      if ((lk.doorA === a && lk.doorB === b) || (lk.doorA === b && lk.doorB === a)) {
        return lk;
      }
    }
    return null;
  }

  function unlockDoor(lk) {
    lk.unlocked = true;
    lk.openT = 0.55;
    happyT = 1.2;
    var mx = (px(cx(lk.doorA)) + px(cx(lk.doorB))) * 0.5;
    var my = (py(cy(lk.doorA)) + py(cy(lk.doorB))) * 0.5;
    GGAudio.pop();
    GGAudio.sparkle();
    scene.confetti(mx, my);
    scene.sparkle(mx, my);
  }

  function moveTo(n) {
    var blocker = findBlockingLock(cur, n);
    if (blocker) {
      if (blocker.hasKey) {
        unlockDoor(blocker);
      } else {
        /* Locked! Wiggle the door and beacon the matching key so she sees it. */
        blocker.wiggleT = 0.45;
        blocker.pulseT = 1.8;
        GGAudio.wiggle();
        return false;
      }
    }

    if (trail.length > 1 && trail[trail.length - 2] === n) trail.pop();
    else trail.push(n);
    cur = n;
    walkQueue.push(n);
    GGAudio.tap();

    /* Pick up any key sitting in this cell */
    for (var i = 0; i < locks.length; i++) {
      var lk = locks[i];
      if (!lk.hasKey && lk.keyCell === n) {
        var kx = px(cx(n)), ky = py(cy(n));
        lk.hasKey = true;
        lk.pulseT = 0;
        happyT = 1.2;
        GGAudio.sparkle();
        GGAudio.pop();
        scene.confetti(kx, ky);
        scene.sparkle(kx, ky);
      }
      /* Auto-unlock immediately when stepping right up to a matching locked door */
      if (lk.hasKey && !lk.unlocked && (lk.doorA === n || lk.doorB === n)) {
        unlockDoor(lk);
      }
    }
    if (n === home) arriving = true;
    return true;
  }

  /* Walk toward a touched cell, but only if it is a step or two along the
     maze: a tap far away cannot solve the maze for her. */
  function stepToward(target) {
    if (won || arriving || target < 0 || target === cur) return;
    var p = GGMaze.path(maze, cur, target);
    if (!p || p.length - 1 > REACH) return;
    for (var i = 1; i < p.length; i++) {
      if (!moveTo(p[i])) break;
    }
  }

  function winLevel() {
    won = true;
    wonT = 0;
    starLanded = false;
    starPopT = 0;
    var x = px(cx(home)), y = py(cy(home));
    var bw = badgeWidth(stage);
    var targetX = W / 2 - bw / 2 + 76 + stageDone * 38;
    var targetY = BADGE_Y + BADGE_H / 2;
    GGAudio.cheer();
    GGAudio.animal(animal);
    GGAudio.say("Home sweet home!", { delay: 900 });
    scene.celebrate({
      animal: animal,
      x: x,
      y: y,
      duration: 3.0,
      starTarget: {
        x: targetX,
        y: targetY,
        r: 15,
        onLand: function () {
          starLanded = true;
          starPopT = 0.45;
        }
      }
    });
    scene.confetti(x, y);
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
    starPopT = Math.max(0, starPopT - dt);
    for (i = 0; i < locks.length; i++) {
      var lk = locks[i];
      lk.t += dt;
      if (lk.openT > 0) lk.openT = Math.max(0, lk.openT - dt);
      if (lk.wiggleT > 0) lk.wiggleT = Math.max(0, lk.wiggleT - dt);
      if (lk.pulseT > 0) lk.pulseT = Math.max(0, lk.pulseT - dt);
    }

    if (won) {
      wonT += dt;
      if (wonT > 3.5) {
        level++;
        stageDone++;
        if (stageDone >= starsForStage(stage)) {
          stageDone = 0;
          stage++;
        }
        newLevel();
      }
      return;
    }

    if (GGAudio.isUnlocked() && time - lastInteraction > HINT_AFTER) {
      lastInteraction = time;
      hintUntil = time + 4;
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
    /* Guide toward the next needed key first, or straight home if unlocked. */
    var goal = home;
    for (var li = 0; li < locks.length; li++) {
      if (!locks[li].unlocked && !locks[li].hasKey) {
        goal = locks[li].keyCell;
        break;
      }
    }
    var p = GGMaze.path(maze, cur, goal);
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
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function drawKey(x, y, sz, pal, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    /* Key shaft & teeth */
    ctx.fillStyle = pal.fill;
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = Math.max(2.2, sz * 0.14);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-sz * 0.05, -sz * 0.15);
    ctx.lineTo(sz * 0.92, -sz * 0.15);
    ctx.lineTo(sz * 0.92, sz * 0.15);
    ctx.lineTo(sz * 0.80, sz * 0.15);
    ctx.lineTo(sz * 0.80, sz * 0.44);
    ctx.lineTo(sz * 0.58, sz * 0.44);
    ctx.lineTo(sz * 0.58, sz * 0.15);
    ctx.lineTo(sz * 0.44, sz * 0.15);
    ctx.lineTo(sz * 0.44, sz * 0.36);
    ctx.lineTo(sz * 0.24, sz * 0.36);
    ctx.lineTo(sz * 0.24, sz * 0.15);
    ctx.lineTo(-sz * 0.05, sz * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    /* Round key bow handle */
    ctx.beginPath();
    ctx.arc(-sz * 0.42, 0, sz * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = pal.fill;
    ctx.fill();
    ctx.stroke();

    /* Inner hole & gleam */
    ctx.beginPath();
    ctx.arc(-sz * 0.42, 0, sz * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = pal.light;
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawKeys() {
    for (var i = 0; i < locks.length; i++) {
      var lk = locks[i];
      if (lk.hasKey) continue;
      var x = px(cx(lk.keyCell));
      var y = py(cy(lk.keyCell)) + Math.sin(lk.t * 3.2) * cell * 0.05;

      /* Expanding beacon ring if she bumped its locked door! */
      if (lk.pulseT > 0) {
        var bp = (lk.pulseT * 2) % 1;
        ctx.save();
        ctx.strokeStyle = lk.pal.fill;
        ctx.lineWidth = 4;
        ctx.globalAlpha = 1 - bp;
        ctx.beginPath();
        ctx.arc(x, y, cell * (0.28 + bp * 0.55), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      var pop = lk.pulseT > 0 ? 1 + Math.sin(lk.pulseT * 14) * 0.16 : 1;
      drawKey(x, y, cell * 0.28 * pop, lk.pal, -0.35 + Math.sin(lk.t * 2.2) * 0.18);
    }
  }

  function drawDoors() {
    for (var i = 0; i < locks.length; i++) {
      var lk = locks[i];
      if (lk.unlocked && lk.openT <= 0) continue;
      var ax = px(cx(lk.doorA)), ay = py(cy(lk.doorA));
      var bx = px(cx(lk.doorB)), by = py(cy(lk.doorB));
      var mx = (ax + bx) * 0.5, my = (ay + by) * 0.5;
      var vertical = Math.abs(ax - bx) > Math.abs(ay - by);

      ctx.save();
      ctx.translate(mx, my);
      if (!vertical) ctx.rotate(Math.PI * 0.5);

      if (lk.wiggleT > 0) {
        ctx.rotate(Math.sin(lk.wiggleT * 36) * 0.16);
      }
      if (lk.unlocked) {
        var openP = 1 - lk.openT / 0.55;
        ctx.globalAlpha = Math.max(0, 1 - openP);
        ctx.scale(1 + openP * 0.4, 1 - openP * 0.8);
      }

      /* Colorful wooden gate bar across the corridor */
      var gw = cell * 0.24, gh = cell * 0.68;
      ctx.fillStyle = lk.pal.door;
      ctx.strokeStyle = lk.pal.doorDark;
      ctx.lineWidth = 3;
      roundRect(-gw * 0.5, -gh * 0.5, gw, gh, gw * 0.35);
      ctx.fill();
      ctx.stroke();

      /* Matching padlock right in the middle of the gate */
      var pr = cell * 0.17;
      /* Shackle */
      ctx.strokeStyle = lk.pal.light;
      ctx.lineWidth = Math.max(2.5, pr * 0.32);
      ctx.beginPath();
      ctx.arc(0, -pr * 0.55, pr * 0.55, Math.PI, 0);
      ctx.stroke();
      /* Lock body */
      ctx.fillStyle = lk.pal.fill;
      ctx.strokeStyle = lk.pal.dark;
      ctx.lineWidth = 2.5;
      roundRect(-pr, -pr * 0.45, pr * 2, pr * 1.7, pr * 0.35);
      ctx.fill();
      ctx.stroke();
      /* Keyhole */
      ctx.fillStyle = lk.pal.doorDark;
      ctx.beginPath();
      ctx.arc(0, pr * 0.25, pr * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-pr * 0.14, pr * 0.25, pr * 0.28, pr * 0.55);

      ctx.restore();
    }
  }

  function drawCarriedKeys() {
    if (won) return;
    var carried = [];
    for (var i = 0; i < locks.length; i++) {
      if (locks[i].hasKey && !locks[i].unlocked) carried.push(locks[i]);
    }
    if (!carried.length) return;
    var ax = px(fx), ay = py(fy);
    for (var j = 0; j < carried.length; j++) {
      var kx = ax + cell * 0.34 + j * cell * 0.18;
      var ky = ay - cell * 0.26 + Math.sin(time * 5 + j) * 3;
      drawKey(kx, ky, cell * 0.17, carried[j].pal, -0.4);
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

  /* Stage badge: stage number and three stars, matching Spell the Animal,
     Zoo Jigsaw, and Toy Builder. */
  var BADGE_Y = 16, BADGE_H = 48;

  function drawBadge() {
    var total = starsForStage(stage);
    var got = stageDone + (starLanded ? 1 : 0);
    var w = badgeWidth(stage), h = BADGE_H, x = W / 2 - w / 2, y = BADGE_Y;
    ctx.fillStyle = "rgba(255,253,245,0.92)";
    roundRect(x, y, w, h, 24);
    ctx.fill();
    ctx.strokeStyle = "#e0a040";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#8a3a00";
    ctx.font = "900 30px 'Avenir Next', 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(stage + 1), x + 30, y + h / 2 + 1);

    for (var i = 0; i < total; i++) {
      var pop = (i === stageDone && starLanded && starPopT > 0) ? 1 + 0.55 * Math.sin((starPopT / 0.45) * Math.PI) : 1;
      starShape(x + 76 + i * 38, y + h / 2, 15 * pop);
      ctx.fillStyle = i < got ? "#ffd93d" : "rgba(200,170,120,0.3)";
      ctx.fill();
      ctx.strokeStyle = i < got ? "#e08a00" : "rgba(160,120,70,0.5)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  function render() {
    scene.draw(ctx);
    drawMaze();
    drawHint();
    drawDoors();
    drawKeys();
    drawHouse();
    drawAnimal();
    drawCarriedKeys();
    drawBadge();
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
    start: function () {
      level = 0;
      stage = 0;
      stageDone = 0;
      newLevel();
    },
    tap: function (x, y) {
      lastInteraction = time;
      if (won || arriving) return;
      if (!prompted) {
        prompted = true;
        prompt();
      }
      var c = cellAt(x, y);
      if (c === cur) {
        GGAudio.animal(animal);
        dragging = true;
        return;
      }
      if (c < 0) return;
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
