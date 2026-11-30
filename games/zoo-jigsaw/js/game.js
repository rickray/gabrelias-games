/* Zoo Jigsaw — real interlocking 4-piece & 6-piece wooden jigsaw puzzle.
   Renders a crisp storybook animal portrait onto an offscreen canvas and
   slices it into interlocking jigsaw pieces with magnetic snap + big rewards! */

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

  /* Distinct cheerful storybook backdrop palettes for each portrait */
  var PORTRAIT_BGS = [
    { sky0: "#7ad4ff", sky1: "#fff2cc", hill0: "#8ee068", hill1: "#58b848", sun: "#ffe96b" },
    { sky0: "#9ec4ff", sky1: "#ffd8ea", hill0: "#7ed8a8", hill1: "#4bb882", sun: "#fff08a" },
    { sky0: "#68d8e8", sky1: "#fff4c8", hill0: "#a2e060", hill1: "#64b844", sun: "#ffe25c" },
    { sky0: "#ffb4d4", sky1: "#fff0c4", hill0: "#84d878", hill1: "#52b254", sun: "#fff39c" }
  ];

  /* --------------------------------------------------------------- state */

  function starsForStage(st) {
    return st < 2 ? 3 : st < 4 ? 4 : 5;
  }

  function badgeWidth(st) {
    return 62 + starsForStage(st) * 38;
  }

  var STAGES = [
    { cols: 2, rows: 2, ghost: true  }, /* Stage 1:  4 pieces + ghost hint */
    { cols: 2, rows: 2, ghost: false }, /* Stage 2:  4 pieces, no hint */
    { cols: 3, rows: 2, ghost: true  }, /* Stage 3:  6 pieces + ghost hint */
    { cols: 3, rows: 2, ghost: false }, /* Stage 4:  6 pieces, no hint */
    { cols: 3, rows: 3, ghost: true  }, /* Stage 5:  9 pieces + ghost hint */
    { cols: 3, rows: 3, ghost: false }, /* Stage 6:  9 pieces, no hint */
    { cols: 4, rows: 3, ghost: true  }, /* Stage 7: 12 pieces + ghost hint */
    { cols: 4, rows: 3, ghost: false }, /* Stage 8: 12 pieces, no hint */
    { cols: 4, rows: 4, ghost: false }, /* Stage 9: 16 pieces, no hint */
    { cols: 5, rows: 4, ghost: false }  /* Stage 10+: 20 pieces, no hint */
  ];

  var stage = 0;
  var stageDone = 0;
  var animalBag = [];
  var currentAnimal = "panda";
  var cols = 2;
  var rows = 2;
  var showGhost = true;

  var artCanvas = document.createElement("canvas");
  var artCtx = artCanvas.getContext("2d");

  var pieces = [];
  var dragging = null;
  var dragOffX = 0;
  var dragOffY = 0;
  var dragStartX = 0;
  var dragStartY = 0;
  var draggedDist = 0;
  var selectedPiece = null;

  var state = "play"; /* "play", "shimmer", "celebrate" */
  var stateT = 0;
  var starLanded = false;
  var starPopT = 0;

  /* Layout rects */
  var board = { x: 0, y: 0, w: 300, h: 300, cellW: 150, cellH: 150 };
  var tray = { x: 0, y: 0, w: 300, h: 300 };

  function computeLayout() {
    var landscape = W >= H;
    var aspect = cols / rows; /* 1.0 for 2x2, 1.5 for 3x2 */

    if (landscape) {
      var padX = 28;
      var topPad = 76;
      var botPad = 20;
      var availH = H - topPad - botPad;
      var maxBoardW = W * 0.50;
      var bh = Math.min(availH * 0.88, maxBoardW / aspect, 400);
      var bw = bh * aspect;

      board.w = bw;
      board.h = bh;
      board.x = padX + bw * 0.5 + Math.max(0, (W * 0.54 - bw - padX) * 0.5);
      board.y = topPad + availH * 0.5;

      var trayLeft = board.x + bw * 0.5 + 26;
      var trayRight = W - padX;
      tray.w = Math.max(180, trayRight - trayLeft);
      tray.h = Math.min(availH * 0.9, 420);
      tray.x = trayLeft + tray.w * 0.5;
      tray.y = topPad + availH * 0.5;
    } else {
      var padXp = 20;
      var bwP = Math.min(W - padXp * 2, 420);
      var bhP = Math.min(bwP / aspect, H * 0.42);
      bwP = bhP * aspect;

      board.w = bwP;
      board.h = bhP;
      board.x = W * 0.5;
      board.y = 86 + bhP * 0.5;

      tray.w = W - padXp * 2;
      tray.h = Math.max(170, H - (board.y + bhP * 0.5) - 42);
      tray.x = W * 0.5;
      tray.y = board.y + bhP * 0.5 + 20 + tray.h * 0.5;
    }

    board.cellW = board.w / cols;
    board.cellH = board.h / rows;
    repositionPieces();
  }

  function repositionPieces() {
    var i, p;
    var n = Math.max(1, pieces.length);
    var trayAspect = (tray.w - 28) / Math.max(1, tray.h - 28);
    var tCols = Math.max(2, Math.min(n, Math.round(Math.sqrt(n * trayAspect))));
    var tRows = Math.ceil(n / tCols);
    var slotW = (tray.w - 28) / tCols;
    var slotH = (tray.h - 28) / tRows;

    var baseScale = Math.min(0.84, Math.min((slotW * 0.72) / board.cellW, (slotH * 0.72) / board.cellH));

    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      p.targetX = (board.x - board.w * 0.5) + (p.col + 0.5) * board.cellW;
      p.targetY = (board.y - board.h * 0.5) + (p.row + 0.5) * board.cellH;

      var tc = p.trayIdx % tCols;
      var tr = Math.floor(p.trayIdx / tCols);
      p.homeX = (tray.x - (tray.w - 28) * 0.5) + (tc + 0.5) * slotW;
      p.homeY = (tray.y - (tray.h - 28) * 0.5) + (tr + 0.5) * slotH;
      p.trayScale = baseScale;

      if (p.placed) {
        p.x = p.targetX;
        p.y = p.targetY;
        p.scale = 1;
      } else if (p !== dragging && !p.flying) {
        p.x = p.homeX;
        p.y = p.homeY;
        p.scale = baseScale;
      }
    }
  }

  /* --------------------------------------------------- offscreen portrait */

  function renderPortrait(animalName) {
    var cellPx = Math.min(240, Math.floor(960 / Math.max(cols, rows)));
    var pw = cols * cellPx;
    var ph = rows * cellPx;
    artCanvas.width = pw;
    artCanvas.height = ph;

    var pal = pick(PORTRAIT_BGS);
    var c = artCtx;
    c.clearRect(0, 0, pw, ph);

    /* Sky */
    var sg = c.createLinearGradient(0, 0, 0, ph);
    sg.addColorStop(0, pal.sky0);
    sg.addColorStop(1, pal.sky1);
    c.fillStyle = sg;
    c.fillRect(0, 0, pw, ph);

    /* Sun in corner */
    c.fillStyle = pal.sun;
    c.beginPath();
    c.arc(pw * 0.84, ph * 0.17, ph * 0.11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#f0a020";
    c.lineWidth = 5;
    c.stroke();

    /* Soft clouds */
    c.fillStyle = "rgba(255,253,248,0.92)";
    c.beginPath();
    c.arc(pw * 0.18, ph * 0.19, ph * 0.075, 0, Math.PI * 2);
    c.arc(pw * 0.26, ph * 0.16, ph * 0.095, 0, Math.PI * 2);
    c.arc(pw * 0.34, ph * 0.20, ph * 0.07, 0, Math.PI * 2);
    c.fill();

    /* Rolling meadow hill */
    var hg = c.createLinearGradient(0, ph * 0.62, 0, ph);
    hg.addColorStop(0, pal.hill0);
    hg.addColorStop(1, pal.hill1);
    c.fillStyle = hg;
    c.beginPath();
    c.moveTo(0, ph);
    c.lineTo(0, ph * 0.68);
    c.quadraticCurveTo(pw * 0.3, ph * 0.56, pw * 0.62, ph * 0.68);
    c.quadraticCurveTo(pw * 0.85, ph * 0.76, pw, ph * 0.64);
    c.lineTo(pw, ph);
    c.closePath();
    c.fill();

    /* Decorative corner flowers so edge pieces have rich visual clues! */
    var fls = [
      { x: pw * 0.14, y: ph * 0.82, col: "#ff6b8b" },
      { x: pw * 0.24, y: ph * 0.89, col: "#ffd93d" },
      { x: pw * 0.84, y: ph * 0.80, col: "#a67cff" },
      { x: pw * 0.75, y: ph * 0.89, col: "#ff9f43" }
    ];
    for (var fi = 0; fi < fls.length; fi++) {
      var fl = fls[fi];
      for (var k = 0; k < 5; k++) {
        var ang = (k / 5) * Math.PI * 2;
        c.fillStyle = fl.col;
        c.beginPath();
        c.arc(fl.x + Math.cos(ang) * 14, fl.y + Math.sin(ang) * 14, 11, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#ffe14a";
      c.beginPath();
      c.arc(fl.x, fl.y, 9, 0, Math.PI * 2);
      c.fill();
    }

    /* Big hero animal in the center of the portrait */
    var animalScale = (Math.min(pw, ph) * 0.62) / 96;
    c.save();
    c.translate(pw * 0.5, ph * 0.54);
    GGAnimals.draw(c, animalName, 0, 0, animalScale, 0.4, "");
    c.restore();
  }

  /* --------------------------------------------------- jigsaw edge path */

  /* Trace one jigsaw edge from (x1,y1) to (x2,y2).
     dir: 0 = flat border, +1 = tab protruding right of vector, -1 = blank inward. */
  function edgeSegment(c, x1, y1, x2, y2, dir) {
    if (dir === 0) {
      c.lineTo(x2, y2);
      return;
    }
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / len;
    var uy = dy / len;
    /* Perpendicular normal */
    var nx = -uy * dir;
    var ny = ux * dir;

    var tabH = len * 0.22;
    var p = function (t, n) {
      return [x1 + dx * t + nx * tabH * n, y1 + dy * t + ny * tabH * n];
    };

    var a = p(0.35, 0);
    var b1 = p(0.39, -0.14);
    var b2 = p(0.32, 0.95);
    var mid = p(0.50, 1.0);
    var c1 = p(0.68, 0.95);
    var c2 = p(0.61, -0.14);
    var d = p(0.65, 0);

    c.lineTo(a[0], a[1]);
    c.bezierCurveTo(b1[0], b1[1], b2[0], b2[1], mid[0], mid[1]);
    c.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], d[0], d[1]);
    c.lineTo(x2, y2);
  }

  function traceJigsawPiece(c, x, y, w, h, top, right, bottom, left) {
    c.beginPath();
    c.moveTo(x, y);
    edgeSegment(c, x, y, x + w, y, top);
    edgeSegment(c, x + w, y, x + w, y + h, right);
    edgeSegment(c, x + w, y + h, x, y + h, bottom);
    edgeSegment(c, x, y + h, x, y, left);
    c.closePath();
  }

  /* --------------------------------------------------------------- rounds */

  function nextAnimal() {
    if (!animalBag.length) {
      animalBag = GGAnimals.names.slice();
      shuffle(animalBag);
    }
    return animalBag.pop();
  }

  function startFresh() {
    stage = 0;
    stageDone = 0;
    animalBag = [];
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

    if (advance) {
      stageDone++;
      if (stageDone >= starsForStage(stage)) {
        stageDone = 0;
        stage++;
      }
    }

    var cfg = STAGES[Math.min(stage, STAGES.length - 1)];
    cols = cfg.cols;
    rows = cfg.rows;
    showGhost = cfg.ghost;

    currentAnimal = nextAnimal();
    renderPortrait(currentAnimal);

    /* Generate matching random tab/blank directions for all internal edges */
    var hEdges = []; /* horizontal edges between rows */
    var vEdges = []; /* vertical edges between cols */
    var r, c;
    for (r = 0; r < rows - 1; r++) {
      hEdges[r] = [];
      for (c = 0; c < cols; c++) {
        hEdges[r][c] = Math.random() < 0.5 ? 1 : -1;
      }
    }
    for (r = 0; r < rows; r++) {
      vEdges[r] = [];
      for (c = 0; c < cols - 1; c++) {
        vEdges[r][c] = Math.random() < 0.5 ? 1 : -1;
      }
    }

    pieces = [];
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        var topDir = r === 0 ? 0 : -hEdges[r - 1][c];
        var rightDir = c === cols - 1 ? 0 : vEdges[r][c];
        var bottomDir = r === rows - 1 ? 0 : hEdges[r][c];
        var leftDir = c === 0 ? 0 : -vEdges[r][c - 1];

        pieces.push({
          row: r,
          col: c,
          top: topDir,
          right: rightDir,
          bottom: bottomDir,
          left: leftDir,
          placed: false,
          trayIdx: pieces.length,
          x: 0, y: 0,
          homeX: 0, homeY: 0,
          targetX: 0, targetY: 0,
          scale: 0.7,
          trayScale: 0.7,
          snapT: 0,
          wiggleT: 0,
          flying: false,
          flyT: 0,
          flyFromX: 0, flyFromY: 0
        });
      }
    }

    /* Shuffle tray slots */
    var order = [];
    for (var i = 0; i < pieces.length; i++) order.push(i);
    shuffle(order);
    for (i = 0; i < pieces.length; i++) pieces[i].trayIdx = order[i];

    computeLayout();
  }

  /* ------------------------------------------------------------ input */

  function hitPiece(x, y) {
    var i, p, rx, ry;
    for (i = pieces.length - 1; i >= 0; i--) {
      p = pieces[i];
      if (p.placed || p.flying) continue;
      rx = Math.max(46, board.cellW * p.scale * 0.56);
      ry = Math.max(46, board.cellH * p.scale * 0.56);
      if (Math.abs(x - p.x) <= rx && Math.abs(y - p.y) <= ry) {
        return p;
      }
    }
    return null;
  }

  function snapPiece(p) {
    p.placed = true;
    p.flying = false;
    p.x = p.targetX;
    p.y = p.targetY;
    p.scale = 1;
    p.snapT = 0.32;
    selectedPiece = null;

    GGAudio.pop();
    scene.sparkle(p.targetX, p.targetY);

    var allDone = true;
    for (var i = 0; i < pieces.length; i++) {
      if (!pieces[i].placed) {
        allDone = false;
        break;
      }
    }
    if (allDone) {
      state = "shimmer";
      stateT = 0;
      GGAudio.sparkle();
      scene.confetti(board.x, board.y);
      GGAudio.animal(currentAnimal, function () {
        GGAudio.say(currentAnimal, { delay: 400 });
      });
    }
  }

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
      var idx = pieces.indexOf(p);
      if (idx >= 0) {
        pieces.splice(idx, 1);
        pieces.push(p);
      }
      GGAudio.tap();
      return;
    }

    /* Tap-to-place backup: tap matching cell on the board */
    if (selectedPiece) {
      var dx = x - selectedPiece.targetX;
      var dy = y - selectedPiece.targetY;
      var rad = Math.max(60, Math.min(board.cellW, board.cellH) * 0.58);
      if (Math.sqrt(dx * dx + dy * dy) < rad) {
        selectedPiece.flying = true;
        selectedPiece.flyT = 0;
        selectedPiece.flyFromX = selectedPiece.x;
        selectedPiece.flyFromY = selectedPiece.y;
        selectedPiece = null;
        GGAudio.whoosh();
      } else if (Math.abs(x - board.x) < board.w * 0.52 && Math.abs(y - board.y) < board.h * 0.52) {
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

  function onDragEnd() {
    if (!dragging || state !== "play") return;
    var p = dragging;
    dragging = null;

    if (draggedDist < 14) {
      selectedPiece = (selectedPiece === p) ? null : p;
      return;
    }

    var dx = p.x - p.targetX;
    var dy = p.y - p.targetY;
    var snapRad = Math.max(64, Math.min(board.cellW, board.cellH) * 0.56);
    if (Math.sqrt(dx * dx + dy * dy) < snapRad) {
      snapPiece(p);
    } else if (Math.abs(p.x - board.x) < board.w * 0.54 && Math.abs(p.y - board.y) < board.h * 0.54) {
      p.wiggleT = 0.45;
      GGAudio.wiggle();
    }
  }

  /* ------------------------------------------------------------ update */

  function update(dt) {
    time += dt;
    scene.update(dt);

    var i, p;
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      if (p.snapT > 0) p.snapT = Math.max(0, p.snapT - dt);
      if (p.wiggleT > 0) p.wiggleT = Math.max(0, p.wiggleT - dt);

      if (p.flying) {
        p.flyT += dt * 4.2;
        var u = Math.min(1, p.flyT);
        var ease = 1 - (1 - u) * (1 - u);
        p.x = p.flyFromX + (p.targetX - p.flyFromX) * ease;
        p.y = p.flyFromY + (p.targetY - p.flyFromY) * ease - Math.sin(u * Math.PI) * 32;
        p.scale = p.trayScale + (1 - p.trayScale) * ease;
        if (u >= 1) snapPiece(p);
      } else if (!p.placed && p !== dragging) {
        var k = Math.min(1, dt * 11);
        p.x += (p.homeX - p.x) * k;
        p.y += (p.homeY - p.y) * k;
        var goalS = (p === selectedPiece) ? Math.min(0.95, p.trayScale * 1.14) : p.trayScale;
        p.scale += (goalS - p.scale) * k;
      } else if (p === dragging) {
        p.scale += (1.03 - p.scale) * Math.min(1, dt * 14);
      }
    }

    if (starPopT > 0) starPopT = Math.max(0, starPopT - dt);

    if (state === "shimmer") {
      stateT += dt;
      if (stateT >= 0.9) {
        state = "celebrate";
        stateT = 0;
        starLanded = false;
        GGAudio.cheer();
        var bw = badgeWidth(stage);
        var targetX = W * 0.5 - bw * 0.5 + 76 + stageDone * 38;
        scene.celebrate({
          animal: currentAnimal,
          x: board.x,
          y: board.y,
          duration: 2.9,
          starTarget: {
            x: targetX,
            y: 40,
            r: 15,
            onLand: function () {
              starLanded = true;
              starPopT = 0.4;
            }
          }
        });
      }
    } else if (state === "celebrate") {
      stateT += dt;
      if (stateT >= 3.35) {
        startRound(true);
      }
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

  function drawBoardFrame() {
    var pad = 16;
    ctx.save();
    /* Shadow */
    ctx.fillStyle = "rgba(55, 35, 10, 0.24)";
    drawRoundedRect(board.x, board.y + 10, board.w + pad * 2, board.h + pad * 2, 26);
    ctx.fill();

    /* Warm wooden frame */
    var fg = ctx.createLinearGradient(board.x, board.y - board.h * 0.5, board.x, board.y + board.h * 0.5);
    fg.addColorStop(0, "#fff8e6");
    fg.addColorStop(0.55, "#f2d6a6");
    fg.addColorStop(1, "#d9b074");
    ctx.fillStyle = fg;
    drawRoundedRect(board.x, board.y, board.w + pad * 2, board.h + pad * 2, 24);
    ctx.fill();
    ctx.strokeStyle = "#a87038";
    ctx.lineWidth = 5.5;
    ctx.stroke();

    /* Recessed inner well */
    var bx = board.x - board.w * 0.5;
    var by = board.y - board.h * 0.5;
    ctx.fillStyle = "#e6cfa8";
    ctx.fillRect(bx, by, board.w, board.h);

    /* Optional ghost picture hint on early rounds */
    if (showGhost && state === "play") {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.drawImage(artCanvas, bx, by, board.w, board.h);
      ctx.restore();
    }

    /* Subtle jigsaw guide outlines on the board */
    if (state === "play") {
      ctx.strokeStyle = "rgba(120, 74, 34, 0.28)";
      ctx.lineWidth = 2.2;
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        var px = bx + p.col * board.cellW;
        var py = by + p.row * board.cellH;
        traceJigsawPiece(ctx, px, py, board.cellW, board.cellH, p.top, p.right, p.bottom, p.left);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = "#9c6630";
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, board.w, board.h);
    ctx.restore();
  }

  function drawTrayFrame() {
    ctx.save();
    ctx.fillStyle = "rgba(50, 30, 10, 0.2)";
    drawRoundedRect(tray.x, tray.y + 8, tray.w, tray.h, 26);
    ctx.fill();

    var tg = ctx.createLinearGradient(tray.x, tray.y - tray.h * 0.5, tray.x, tray.y + tray.h * 0.5);
    tg.addColorStop(0, "#fff9eb");
    tg.addColorStop(0.6, "#f4dab0");
    tg.addColorStop(1, "#dfba80");
    ctx.fillStyle = tg;
    drawRoundedRect(tray.x, tray.y, tray.w, tray.h, 24);
    ctx.fill();
    ctx.strokeStyle = "#b87e42";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  function drawPiece(p, seamAlpha) {
    var cw = board.cellW;
    var ch = board.cellH;
    var popS = p.snapT > 0 ? 1 + Math.sin((p.snapT / 0.32) * Math.PI) * 0.1 : 1;
    var sc = p.scale * popS;

    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.wiggleT > 0) ctx.rotate(Math.sin(p.wiggleT * 36) * 0.14);
    ctx.scale(sc, sc);

    /* Drop shadow for unplaced pieces */
    if (!p.placed) {
      ctx.save();
      ctx.translate(0, p === dragging ? 10 : 5);
      traceJigsawPiece(ctx, -cw * 0.5, -ch * 0.5, cw, ch, p.top, p.right, p.bottom, p.left);
      ctx.fillStyle = "rgba(65, 35, 10, 0.25)";
      ctx.fill();
      ctx.restore();
    }

    /* Selection glow */
    if (p === selectedPiece) {
      ctx.save();
      traceJigsawPiece(ctx, -cw * 0.5, -ch * 0.5, cw, ch, p.top, p.right, p.bottom, p.left);
      ctx.strokeStyle = "#ffe14a";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.restore();
    }

    /* Clip to interlocking jigsaw shape and draw the full portrait offset cleanly */
    ctx.save();
    traceJigsawPiece(ctx, -cw * 0.5, -ch * 0.5, cw, ch, p.top, p.right, p.bottom, p.left);
    ctx.clip();
    ctx.drawImage(
      artCanvas,
      -p.col * cw - cw * 0.5,
      -p.row * ch - ch * 0.5,
      board.w,
      board.h
    );
    ctx.restore();

    /* Crisp wooden piece outline (fades away during golden shimmer!) */
    if (seamAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = seamAlpha;
      traceJigsawPiece(ctx, -cw * 0.5, -ch * 0.5, cw, ch, p.top, p.right, p.bottom, p.left);
      ctx.strokeStyle = INK;
      ctx.lineWidth = p.placed ? 2.4 : 3.2;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }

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

  /* Stage number and stars (3 for L1-2, 4 for L3-4, 5 for L5+). */
  function drawProgress() {
    var total = starsForStage(stage);
    var w = badgeWidth(stage), h = 48, cx = W * 0.5, cy = 40;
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

    for (var i = 0; i < total; i++) {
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

    if (state !== "celebrate") {
      drawBoardFrame();
      if (state === "play") drawTrayFrame();

      var seamAlpha = state === "shimmer" ? Math.max(0, 1 - stateT / 0.5) : 1;
      var i;
      /* Placed pieces first */
      for (i = 0; i < pieces.length; i++) {
        if (pieces[i].placed) drawPiece(pieces[i], seamAlpha);
      }

      /* Golden shimmer sweep across completed portrait */
      if (state === "shimmer") {
        var bx = board.x - board.w * 0.5;
        var by = board.y - board.h * 0.5;
        var sweepX = bx - board.w * 0.3 + (stateT / 0.8) * (board.w * 1.6);
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, board.w, board.h);
        ctx.clip();
        var sh = ctx.createLinearGradient(sweepX - 60, by, sweepX + 60, by + board.h);
        sh.addColorStop(0, "rgba(255, 250, 210, 0)");
        sh.addColorStop(0.5, "rgba(255, 250, 210, 0.7)");
        sh.addColorStop(1, "rgba(255, 250, 210, 0)");
        ctx.fillStyle = sh;
        ctx.fillRect(bx, by, board.w, board.h);
        ctx.restore();
      }

      /* Loose / dragged pieces on top */
      for (i = 0; i < pieces.length; i++) {
        if (!pieces[i].placed) drawPiece(pieces[i], 1);
      }
    }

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
