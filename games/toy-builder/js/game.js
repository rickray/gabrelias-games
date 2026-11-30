/* Toy Builder — shape-matching wooden construction puzzle for Gabriela.
   Drag (or tap) colorful geometric pieces into the blueprint board; once
   complete, the toy comes alive and launches the superstar celebration! */

(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");

  var W = 800;
  var H = 600;
  var time = 0;
  var INK = "#462816";

  var scene = GGScene.create({ ground: 0.78 });
  var rand = GGScene.rand;
  var pick = GGScene.pick;
  var shuffle = GGScene.shuffle;

  /* --------------------------------------------------------- toy blueprints
     Each piece has:
       id    - unique in toy
       shape - "tri", "rect", "circle", "hull", "sailR", "sailL", "star",
               "arch", "wingUL", "wingUR", "wingLL", "wingLR", "wheel", "fins"
       nx, ny - normalized offset from board center (-1..1, scaled by unit S)
       nw, nh - normalized width/height (scaled by unit S)
       color  - primary fill
       light  - highlight tint
       detail - optional extra detail drawn when placed ("window", "eyes", "hub", "door") */

  var TOYS = [
    {
      id: "rocket",
      name: "Rocket",
      tier: 1,
      pieces: [
        { id: "fins",   shape: "fins",   nx: 0,    ny: 0.42,  nw: 0.92, nh: 0.36, color: "#ff9f2e", light: "#ffd37a" },
        { id: "body",   shape: "rect",   nx: 0,    ny: 0.08,  nw: 0.46, nh: 0.72, color: "#fff6dc", light: "#ffffff" },
        { id: "nose",   shape: "tri",    nx: 0,    ny: -0.46, nw: 0.48, nh: 0.42, color: "#ff5468", light: "#ff9aa6" },
        { id: "window", shape: "circle", nx: 0,    ny: -0.02, nw: 0.26, nh: 0.26, color: "#4ac4ff", light: "#b6ecff", detail: "window" }
      ]
    },
    {
      id: "sailboat",
      name: "Sailboat",
      tier: 1,
      pieces: [
        { id: "hull",  shape: "hull",  nx: 0,     ny: 0.40,  nw: 1.06, nh: 0.38, color: "#e86842", light: "#ff9e7d" },
        { id: "sailR", shape: "sailR", nx: 0.22,  ny: -0.10, nw: 0.50, nh: 0.64, color: "#ffd84a", light: "#fff2a6" },
        { id: "sailL", shape: "sailL", nx: -0.22, ny: -0.04, nw: 0.38, nh: 0.52, color: "#3ec8d8", light: "#9ef0f7" },
        { id: "flag",  shape: "star",  nx: 0.02,  ny: -0.54, nw: 0.28, nh: 0.28, color: "#ff5ea0", light: "#ffa8cc" }
      ]
    },
    {
      id: "castle",
      name: "Castle",
      tier: 2,
      pieces: [
        { id: "keep",   shape: "rect", nx: 0,     ny: 0.16,  nw: 0.66, nh: 0.56, color: "#ffe9b8", light: "#fff8e0" },
        { id: "towerL", shape: "rect", nx: -0.46, ny: 0.06,  nw: 0.28, nh: 0.76, color: "#6ec0ff", light: "#b8e4ff" },
        { id: "towerR", shape: "rect", nx: 0.46,  ny: 0.06,  nw: 0.28, nh: 0.76, color: "#6ec0ff", light: "#b8e4ff" },
        { id: "roof",   shape: "tri",  nx: 0,     ny: -0.32, nw: 0.56, nh: 0.42, color: "#a46bff", light: "#d6b8ff" },
        { id: "door",   shape: "arch", nx: 0,     ny: 0.26,  nw: 0.26, nh: 0.34, color: "#c97434", light: "#eba468", detail: "door" }
      ]
    },
    {
      id: "butterfly",
      name: "Butterfly",
      tier: 2,
      pieces: [
        { id: "wingUL", shape: "wingUL", nx: -0.34, ny: -0.16, nw: 0.54, nh: 0.48, color: "#ff6699", light: "#ffb0cc" },
        { id: "wingUR", shape: "wingUR", nx: 0.34,  ny: -0.16, nw: 0.54, nh: 0.48, color: "#ff6699", light: "#ffb0cc" },
        { id: "wingLL", shape: "wingLL", nx: -0.28, ny: 0.24,  nw: 0.42, nh: 0.38, color: "#ffbe3b", light: "#ffe699" },
        { id: "wingLR", shape: "wingLR", nx: 0.28,  ny: 0.24,  nw: 0.42, nh: 0.38, color: "#ffbe3b", light: "#ffe699" },
        { id: "body",   shape: "rect",   nx: 0,     ny: 0.04,  nw: 0.20, nh: 0.72, color: "#7a44b8", light: "#b58ce6", detail: "eyes" }
      ]
    },
    {
      id: "robot",
      name: "Robot",
      tier: 2,
      pieces: [
        { id: "torso", shape: "rect",   nx: 0,    ny: 0.14,  nw: 0.62, nh: 0.52, color: "#4ed4a0", light: "#9ef2d0" },
        { id: "head",  shape: "rect",   nx: 0,    ny: -0.30, nw: 0.46, nh: 0.36, color: "#5cb8ff", light: "#b0e0ff", detail: "eyes" },
        { id: "dial",  shape: "circle", nx: 0,    ny: 0.14,  nw: 0.24, nh: 0.24, color: "#ffe04a", light: "#fff5a8", detail: "window" },
        { id: "star",  shape: "star",   nx: 0,    ny: -0.60, nw: 0.24, nh: 0.24, color: "#ff6b6b", light: "#ffb3b3" },
        { id: "boots", shape: "fins",   nx: 0,    ny: 0.50,  nw: 0.68, nh: 0.24, color: "#ff9a3c", light: "#ffd099" }
      ]
    },
    {
      id: "train",
      name: "Train",
      tier: 2,
      pieces: [
        { id: "boiler", shape: "rect",  nx: -0.14, ny: 0.08,  nw: 0.64, nh: 0.40, color: "#ff5468", light: "#ff9ca8" },
        { id: "cab",    shape: "rect",  nx: 0.34,  ny: -0.06, nw: 0.40, nh: 0.64, color: "#ffd84a", light: "#fff0a6", detail: "window" },
        { id: "stack",  shape: "tri",   nx: -0.34, ny: -0.24, nw: 0.24, nh: 0.30, color: "#4ac4ff", light: "#a8e6ff" },
        { id: "wheelL", shape: "wheel", nx: -0.28, ny: 0.36,  nw: 0.28, nh: 0.28, color: "#6a4630", light: "#a88060", detail: "hub" },
        { id: "wheelR", shape: "wheel", nx: 0.28,  ny: 0.36,  nw: 0.28, nh: 0.28, color: "#6a4630", light: "#a88060", detail: "hub" }
      ]
    }
  ];

  var DECOY_SHAPES = [
    { shape: "star",   nw: 0.28, nh: 0.28, color: "#b07aff", light: "#dcc2ff" },
    { shape: "circle", nw: 0.28, nh: 0.28, color: "#5ad870", light: "#a8f2b4" },
    { shape: "tri",    nw: 0.36, nh: 0.32, color: "#ff8c42", light: "#ffc499" },
    { shape: "arch",   nw: 0.28, nh: 0.34, color: "#ff6ea8", light: "#ffb8d4" }
  ];

  /* --------------------------------------------------------------- state */

  var TOYS_PER_STAGE = 3;
  var stage = 0;
  var stageDone = 0;
  var starLanded = false;
  var starPopT = 0;

  var roundNum = 0;
  var toyOrder = [];
  var currentToy = null;
  var slots = [];
  var pieces = [];
  var dragging = null;
  var dragOffX = 0;
  var dragOffY = 0;
  var selectedPiece = null;
  var state = "play"; /* "play", "alive", "celebrate" */
  var stateT = 0;
  var aliveParticles = [];

  /* Layout metrics */
  var board = { x: 0, y: 0, w: 0, h: 0, unit: 100 };
  var tray = { x: 0, y: 0, w: 0, h: 0 };

  function computeLayout() {
    var landscape = W >= H;
    if (landscape) {
      var topPad = 76;
      var trayH = Math.min(148, H * 0.25);
      tray.w = Math.min(W * 0.86, 860);
      tray.h = trayH;
      tray.x = W * 0.5;
      tray.y = H - trayH * 0.5 - 14;

      var availH = H - trayH - topPad - 28;
      board.h = Math.min(availH, 340);
      board.w = Math.min(W * 0.62, board.h * 1.38);
      board.x = W * 0.5;
      board.y = topPad + availH * 0.5;
    } else {
      var trayHp = Math.min(170, H * 0.24);
      tray.w = W * 0.92;
      tray.h = trayHp;
      tray.x = W * 0.5;
      tray.y = H - trayHp * 0.5 - 20;

      var availHp = H - trayHp - 108;
      board.w = Math.min(W * 0.86, 460);
      board.h = Math.min(availHp * 0.85, board.w * 0.95);
      board.x = W * 0.5;
      board.y = 84 + availHp * 0.48;
    }
    board.unit = Math.min(board.w * 0.42, board.h * 0.46);
    repositionEntities();
  }

  function repositionEntities() {
    var i, s, p;
    for (i = 0; i < slots.length; i++) {
      s = slots[i];
      s.x = board.x + s.nx * board.unit;
      s.y = board.y + s.ny * board.unit;
      s.w = s.nw * board.unit;
      s.h = s.nh * board.unit;
    }

    var loose = [];
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      p.w = p.nw * board.unit;
      p.h = p.nh * board.unit;
      if (p.placed && p.slot) {
        p.x = p.slot.x;
        p.y = p.slot.y;
        p.homeX = p.slot.x;
        p.homeY = p.slot.y;
      } else {
        loose.push(p);
      }
    }

    /* Lay out all tray pieces evenly in the wooden tray */
    var count = pieces.length;
    var step = (tray.w - 36) / Math.max(1, count);
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      var hx = (tray.x - (tray.w - 36) * 0.5) + step * (p.trayIdx + 0.5);
      var hy = tray.y;
      p.homeX = hx;
      p.homeY = hy;
      if (!p.placed && p !== dragging && !p.flying) {
        p.x = hx;
        p.y = hy;
      }
    }
  }

  /* --------------------------------------------------------------- rounds */

  function buildToyOrder() {
    var t1 = [], t2 = [], i;
    for (i = 0; i < TOYS.length; i++) {
      if (TOYS[i].tier === 1) t1.push(TOYS[i]);
      else t2.push(TOYS[i]);
    }
    shuffle(t1);
    shuffle(t2);
    toyOrder = t1.concat(t2);
  }

  function startFresh() {
    stage = 0;
    stageDone = 0;
    roundNum = 0;
    buildToyOrder();
    startRound(false);
  }

  function startRound(advance) {
    scene.stopCelebration();
    state = "play";
    stateT = 0;
    starLanded = false;
    starPopT = 0;
    dragging = null;
    selectedPiece = null;
    aliveParticles = [];

    if (advance) {
      stageDone++;
      if (stageDone >= TOYS_PER_STAGE) {
        stageDone = 0;
        stage++;
      }
    }

    if (roundNum >= toyOrder.length) {
      var all = TOYS.slice();
      shuffle(all);
      toyOrder = toyOrder.concat(all);
    }
    currentToy = toyOrder[roundNum];
    roundNum++;

    var showColorHints = stage === 0;
    var addDecoys = stage >= 2;

    slots = [];
    pieces = [];

    var i, def, sl, pc;
    for (i = 0; i < currentToy.pieces.length; i++) {
      def = currentToy.pieces[i];
      sl = {
        id: def.id,
        shape: def.shape,
        nx: def.nx,
        ny: def.ny,
        nw: def.nw,
        nh: def.nh,
        color: def.color,
        hintColor: showColorHints,
        filled: false,
        x: 0, y: 0, w: 0, h: 0
      };
      slots.push(sl);

      pc = {
        id: def.id,
        shape: def.shape,
        nw: def.nw,
        nh: def.nh,
        color: def.color,
        light: def.light,
        detail: def.detail || null,
        decoy: false,
        placed: false,
        slot: null,
        trayIdx: i,
        x: 0, y: 0, homeX: 0, homeY: 0,
        w: 0, h: 0,
        scale: 0.72,
        wiggleT: 0,
        snapT: 0,
        flying: false,
        flyT: 0,
        flyFromX: 0, flyFromY: 0,
        flyTarget: null
      };
      pieces.push(pc);
    }

    if (addDecoys) {
      var existingShapes = {};
      for (i = 0; i < slots.length; i++) existingShapes[slots[i].shape] = true;
      var decoys = shuffle(DECOY_SHAPES.slice());
      var added = 0;
      for (i = 0; i < decoys.length && added < 1; i++) {
        if (!existingShapes[decoys[i].shape]) {
          pieces.push({
            id: "decoy-" + added,
            shape: decoys[i].shape,
            nw: decoys[i].nw,
            nh: decoys[i].nh,
            color: decoys[i].color,
            light: decoys[i].light,
            detail: null,
            decoy: true,
            placed: false,
            slot: null,
            trayIdx: pieces.length,
            x: 0, y: 0, homeX: 0, homeY: 0,
            w: 0, h: 0,
            scale: 0.72,
            wiggleT: 0,
            snapT: 0,
            flying: false,
            flyT: 0,
            flyFromX: 0, flyFromY: 0,
            flyTarget: null
          });
          added++;
        }
      }
    }

    /* Shuffle tray order so pieces don't sit directly under their slots */
    var indices = [];
    for (i = 0; i < pieces.length; i++) indices.push(i);
    shuffle(indices);
    for (i = 0; i < pieces.length; i++) pieces[i].trayIdx = indices[i];

    repositionEntities();
  }

  /* ------------------------------------------------------------ matching */

  function canFit(piece, slot) {
    if (piece.decoy || slot.filled) return false;
    if (piece.id === slot.id) return true;
    /* Identical twins (e.g. Castle left/right towers, Train wheels) can swap freely! */
    if (piece.shape === slot.shape && Math.abs(piece.nw - slot.nw) < 0.03 && Math.abs(piece.nh - slot.nh) < 0.03) {
      return true;
    }
    return false;
  }

  function findBestSlot(piece, px, py) {
    var i, s, dx, dy, d, best = null, bestD = 1e9;
    var snapRad = Math.max(66, board.unit * 0.56);
    for (i = 0; i < slots.length; i++) {
      s = slots[i];
      if (!canFit(piece, s)) continue;
      dx = px - s.x;
      dy = py - s.y;
      d = Math.sqrt(dx * dx + dy * dy);
      if (d < snapRad && d < bestD) {
        best = s;
        bestD = d;
      }
    }
    return best;
  }

  function snapPiece(piece, slot) {
    piece.placed = true;
    piece.slot = slot;
    piece.flying = false;
    piece.x = slot.x;
    piece.y = slot.y;
    piece.scale = 1;
    piece.snapT = 0.35;
    slot.filled = true;
    selectedPiece = null;

    GGAudio.pop();
    scene.sparkle(slot.x, slot.y);

    /* Check if all slots are filled */
    var allDone = true;
    for (var i = 0; i < slots.length; i++) {
      if (!slots[i].filled) {
        allDone = false;
        break;
      }
    }
    if (allDone) {
      triggerToyAlive();
    }
  }

  function toyTakesOff() {
    if (!currentToy) return false;
    var id = currentToy.id;
    return id === "rocket" || id === "train" || id === "sailboat" || id === "butterfly";
  }

  function starFlightPos(t) {
    var morphDur = 0.44;
    var flyDur = 0.68;
    var sx = board.x, sy = board.y;
    var tx = W * 0.5 - 176 * 0.5 + 76 + stageDone * 38;
    var ty = 40;
    var startR = Math.min(W, H) * 0.16;
    var endR = 15;
    if (t < morphDur) {
      var u = Math.max(0, Math.min(1, t / morphDur));
      var pop = u < 0.7 ? (u / 0.7) * 1.18 : 1.18 - ((u - 0.7) / 0.3) * 0.18;
      return { x: sx, y: sy, r: startR * pop, rot: (1 - u) * -Math.PI * 1.2 };
    }
    var v = Math.max(0, Math.min(1, (t - morphDur) / flyDur));
    var e = v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
    var arcX = Math.sin(v * Math.PI) * (sx < tx ? -45 : 45);
    var arcY = -Math.sin(v * Math.PI) * 30;
    return {
      x: sx + (tx - sx) * e + arcX,
      y: sy + (ty - sy) * e + arcY,
      r: startR + (endR - startR) * e,
      rot: v * Math.PI * 2.5
    };
  }

  function drawBigGoldStar(x, y, r, rot) {
    if (r <= 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 232, 110, 0.34)";
    ctx.fill();
    starShape(0, 0, r);
    ctx.fillStyle = "#ffd93d";
    ctx.fill();
    ctx.strokeStyle = "#e08a00";
    ctx.lineWidth = Math.max(2.5, r * 0.12);
    ctx.lineJoin = "round";
    ctx.stroke();
    starShape(-r * 0.1, -r * 0.12, r * 0.45);
    ctx.fillStyle = "rgba(255, 255, 235, 0.75)";
    ctx.fill();
    ctx.restore();
  }

  function triggerToyAlive() {
    state = "alive";
    stateT = 0;
    dragging = null;
    selectedPiece = null;
    GGAudio.cheer();
    GGAudio.sparkle();
    if (currentToy.id === "rocket") GGAudio.whoosh();
    else if (currentToy.id === "train") { GGAudio.toot(); GGAudio.chug(); }
    else if (currentToy.id === "sailboat") GGAudio.toot();
    scene.confetti(board.x, board.y);
  }

  /* ------------------------------------------------------------ input */

  function hitPiece(x, y) {
    var i, p, rx, ry;
    for (i = pieces.length - 1; i >= 0; i--) {
      p = pieces[i];
      if (p.placed || p.flying) continue;
      rx = Math.max(44, p.w * 0.52);
      ry = Math.max(44, p.h * 0.52);
      if (Math.abs(x - p.x) <= rx && Math.abs(y - p.y) <= ry) {
        return p;
      }
    }
    return null;
  }

  function hitSlot(x, y) {
    var i, s, rx, ry;
    for (i = slots.length - 1; i >= 0; i--) {
      s = slots[i];
      if (s.filled) continue;
      rx = Math.max(44, s.w * 0.58);
      ry = Math.max(44, s.h * 0.58);
      if (Math.abs(x - s.x) <= rx && Math.abs(y - s.y) <= ry) {
        return s;
      }
    }
    return null;
  }

  var dragStartX = 0;
  var dragStartY = 0;
  var draggedDist = 0;

  function onDragStart(x, y) {
    if (state !== "play") return;
    var p = hitPiece(x, y);
    if (p) {
      dragging = p;
      dragStartX = x;
      dragStartY = y;
      draggedDist = 0;
      dragOffX = p.x - x;
      dragOffY = p.y - y;
      /* Move to top of draw order */
      var idx = pieces.indexOf(p);
      if (idx >= 0) {
        pieces.splice(idx, 1);
        pieces.push(p);
      }
      GGAudio.tap();
      return;
    }

    /* Tap-to-place backup: if a piece was selected and child taps its slot */
    if (selectedPiece) {
      var s = hitSlot(x, y);
      if (s && canFit(selectedPiece, s)) {
        selectedPiece.flying = true;
        selectedPiece.flyT = 0;
        selectedPiece.flyFromX = selectedPiece.x;
        selectedPiece.flyFromY = selectedPiece.y;
        selectedPiece.flyTarget = s;
        selectedPiece = null;
        GGAudio.whoosh();
      } else if (s) {
        selectedPiece.wiggleT = 0.45;
        GGAudio.wiggle();
      }
    }
  }

  function onDragMove(x, y) {
    if (!dragging || state !== "play") return;
    var dx = x - dragStartX;
    var dy = y - dragStartY;
    draggedDist = Math.max(draggedDist, Math.sqrt(dx * dx + dy * dy));
    dragging.x = x + dragOffX;
    dragging.y = y + dragOffY;
  }

  function onDragEnd(x, y) {
    if (!dragging || state !== "play") return;
    var p = dragging;
    dragging = null;

    /* If barely moved, treat as tap-select (for kids who tap instead of drag) */
    if (draggedDist < 14) {
      selectedPiece = (selectedPiece === p) ? null : p;
      return;
    }

    var match = findBestSlot(p, p.x, p.y);
    if (match) {
      snapPiece(p, match);
    } else {
      /* Dropped on board but wrong slot? Give gentle wiggle */
      var nearBoard = Math.abs(p.x - board.x) < board.w * 0.55 && Math.abs(p.y - board.y) < board.h * 0.55;
      if (nearBoard) {
        p.wiggleT = 0.45;
        GGAudio.wiggle();
      }
    }
  }

  /* ------------------------------------------------------------ update */

  function update(dt) {
    time += dt;
    scene.update(dt);

    var i, p;
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      if (p.wiggleT > 0) p.wiggleT = Math.max(0, p.wiggleT - dt);
      if (p.snapT > 0) p.snapT = Math.max(0, p.snapT - dt);

      if (p.flying && p.flyTarget) {
        p.flyT += dt * 4.2;
        var u = Math.min(1, p.flyT);
        var ease = 1 - (1 - u) * (1 - u);
        p.x = p.flyFromX + (p.flyTarget.x - p.flyFromX) * ease;
        p.y = p.flyFromY + (p.flyTarget.y - p.flyFromY) * ease - Math.sin(u * Math.PI) * 35;
        p.scale = 0.72 + 0.28 * ease;
        if (u >= 1) {
          snapPiece(p, p.flyTarget);
        }
      } else if (!p.placed && p !== dragging) {
        /* Smooth return to wooden tray */
        var k = Math.min(1, dt * 11);
        p.x += (p.homeX - p.x) * k;
        p.y += (p.homeY - p.y) * k;
        var targetS = (p === selectedPiece) ? 0.84 : 0.72;
        p.scale += (targetS - p.scale) * k;
      } else if (p === dragging) {
        p.scale += (1.06 - p.scale) * Math.min(1, dt * 14);
      }
    }

    if (starPopT > 0) starPopT = Math.max(0, starPopT - dt);

    if (state === "alive") {
      stateT += dt;
      /* Emit toy-specific exhaust / steam / sparkle trail */
      if (Math.random() < dt * 28) {
        if (currentToy.id === "rocket") {
          var rise = Math.pow(Math.max(0, stateT - 0.12), 2) * H * 0.95;
          aliveParticles.push({
            x: board.x + rand(-24, 24),
            y: Math.min(board.y + board.unit * 0.4, board.y + board.unit * 0.55 - rise * 0.55),
            vx: rand(-35, 35),
            vy: rand(40, 120),
            r: rand(14, 26),
            color: pick(["#ff5468", "#ff9f2e", "#ffe14a", "#fff4b8", "#5ce6ff"]),
            life: 0, maxLife: 1.1
          });
        } else if (currentToy.id === "train") {
          var slide = stateT * W * 0.52;
          aliveParticles.push({
            x: board.x + rand(-30, 30) + slide * 0.35,
            y: board.y + rand(-35, 10),
            vx: rand(-20, 10),
            vy: rand(-55, -20),
            r: rand(16, 28),
            color: pick(["#fffdf8", "#fff4cc", "#ffe8a0"]),
            life: 0, maxLife: 1.15
          });
        } else if (currentToy.id === "sailboat") {
          var sailX = stateT * W * 0.52;
          aliveParticles.push({
            x: board.x + rand(-26, 26) + sailX * 0.3,
            y: board.y + rand(-10, 30),
            vx: rand(-35, 15),
            vy: rand(-30, 15),
            r: rand(12, 22),
            color: pick(["#8ee8ff", "#fffef8", "#ffe14a"]),
            life: 0, maxLife: 1.1
          });
        } else if (currentToy.id === "butterfly") {
          aliveParticles.push({
            x: board.x + rand(-35, 35),
            y: board.y + rand(-35, 25),
            vx: rand(-35, 35),
            vy: rand(-45, 15),
            r: rand(10, 20),
            color: pick(["#ff8ad8", "#ffe14a", "#a8f0ff", "#fffdf8"]),
            life: 0, maxLife: 1.1
          });
        } else {
          aliveParticles.push({
            x: board.x + rand(-board.unit * 0.8, board.unit * 0.8),
            y: board.y + rand(-board.unit * 0.7, board.unit * 0.5),
            vx: rand(-45, 45),
            vy: rand(-90, -25),
            r: rand(8, 16),
            color: pick(["#ffe14a", "#ff6ea8", "#5ce6ff", "#ffffff"]),
            life: 0, maxLife: 0.75
          });
        }
      }
      if (stateT >= 1.45) {
        state = "star";
        stateT = 0;
        starLanded = false;
        GGAudio.whoosh();
        scene.sparkle(board.x, board.y);
        scene.confetti(board.x, board.y);
      }
    } else if (state === "star") {
      stateT += dt;
      /* Swirl leftover exhaust puffs inward into the forming star! */
      if (stateT < 0.44) {
        for (i = 0; i < aliveParticles.length; i++) {
          var ep = aliveParticles[i];
          ep.x += (board.x - ep.x) * Math.min(1, dt * 10);
          ep.y += (board.y - ep.y) * Math.min(1, dt * 10);
          ep.vx *= 0.85;
          ep.vy *= 0.85;
        }
      } else if (stateT < 1.12 && Math.random() < dt * 28) {
        /* Shimmering trail behind the flying star */
        var fp = starFlightPos(stateT);
        aliveParticles.push({
          x: fp.x + rand(-8, 8),
          y: fp.y + rand(-8, 8),
          vx: rand(-20, 20),
          vy: rand(-15, 25),
          r: rand(5, 11),
          color: pick(["#fffef0", "#ffd93d", "#ffe97a"]),
          life: 0, maxLife: 0.38
        });
      }
      if (!starLanded && stateT >= 1.12) {
        starLanded = true;
        starPopT = 0.42;
        var landX = W * 0.5 - 176 * 0.5 + 76 + stageDone * 38;
        scene.sparkle(landX, 40);
        GGAudio.sparkle();
      }
      if (stateT >= 1.62) {
        startRound(true);
      }
    }

    for (i = aliveParticles.length - 1; i >= 0; i--) {
      var ap = aliveParticles[i];
      ap.life += dt;
      ap.x += ap.vx * dt;
      ap.y += ap.vy * dt;
      if (ap.life >= ap.maxLife) aliveParticles.splice(i, 1);
    }
  }

  /* ------------------------------------------------------------ drawing */

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5 + r, y - h * 0.5);
    ctx.arcTo(x + w * 0.5, y - h * 0.5, x + w * 0.5, y + h * 0.5, r);
    ctx.arcTo(x + w * 0.5, y + h * 0.5, x - w * 0.5, y + h * 0.5, r);
    ctx.arcTo(x - w * 0.5, y + h * 0.5, x - w * 0.5, y - h * 0.5, r);
    ctx.arcTo(x - w * 0.5, y - h * 0.5, x + w * 0.5, y - h * 0.5, r);
    ctx.closePath();
  }

  function traceShape(shape, w, h) {
    var hw = w * 0.5;
    var hh = h * 0.5;
    var r;
    ctx.beginPath();
    if (shape === "rect") {
      r = Math.min(w, h) * 0.18;
      ctx.moveTo(-hw + r, -hh);
      ctx.arcTo(hw, -hh, hw, hh, r);
      ctx.arcTo(hw, hh, -hw, hh, r);
      ctx.arcTo(-hw, hh, -hw, -hh, r);
      ctx.arcTo(-hw, -hh, hw, -hh, r);
      ctx.closePath();
    } else if (shape === "tri") {
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
    } else if (shape === "circle" || shape === "wheel") {
      ctx.arc(0, 0, Math.min(hw, hh), 0, Math.PI * 2);
    } else if (shape === "hull") {
      ctx.moveTo(-hw, -hh * 0.6);
      ctx.lineTo(hw, -hh * 0.6);
      ctx.quadraticCurveTo(hw * 0.82, hh, 0, hh);
      ctx.quadraticCurveTo(-hw * 0.82, hh, -hw, -hh * 0.6);
      ctx.closePath();
    } else if (shape === "sailR") {
      ctx.moveTo(-hw, -hh);
      ctx.quadraticCurveTo(hw * 0.45, -hh * 0.15, hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
    } else if (shape === "sailL") {
      ctx.moveTo(hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.quadraticCurveTo(-hw * 0.3, -hh * 0.1, hw, -hh);
      ctx.closePath();
    } else if (shape === "star") {
      var pts = 5, outer = Math.min(hw, hh), inner = outer * 0.48, k, ang;
      for (k = 0; k < pts * 2; k++) {
        ang = (k * Math.PI) / pts - Math.PI * 0.5;
        r = k % 2 === 0 ? outer : inner;
        if (k === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
    } else if (shape === "arch") {
      ctx.moveTo(-hw, hh);
      ctx.lineTo(-hw, -hh * 0.15);
      ctx.arc(0, -hh * 0.15, hw, Math.PI, 0, false);
      ctx.lineTo(hw, hh);
      ctx.closePath();
    } else if (shape === "fins") {
      ctx.moveTo(-hw * 0.55, -hh);
      ctx.lineTo(hw * 0.55, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(hw * 0.42, hh * 0.65);
      ctx.lineTo(-hw * 0.42, hh * 0.65);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
    } else if (shape === "wingUL") {
      ctx.ellipse(0, 0, hw, hh, -0.35, 0, Math.PI * 2);
    } else if (shape === "wingUR") {
      ctx.ellipse(0, 0, hw, hh, 0.35, 0, Math.PI * 2);
    } else if (shape === "wingLL") {
      ctx.ellipse(0, 0, hw, hh, 0.3, 0, Math.PI * 2);
    } else if (shape === "wingLR") {
      ctx.ellipse(0, 0, hw, hh, -0.3, 0, Math.PI * 2);
    }
  }

  function drawPieceGraphic(piece, x, y, w, h, scale, isSlot) {
    ctx.save();
    ctx.translate(x, y);
    if (piece.wiggleT > 0) {
      ctx.rotate(Math.sin(piece.wiggleT * 36) * 0.16);
    }
    var popS = piece.snapT > 0 ? 1 + Math.sin((piece.snapT / 0.35) * Math.PI) * 0.14 : 1;
    ctx.scale(scale * popS, scale * popS);

    if (isSlot) {
      traceShape(piece.shape, w, h);
      ctx.fillStyle = piece.hintColor ? piece.color : "rgba(130, 86, 46, 0.24)";
      if (piece.hintColor) ctx.globalAlpha = 0.28;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = "rgba(110, 68, 32, 0.55)";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    /* Soft drop shadow under loose/dragged pieces */
    if (!piece.placed) {
      ctx.save();
      ctx.translate(0, piece === dragging ? 10 : 5);
      traceShape(piece.shape, w, h);
      ctx.fillStyle = "rgba(70, 35, 10, 0.22)";
      ctx.fill();
      ctx.restore();
    }

    /* Selection halo */
    if (piece === selectedPiece) {
      ctx.save();
      traceShape(piece.shape, w * 1.12, h * 1.12);
      ctx.strokeStyle = "#ffe14a";
      ctx.lineWidth = 6;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }

    /* Main toy piece fill */
    var grad = ctx.createLinearGradient(-w * 0.3, -h * 0.5, w * 0.3, h * 0.5);
    grad.addColorStop(0, piece.light);
    grad.addColorStop(0.45, piece.color);
    grad.addColorStop(1, piece.color);

    traceShape(piece.shape, w, h);
    ctx.fillStyle = grad;
    ctx.fill();

    /* Warm storybook gloss highlight */
    ctx.save();
    traceShape(piece.shape, w, h);
    ctx.clip();
    ctx.fillStyle = "rgba(255, 253, 245, 0.32)";
    ctx.beginPath();
    ctx.ellipse(-w * 0.14, -h * 0.28, w * 0.36, h * 0.18, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* Espresso outline */
    traceShape(piece.shape, w, h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = "round";
    ctx.stroke();

    /* Cute piece details */
    if (piece.detail === "window") {
      ctx.beginPath();
      ctx.arc(-w * 0.12, -h * 0.12, Math.min(w, h) * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fill();
    } else if (piece.detail === "hub") {
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, h) * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = "#ffe9b8";
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else if (piece.detail === "door") {
      ctx.beginPath();
      ctx.arc(w * 0.22, h * 0.08, Math.max(3, w * 0.08), 0, Math.PI * 2);
      ctx.fillStyle = "#ffe14a";
      ctx.fill();
    } else if (piece.detail === "eyes") {
      var ey = -h * 0.06;
      var ex = w * 0.2;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-ex, ey, Math.max(3, w * 0.09), 0, Math.PI * 2);
      ctx.arc(ex, ey, Math.max(3, w * 0.09), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-ex + 1.5, ey - 1.5, Math.max(1.5, w * 0.035), 0, Math.PI * 2);
      ctx.arc(ex + 1.5, ey - 1.5, Math.max(1.5, w * 0.035), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, ey + h * 0.14, w * 0.16, 0.15, Math.PI - 0.15);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawWoodenBoard() {
    ctx.save();
    /* Soft drop shadow */
    ctx.fillStyle = "rgba(55, 35, 10, 0.22)";
    drawRoundedRect(board.x, board.y + 10, board.w, board.h, 30);
    ctx.fill();

    /* Warm birch-wood storybook puzzle frame */
    var bg = ctx.createLinearGradient(board.x, board.y - board.h * 0.5, board.x, board.y + board.h * 0.5);
    bg.addColorStop(0, "#fff9eb");
    bg.addColorStop(0.55, "#f8e4be");
    bg.addColorStop(1, "#e8c892");
    ctx.fillStyle = bg;
    drawRoundedRect(board.x, board.y, board.w, board.h, 28);
    ctx.fill();

    ctx.strokeStyle = "#b87e42";
    ctx.lineWidth = 6;
    ctx.stroke();

    /* Inner recessed trim */
    ctx.strokeStyle = "rgba(255, 253, 245, 0.7)";
    ctx.lineWidth = 3;
    drawRoundedRect(board.x, board.y, board.w - 14, board.h - 14, 22);
    ctx.stroke();

    ctx.restore();
  }

  function drawWoodenTray() {
    ctx.save();
    ctx.fillStyle = "rgba(45, 30, 10, 0.24)";
    drawRoundedRect(tray.x, tray.y + 8, tray.w, tray.h, 28);
    ctx.fill();

    var tg = ctx.createLinearGradient(tray.x, tray.y - tray.h * 0.5, tray.x, tray.y + tray.h * 0.5);
    tg.addColorStop(0, "#fff8e8");
    tg.addColorStop(0.6, "#f2d6a6");
    tg.addColorStop(1, "#deb67a");
    ctx.fillStyle = tg;
    drawRoundedRect(tray.x, tray.y, tray.w, tray.h, 26);
    ctx.fill();

    ctx.strokeStyle = "#b87e42";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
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

  /* Stage number and three stars, matching Spell the Animal & Zoo Jigsaw. */
  function drawProgress() {
    var w = 176, h = 48, cx = W * 0.5, cy = 40;
    var got = stageDone + (starLanded ? 1 : 0);

    ctx.save();
    ctx.fillStyle = "rgba(255,253,245,0.92)";
    drawRoundedRect(cx, cy, w, h, 24);
    ctx.fill();
    ctx.strokeStyle = "#e0a040";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#8a3a00";
    ctx.font = "900 30px 'Avenir Next', 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(stage + 1), cx - w * 0.5 + 30, cy + 1);

    for (var i = 0; i < TOYS_PER_STAGE; i++) {
      var pop = (i === stageDone && starLanded && starPopT > 0) ? 1 + 0.55 * Math.sin((starPopT / 0.4) * Math.PI) : 1;
      starShape(cx - w * 0.5 + 76 + i * 38, cy, 15 * pop);
      ctx.fillStyle = i < got ? "#ffd93d" : "rgba(200,170,120,0.3)";
      ctx.fill();
      ctx.strokeStyle = i < got ? "#e08a00" : "rgba(160,120,70,0.5)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function render() {
    scene.draw(ctx);
    drawProgress();

    /* Wooden blueprint board & tray */
    if (state === "play") {
      drawWoodenBoard();
      drawWoodenTray();
    }

    var i, s, p;

    /* Recessed slots on the board */
    if (state === "play") {
      for (i = 0; i < slots.length; i++) {
        s = slots[i];
        if (!s.filled) {
          drawPieceGraphic(s, s.x, s.y, s.w, s.h, 1, true);
        }
      }
    }

    /* Alive / morph-to-star transform for the completed toy! */
    var drawToy = true;
    ctx.save();
    if (state === "alive") {
      var ax = 0, ay = 0, arot = 0, ascale = 1;
      if (currentToy.id === "rocket") {
        ay = -Math.pow(Math.max(0, stateT - 0.12), 2) * H * 0.95;
        ax = Math.sin(stateT * 38) * (stateT < 0.25 ? 6 : 2);
      } else if (currentToy.id === "sailboat") {
        ax = stateT * W * 0.55;
        ay = Math.sin(stateT * 7) * 14;
        arot = Math.sin(stateT * 7) * 0.08;
      } else if (currentToy.id === "butterfly") {
        ax = Math.sin(stateT * 4.5) * W * 0.18 + stateT * W * 0.32;
        ay = -stateT * H * 0.45 + Math.sin(stateT * 9) * 18;
        arot = Math.sin(stateT * 5) * 0.12;
      } else if (currentToy.id === "train") {
        ax = stateT * W * 0.55;
        ay = -Math.abs(Math.sin(stateT * 12)) * 10;
      } else {
        ay = -Math.abs(Math.sin(stateT * 8)) * 28;
        ascale = 1 + Math.sin(stateT * 8) * 0.06;
      }
      ctx.translate(board.x + ax, board.y + ay);
      ctx.rotate(arot);
      ctx.scale(ascale, ascale);
      ctx.translate(-board.x, -board.y);
    } else if (state === "star") {
      if (toyTakesOff()) {
        drawToy = false; /* Already launched offscreen — its exhaust turns into the star! */
      } else {
        /* Robot / Castle spins and shrinks directly into the star! */
        var mu = Math.min(1, stateT / 0.36);
        var ms = Math.max(0, 1 - mu);
        if (ms <= 0.02) {
          drawToy = false;
        } else {
          ctx.translate(board.x, board.y);
          ctx.rotate(mu * Math.PI * 1.4);
          ctx.scale(ms, ms);
          ctx.translate(-board.x, -board.y);
        }
      }
    }

    /* Draw placed pieces in blueprint order so overlapping parts layer right */
    if (drawToy) {
      for (i = 0; i < slots.length; i++) {
        s = slots[i];
        if (!s.filled) continue;
        for (var j = 0; j < pieces.length; j++) {
          if (pieces[j].slot === s) {
            drawPieceGraphic(pieces[j], pieces[j].x, pieces[j].y, pieces[j].w, pieces[j].h, pieces[j].scale, false);
            break;
          }
        }
      }
    }
    ctx.restore();

    /* Exhaust / steam / sparkle trail particles */
    for (i = 0; i < aliveParticles.length; i++) {
      var ap = aliveParticles[i];
      var aAlpha = Math.max(0, 1 - ap.life / ap.maxLife);
      ctx.save();
      ctx.globalAlpha = aAlpha;
      ctx.fillStyle = ap.color;
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, ap.r * (0.6 + 0.5 * (ap.life / ap.maxLife)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* Big golden star emerging from exhaust (or robot/castle) and flying to the progress bar */
    if (state === "star" && !starLanded) {
      var fp = starFlightPos(stateT);
      drawBigGoldStar(fp.x, fp.y, fp.r, fp.rot);
    }

    /* Draw loose tray / dragged pieces on top */
    if (state === "play") {
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        if (!p.placed) {
          drawPieceGraphic(p, p.x, p.y, p.w, p.h, p.scale, false);
        }
      }
    }

    /* Confetti, sparkles, and unified superstar celebration */
    scene.drawParticles(ctx);
  }

  GGShell.mount({
    canvas: canvas,
    ctx: ctx,
    resize: function (w, h) {
      W = w;
      H = h;
      scene.resize(w, h);
      computeLayout();
    },
    start: function () {
      startFresh();
    },
    dragStart: onDragStart,
    dragMove: onDragMove,
    dragEnd: onDragEnd,
    frame: function (dt) {
      update(dt);
      render();
    }
  });
})();
