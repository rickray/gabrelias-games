/* Gabrelia's Games — the cast. Sticker-style canvas animals shared by every
   game: soft gradients, outlines, no image files. */

(function (global) {
  "use strict";

  var INK = "#462816";
  var mood = "";      /* set per draw() call: "" or "happy" */

  function hexMix(a, b, t) {
    if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return a;
    var out = "#", i, x, y;
    for (i = 1; i < 7; i += 2) {
      x = parseInt(a.substr(i, 2), 16);
      y = parseInt(b.substr(i, 2), 16);
      out += ("0" + Math.round(x + (y - x) * t).toString(16)).slice(-2);
    }
    return out;
  }

  /* Gradients live in animal-local (unscaled) space and are built once. */
  var G = {};

  function rad(ctx, key, x0, y0, r0, x1, y1, r1, a, b, c) {
    var g = G[key];
    if (g) return g;
    g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    g.addColorStop(0, a);
    if (c) {
      g.addColorStop(0.55, b);
      g.addColorStop(1, c);
    } else {
      g.addColorStop(1, b);
    }
    G[key] = g;
    return g;
  }

  function contactShadow(ctx, x, y, rx, ry) {
    var g = rad(ctx, "shadow", 0, 0, 0, 0, 0, 1, "rgba(40,30,20,0.28)", "rgba(40,30,20,0)");
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  /* Soft filled ellipse + warm storybook outline. Light sits top-left. */
  function blob(ctx, x, y, rx, ry, key, light, mid, dark, rot) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    /* Storybook toy look: warm sunlit top-left, gentle shaded far side, soft highlight + bounce. */
    var g = rad(ctx, key, -rx * 0.35, -ry * 0.45, 0, 0, 0, Math.max(rx, ry), light, mid, hexMix(mid, dark, 0.42));
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    if (rx > 8 && ry > 8) {
      ctx.beginPath();
      ctx.ellipse(-rx * 0.28, -ry * 0.5, rx * 0.38, ry * 0.17, -0.25, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,250,235,0.32)";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(rx * 0.24, ry * 0.56, rx * 0.32, ry * 0.12, -0.2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,238,200,0.16)";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  function blobSolid(ctx, x, y, rx, ry, fill, dark, rot) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (dark) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    ctx.restore();
  }

  function circle(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function blinkT(t, off) {
    var p = (t + off) % 4;
    if (p > 3.88) return 1;
    if (p > 3.76) return (p - 3.76) / 0.12;
    return 0;
  }

  /* Iris + pupil + catchlights; lids squeeze shut on blink; mood swaps the shape. */
  function glossyEye(ctx, x, y, r, t, off, iris) {
    var b = blinkT(t, off == null ? 0 : off);
    iris = iris || "#2a1a10";
    if (mood === "happy") {
      /* Smiling eyes: a fat upturned arc. */
      ctx.beginPath();
      ctx.arc(x, y + r * 0.35, r * 0.85, Math.PI * 1.1, Math.PI * 1.9);
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = Math.max(2.4, r * 0.5) + 3;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2.4, r * 0.5);
      ctx.stroke();
      return;
    }
    if (b > 0.72) {
      /* Blink: lids shut into a soft curve. */
      ctx.beginPath();
      ctx.moveTo(x - r * 1.05, y);
      ctx.quadraticCurveTo(x, y + r * 0.35, x + r * 1.05, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, r * 0.45);
      ctx.lineCap = "round";
      ctx.stroke();
      return;
    }
    /* Big toy eyes: mostly iris, two catchlights; squeeze as the blink starts. */
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 1 - b * 0.85);
    circle(ctx, 0, 0, r * 1.05, "#fff");
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    circle(ctx, r * 0.08, r * 0.1, r * 0.84, hexMix(iris === "#2a1a10" ? "#7a4420" : iris, "#1a0e08", 0.12));
    circle(ctx, r * 0.1, r * 0.14, r * 0.52, "#160c07");
    circle(ctx, r * 0.34, -r * 0.3, r * 0.3, "#fffef8");
    circle(ctx, -r * 0.28, r * 0.36, r * 0.15, "rgba(255,250,238,0.85)");
    ctx.restore();
  }

  function smile(ctx, x, y, w, thick) {
    var ink = INK;
    if (mood === "happy") {
      /* Open laughing mouth with a tongue. */
      var mouth = function () {
        ctx.beginPath();
        ctx.moveTo(x - w * 1.05, y + w * 0.2);
        ctx.quadraticCurveTo(x, y + w * 0.5, x + w * 1.05, y + w * 0.2);
        ctx.quadraticCurveTo(x, y + w * 1.75, x - w * 1.05, y + w * 0.2);
        ctx.closePath();
      };
      mouth();
      ctx.fillStyle = "#7a2630";
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(x, y + w * 1.15, w * 0.6, w * 0.38, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff7f96";
      ctx.fill();
      ctx.restore();
      mouth();
      ctx.strokeStyle = ink;
      ctx.lineWidth = thick || 2.6;
      ctx.lineJoin = "round";
      ctx.stroke();
      return;
    }
    ctx.beginPath();
    ctx.arc(x, y, w, 0.18, Math.PI - 0.18);
    ctx.strokeStyle = ink;
    ctx.lineWidth = thick || 2.6;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  function blush(ctx, x, y, s) {
    s = s || 1;
    /* Soft-edged rosy cheeks. */
    var g = rad(ctx, "blush", 0, 0, 0, 0, 0, 1, "rgba(255,118,128,0.48)", "rgba(255,118,128,0)");
    var k, sx;
    for (k = -1; k <= 1; k += 2) {
      sx = x + k * 21 * s;
      ctx.save();
      ctx.translate(sx, y + 1);
      ctx.scale(10 * s, 6.5 * s);
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
  }

  function polyFill(ctx, pts, fill, dark) {
    var i;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (dark) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }

  /* A sitting chibi body under a head: hind feet, round body, optional
     belly, two front paws. c, belly and paw are [light, mid, dark]. */
  function sitBody(ctx, key, c, belly, paw) {
    paw = paw || c;
    blob(ctx, -12, 40, 10, 6, key + "-foot", paw[0], paw[1], paw[2]);
    blob(ctx, 12, 40, 10, 6, key + "-foot", paw[0], paw[1], paw[2]);
    blob(ctx, 0, 24, 22, 18, key + "-body", c[0], c[1], c[2]);
    if (belly) blob(ctx, 0, 28, 13, 11, key + "-belly", belly[0], belly[1], belly[2]);
    blob(ctx, -10, 31, 7, 6, key + "-paw", paw[0], paw[1], paw[2]);
    blob(ctx, 10, 31, 7, 6, key + "-paw", paw[0], paw[1], paw[2]);
  }

  /* Heads sit up and a touch smaller once there is a body below them. */
  function onTop(ctx, drawHead, t) {
    ctx.save();
    ctx.translate(0, -14);
    ctx.scale(0.84, 0.84);
    drawHead(ctx, t);
    ctx.restore();
  }

  /* A curvy outlined tail from (sx, sy) to (ex, ey). */
  function tail(ctx, sx, sy, ex, ey, bend, color, width) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + bend, (sy + ey) / 2 + bend * 0.4, ex, ey);
    ctx.strokeStyle = INK;
    ctx.lineWidth = width + 4;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  /* ---- drawers: each gets (ctx, t); local origin is animal centre ---- */

  var drawers = {
    lion: function (ctx, t) {
      var sw = Math.sin(t * 3) * 4;
      contactShadow(ctx, 0, 46, 32, 9);
      tail(ctx, 16, 34, 34 + sw, 14, 20, "#ffc84a", 5);
      blob(ctx, 34 + sw, 12, 7, 7, "lion-tuft", "#ffb028", "#ff8a1a", "#c45a10");
      sitBody(ctx, "lion", ["#ffe08a", "#ffd36a", "#c48a28"], ["#fff2c8", "#ffe8a8", "#d0a850"]);
      onTop(ctx, drawers.lionHead, t);
    },

    lionHead: function (ctx, t) {
      var i, a, r;
      for (i = 0; i < 12; i++) {
        a = (i / 12) * Math.PI * 2 + Math.sin(t * 2 + i) * 0.03;
        r = 38 + (i % 2) * 3;
        blob(
          ctx,
          Math.cos(a) * r,
          Math.sin(a) * r * 0.95,
          15,
          12,
          i % 2 ? "lion-m1" : "lion-m0",
          i % 2 ? "#ffb028" : "#ffc84a",
          i % 2 ? "#ff8a1a" : "#ff9a20",
          "#c45a10",
          a
        );
      }
      blob(ctx, 0, 2, 30, 28, "lion-face", "#ffe08a", "#ffd36a", "#c48a28");
      blob(ctx, -22, -22, 10, 8, "lion-ear", "#ffe08a", "#ffd36a", "#c48a28");
      blob(ctx, 22, -22, 10, 8, "lion-ear", "#ffe08a", "#ffd36a", "#c48a28");
      blobSolid(ctx, -22, -22, 5, 4, "#f4a0b8");
      blobSolid(ctx, 22, -22, 5, 4, "#f4a0b8");
      glossyEye(ctx, -11, -4, 7, t, 0.2);
      glossyEye(ctx, 11, -4, 7, t, 0.55);
      blob(ctx, 0, 9, 8, 6, "lion-nose", "#e09040", "#c46a20", "#8a4010");
      circle(ctx, -2.5, 8, 1.6, "#3a2010");
      circle(ctx, 2.5, 8, 1.6, "#3a2010");
      smile(ctx, 0, 14, 12);
      blush(ctx, 0, 10, 0.9);
    },

    elephant: function (ctx, t) {
      var sw = Math.sin(t * 3) * 3;
      contactShadow(ctx, 0, 46, 34, 9);
      tail(ctx, -18, 32, -30 + sw, 26, -6, "#b7c2d1", 3);
      sitBody(ctx, "elephant", ["#d0d8e4", "#b7c2d1", "#6a7588"], ["#e4eaf2", "#d8e0ea", "#9aa6b8"]);
      blobSolid(ctx, -12, 42, 6, 2.5, "#f4f6fa");
      blobSolid(ctx, 12, 42, 6, 2.5, "#f4f6fa");
      onTop(ctx, drawers.elephantHead, t);
    },

    elephantHead: function (ctx, t) {
      var curl = Math.sin(t * 2.2) * 0.18;
      blob(ctx, -36, 4, 22, 26, "el-earL", "#c5cedb", "#9aa6b8", "#5a6578");
      blob(ctx, 36, 4, 22, 26, "el-earR", "#c5cedb", "#9aa6b8", "#5a6578");
      blobSolid(ctx, -36, 4, 14, 18, "#d8e0ea");
      blobSolid(ctx, 36, 4, 14, 18, "#d8e0ea");
      blob(ctx, 0, 4, 30, 28, "el-head", "#d0d8e4", "#b7c2d1", "#6a7588");
      ctx.save();
      ctx.translate(0, 22);
      ctx.rotate(0.22 + curl);
      blob(ctx, 6, 20, 9, 22, "el-trunk", "#c5cedb", "#9aa6b8", "#5a6578");
      blobSolid(ctx, 8, 18, 4.5, 14, "#d8e0ea");
      ctx.restore();
      glossyEye(ctx, -10, -2, 6.5, t, 1.1);
      glossyEye(ctx, 12, -2, 6.5, t, 1.4);
      blobSolid(ctx, -18, 16, 4.5, 3.5, "#fff");
      blobSolid(ctx, 18, 16, 4.5, 3.5, "#fff");
      smile(ctx, 0, 14, 8, 2.2);
    },

    giraffe: function (ctx, t) {
      var spots = [
        [-10, 22],
        [8, 30],
        [-6, 8],
        [4, -2],
        [-8, -28],
        [10, -22]
      ];
      var s;
      contactShadow(ctx, 0, 44, 28, 9);
      tail(ctx, -20, 28, -30, 38, -4, "#ffd24a", 3);
      blob(ctx, -30, 39, 3.5, 4, "gir-tuft", "#c46a20", "#a05010", "#6a3008");
      blob(ctx, 0, 28, 22, 16, "gir-body", "#ffe06a", "#ffd24a", "#c48a18");
      blob(ctx, -9, 38, 5.5, 9, "gir-leg", "#ffe06a", "#ffd24a", "#c48a18");
      blob(ctx, 9, 38, 5.5, 9, "gir-leg", "#ffe06a", "#ffd24a", "#c48a18");
      blob(ctx, -9, 46, 6, 3.5, "gir-hoof", "#a06a3a", "#7a4a20", "#4a2a10");
      blob(ctx, 9, 46, 6, 3.5, "gir-hoof", "#a06a3a", "#7a4a20", "#4a2a10");
      blob(ctx, -4, 2, 10, 26, "gir-neck", "#ffe06a", "#ffd24a", "#c48a18");
      blob(ctx, 2, -26, 18, 17, "gir-head", "#ffe06a", "#ffd24a", "#c48a18");
      for (s = 0; s < spots.length; s++) {
        blobSolid(ctx, spots[s][0], spots[s][1], 5.5, 4.5, "#d4891a", "#a06010");
      }
      blob(ctx, -8, -42, 4.5, 8, "gir-oss", "#ffe06a", "#ffd24a", "#c48a18");
      blob(ctx, 10, -42, 4.5, 8, "gir-oss", "#ffe06a", "#ffd24a", "#c48a18");
      blob(ctx, -8, -50, 4.5, 4.5, "gir-knob", "#e09040", "#c46a20", "#8a4010");
      blob(ctx, 10, -50, 4.5, 4.5, "gir-knob", "#e09040", "#c46a20", "#8a4010");
      blob(ctx, -16, -30, 7, 5, "gir-ear", "#ffe06a", "#ffd24a", "#c48a18");
      blob(ctx, 16, -28, 7, 5, "gir-ear", "#ffe06a", "#ffd24a", "#c48a18");
      glossyEye(ctx, -4, -28, 5.5, t, 0.8);
      glossyEye(ctx, 10, -26, 5.5, t, 1.2);
      blob(ctx, 6, -18, 7, 4.5, "gir-nose", "#f0a850", "#e09040", "#a06020");
      smile(ctx, 4, -14, 6, 2);
      blush(ctx, 3, -20, 0.55);
    },

    penguin: function (ctx, t) {
      contactShadow(ctx, 0, 46, 28, 9);
      blob(ctx, 0, 6, 26, 36, "pen-body", "#3a4558", "#1d2430", "#0a0e14");
      blob(ctx, 0, 12, 18, 26, "pen-belly", "#ffffff", "#f0f4f8", "#c0c8d0");
      blob(ctx, -22, 10, 10, 14, "pen-wing", "#3a4558", "#1d2430", "#0a0e14", -0.5);
      blob(ctx, 22, 10, 10, 14, "pen-wing", "#3a4558", "#1d2430", "#0a0e14", 0.5);
      blob(ctx, 0, -22, 16, 15, "pen-head", "#3a4558", "#1d2430", "#0a0e14");
      blob(ctx, 0, -18, 12, 11, "pen-face", "#ffffff", "#f0f4f8", "#c0c8d0");
      glossyEye(ctx, -6, -20, 5.2, t, 2.0);
      glossyEye(ctx, 6, -20, 5.2, t, 2.3);
      blush(ctx, 0, -14, 0.5);
      blob(ctx, 0, -12, 8, 4.5, "pen-beak", "#ffb028", "#ff8a1a", "#c45010");
      blob(ctx, -10, 40, 11, 5.5, "pen-foot", "#ffb028", "#ff8a1a", "#c45010");
      blob(ctx, 10, 40, 11, 5.5, "pen-foot", "#ffb028", "#ff8a1a", "#c45010");
    },

    frog: function (ctx, t) {
      contactShadow(ctx, 0, 46, 36, 9);
      blob(ctx, -22, 38, 14, 7, "frog-foot", "#7ef05a", "#5ed44a", "#2a8a20", -0.3);
      blob(ctx, 22, 38, 14, 7, "frog-foot", "#7ef05a", "#5ed44a", "#2a8a20", 0.3);
      blob(ctx, 0, 26, 24, 17, "frog-body", "#7ef05a", "#5ed44a", "#2a8a20");
      blob(ctx, 0, 30, 15, 11, "frog-belly2", "#d8ffb0", "#b8f88a", "#5aaa30");
      blob(ctx, -11, 36, 6, 5, "frog-paw", "#7ef05a", "#5ed44a", "#2a8a20");
      blob(ctx, 11, 36, 6, 5, "frog-paw", "#7ef05a", "#5ed44a", "#2a8a20");
      onTop(ctx, drawers.frogHead, t);
    },

    frogHead: function (ctx, t) {
      blob(ctx, 0, 10, 32, 24, "frog-body", "#7ef05a", "#5ed44a", "#2a8a20");
      blob(ctx, -16, -14, 12, 12, "frog-eyeB", "#7ef05a", "#5ed44a", "#2a8a20");
      blob(ctx, 16, -14, 12, 12, "frog-eyeB", "#7ef05a", "#5ed44a", "#2a8a20");
      glossyEye(ctx, -16, -16, 8, t, 0.4, "#1a4010");
      glossyEye(ctx, 16, -16, 8, t, 0.9, "#1a4010");
      blob(ctx, 0, 14, 16, 10, "frog-belly", "#b8f88a", "#8ef06a", "#5aaa30");
      smile(ctx, 0, 12, 14);
      blobSolid(ctx, -22, 8, 4.5, 4, "#3aaa2a");
      blobSolid(ctx, 22, 8, 4.5, 4, "#3aaa2a");
      blush(ctx, 0, 8, 0.85);
    },

    panda: function (ctx, t) {
      contactShadow(ctx, 0, 46, 32, 9);
      blob(ctx, 0, 24, 22, 18, "panda-body", "#ffffff", "#f4f4f8", "#b0b0b8");
      blob(ctx, 0, 14, 22, 8, "panda-band", "#3a3a3a", "#1a1a1a", "#000000");
      blob(ctx, -12, 40, 10, 7, "panda-foot", "#3a3a3a", "#1a1a1a", "#000000");
      blob(ctx, 12, 40, 10, 7, "panda-foot", "#3a3a3a", "#1a1a1a", "#000000");
      blobSolid(ctx, -12, 41, 4, 3, "#f0a8b8");
      blobSolid(ctx, 12, 41, 4, 3, "#f0a8b8");
      blob(ctx, -14, 28, 7, 10, "panda-arm", "#3a3a3a", "#1a1a1a", "#000000", 0.3);
      blob(ctx, 14, 28, 7, 10, "panda-arm", "#3a3a3a", "#1a1a1a", "#000000", -0.3);
      onTop(ctx, drawers.pandaHead, t);
    },

    pandaHead: function (ctx, t) {
      blob(ctx, -26, -26, 14, 14, "pan-ear", "#3a3a3a", "#1a1a1a", "#000000");
      blob(ctx, 26, -26, 14, 14, "pan-ear", "#3a3a3a", "#1a1a1a", "#000000");
      blob(ctx, 0, 0, 32, 30, "pan-face", "#ffffff", "#f4f4f8", "#b0b0b8");
      blob(ctx, -13, -6, 10, 12, "pan-patch", "#3a3a3a", "#1a1a1a", "#000000", -0.3);
      blob(ctx, 13, -6, 10, 12, "pan-patch", "#3a3a3a", "#1a1a1a", "#000000", 0.3);
      glossyEye(ctx, -12, -4, 6.5, t, 1.6);
      glossyEye(ctx, 12, -4, 6.5, t, 1.95);
      blob(ctx, 0, 8, 6.5, 5.5, "pan-nose", "#3a3a3a", "#1a1a1a", "#000000");
      smile(ctx, 0, 14, 10);
      blush(ctx, 0, 10);
    },

    bunny: function (ctx, t) {
      var wag = Math.sin(t * 5) * 1.5;
      contactShadow(ctx, 0, 46, 30, 9);
      blob(ctx, -22, 32 + wag, 8, 8, "bunny-tail", "#ffffff", "#fff4f0", "#d0b8a8");
      blob(ctx, -13, 40, 12, 6, "bunny-foot", "#fff8f4", "#fff0e8", "#d0b8a8");
      blob(ctx, 13, 40, 12, 6, "bunny-foot", "#fff8f4", "#fff0e8", "#d0b8a8");
      blobSolid(ctx, -13, 41, 5, 3, "#ffb0c8");
      blobSolid(ctx, 13, 41, 5, 3, "#ffb0c8");
      blob(ctx, 0, 24, 20, 18, "bunny-body", "#fff8f4", "#fff0e8", "#d0b8a8");
      blob(ctx, 0, 28, 12, 11, "bunny-belly", "#ffffff", "#fff6f6", "#e0c8c0");
      blob(ctx, -9, 31, 6, 6, "bunny-paw", "#fff8f4", "#fff0e8", "#d0b8a8");
      blob(ctx, 9, 31, 6, 6, "bunny-paw", "#fff8f4", "#fff0e8", "#d0b8a8");
      onTop(ctx, drawers.bunnyHead, t);
    },

    bunnyHead: function (ctx, t) {
      var tilt = Math.sin(t * 3) * 0.14;
      ctx.save();
      ctx.translate(-14, -18);
      ctx.rotate(-0.12 + tilt);
      blob(ctx, 0, -22, 8, 22, "bun-ear", "#fff8f4", "#fff0e8", "#d0b8a8");
      blobSolid(ctx, 0, -20, 4, 14, "#ffb0c8");
      ctx.restore();
      ctx.save();
      ctx.translate(14, -18);
      ctx.rotate(0.12 - tilt * 0.8);
      blob(ctx, 0, -22, 8, 22, "bun-ear", "#fff8f4", "#fff0e8", "#d0b8a8");
      blobSolid(ctx, 0, -20, 4, 14, "#ffb0c8");
      ctx.restore();
      blob(ctx, 0, 2, 28, 27, "bun-face", "#fff8f4", "#fff0e8", "#d0b8a8");
      glossyEye(ctx, -10, -2, 6.5, t, 0.3);
      glossyEye(ctx, 10, -2, 6.5, t, 0.7);
      blob(ctx, 0, 8, 5.5, 4.5, "bun-nose", "#ff9ab8", "#ff7aa0", "#c04060");
      ctx.beginPath();
      ctx.moveTo(-2, 10);
      ctx.lineTo(-14, 14);
      ctx.moveTo(-2, 12);
      ctx.lineTo(-14, 18);
      ctx.moveTo(2, 10);
      ctx.lineTo(14, 14);
      ctx.moveTo(2, 12);
      ctx.lineTo(14, 18);
      ctx.strokeStyle = "#3a2010";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.stroke();
      smile(ctx, 0, 14, 8);
      blush(ctx, 0, 12, 0.9);
    },

    fish: function (ctx, t) {
      var swish = Math.sin(t * 6) * 0.22;
      contactShadow(ctx, 0, 24, 36, 8);
      ctx.save();
      ctx.translate(28, 0);
      ctx.rotate(swish);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(18, -16);
      ctx.lineTo(12, 0);
      ctx.lineTo(18, 16);
      ctx.closePath();
      ctx.fillStyle = rad(ctx, "fish-tail", 4, -4, 2, 10, 0, 20, "#ffc84a", "#ff8a2a");
      ctx.fill();
      ctx.strokeStyle = "#c45010";
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
      blob(ctx, -4, 0, 30, 20, "fish-body", "#ffb04a", "#ff8a2a", "#c45010");
      blob(ctx, -6, -18, 10, 7, "fish-fin", "#ffc84a", "#ffb03a", "#c47018", -0.2);
      blobSolid(ctx, -8, 6, 8, 5, "#ffd24a");
      blob(ctx, 4, 0, 4, 16, "fish-stripe", "#fff4d8", "#ffe8b8", "#c47018");
      glossyEye(ctx, -18, -4, 7.5, t, 2.5);
      smile(ctx, -27, 6, 4, 1.8);
      blob(ctx, -28, 4, 3.5, 3, "fish-cheek", "#ff7a9a", "#ff5a7a", "#c03050");
    },

    owl: function (ctx, t) {
      /* Slow blink: stretch the closed window via a slower offset phase. */
      var slow = t * 0.55;
      contactShadow(ctx, 0, 42, 30, 9);
      blob(ctx, -12, 40, 7, 4, "owl-foot", "#ffb028", "#ff8a1a", "#c45010");
      blob(ctx, 12, 40, 7, 4, "owl-foot", "#ffb028", "#ff8a1a", "#c45010");
      blob(ctx, 0, 6, 28, 32, "owl-body", "#d49240", "#c47a28", "#7a4010");
      blob(ctx, 0, 22, 17, 15, "owl-belly", "#fff4d8", "#f4e0b0", "#c8b080");
      blob(ctx, -26, 14, 9, 17, "owl-wing", "#c47a28", "#b06a20", "#7a4010", 0.25 + Math.sin(t * 4) * 0.08);
      blob(ctx, 26, 14, 9, 17, "owl-wing", "#c47a28", "#b06a20", "#7a4010", -0.25 - Math.sin(t * 4) * 0.08);
      blob(ctx, -16, -8, 16, 16, "owl-disk", "#fff4d8", "#f4e0b0", "#c8b080");
      blob(ctx, 16, -8, 16, 16, "owl-disk", "#fff4d8", "#f4e0b0", "#c8b080");
      glossyEye(ctx, -16, -8, 9.5, slow, 0.1, "#3a2010");
      glossyEye(ctx, 16, -8, 9.5, slow, 0.15, "#3a2010");
      polyFill(ctx, [-6, 6, 0, 16, 6, 6], rad(ctx, "owl-beak", 0, 6, 1, 0, 14, 12, "#ffb028", "#ff8a1a"), "#c45010");
      blob(ctx, -22, -30, 10, 8, "owl-tuft", "#d49240", "#c47a28", "#7a4010", -0.4);
      blob(ctx, 22, -30, 10, 8, "owl-tuft", "#d49240", "#c47a28", "#7a4010", 0.4);
      smile(ctx, 0, 20, 5, 2);
      blush(ctx, 0, 10, 0.7);
    },

    pig: function (ctx, t) {
      var curl = Math.sin(t * 4) * 0.4;
      contactShadow(ctx, 0, 46, 32, 9);
      ctx.save();
      ctx.translate(-22, 30);
      ctx.rotate(curl);
      ctx.beginPath();
      ctx.arc(-6, 0, 5, 0, Math.PI * 1.6);
      ctx.strokeStyle = "#d07088";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
      sitBody(ctx, "pig", ["#ffc8d4", "#ffb0c0", "#d07088"], ["#ffdbe3", "#ffcbd6", "#e090a4"], ["#ff9ab0", "#ff88a0", "#c05070"]);
      onTop(ctx, drawers.pigHead, t);
    },

    pigHead: function (ctx, t) {
      blob(ctx, 0, 4, 30, 28, "pig-face", "#ffc8d4", "#ffb0c0", "#d07088");
      blob(ctx, -24, -22, 10, 14, "pig-ear", "#ffc8d4", "#ffb0c0", "#d07088");
      blob(ctx, 24, -22, 10, 14, "pig-ear", "#ffc8d4", "#ffb0c0", "#d07088");
      blobSolid(ctx, -24, -22, 5, 8, "#ff88a0");
      blobSolid(ctx, 24, -22, 5, 8, "#ff88a0");
      glossyEye(ctx, -12, -4, 6.5, t, 1.0);
      glossyEye(ctx, 12, -4, 6.5, t, 1.35);
      blob(ctx, 0, 10, 14, 10, "pig-snout", "#ff9ab0", "#ff88a0", "#c05070");
      blobSolid(ctx, -5, 10, 3.2, 3.8, "#e06080");
      blobSolid(ctx, 5, 10, 3.2, 3.8, "#e06080");
      smile(ctx, 0, 18, 8, 2.2);
      blush(ctx, 0, 2, 0.85);
    },

    duck: function (ctx, t) {
      var bill = Math.sin(t * 4) * 0.12;
      var flap = Math.sin(t * 6) * 0.25;
      contactShadow(ctx, 0, 38, 30, 9);
      polyFill(ctx, [-22, 4, -38, -6, -34, 8, -40, 14, -24, 20],
        rad(ctx, "duck-tailf", -30, 6, 1, -30, 8, 16, "#ffe86a", "#ffd24a"), "#c4a018");
      blob(ctx, 0, 14, 28, 20, "duck-body", "#ffe86a", "#ffe14a", "#c4a018");
      blob(ctx, 10, -16, 16, 15, "duck-head", "#ffe86a", "#ffe14a", "#c4a018");
      ctx.save();
      ctx.translate(22, -12);
      ctx.rotate(bill);
      blob(ctx, 8, 0, 14, 7, "duck-bill", "#ffb028", "#ff8a1a", "#c45010");
      blobSolid(ctx, 10, -1, 10, 2.5, "#ffc84a");
      ctx.restore();
      glossyEye(ctx, 12, -20, 6, t, 2.8);
      blob(ctx, 4, -10, 5, 3.5, "duck-cheek", "#ffb0a0", "#ff9a90", "#ff9a90");
      blob(ctx, -14, 8, 14, 9, "duck-wing", "#ffe86a", "#ffd24a", "#c4a018", -0.4 - flap);
      blob(ctx, -8, 32, 10, 5, "duck-foot", "#ffb028", "#ff8a1a", "#c45010");
      blob(ctx, 8, 32, 10, 5, "duck-foot", "#ffb028", "#ff8a1a", "#c45010");
    },

    cat: function (ctx, t) {
      var sw = Math.sin(t * 2.5) * 5;
      contactShadow(ctx, 0, 46, 32, 9);
      tail(ctx, 18, 36, 30 + sw, 2, 26, "#ffb14a", 6);
      sitBody(ctx, "cat", ["#ffc46a", "#ffb14a", "#c47820"], ["#fff0d8", "#ffe4c0", "#d0a870"], ["#fff0d8", "#ffe4c0", "#c47820"]);
      onTop(ctx, drawers.catHead, t);
    },

    catHead: function (ctx, t) {
      blob(ctx, 0, 4, 28, 27, "cat-face", "#ffc46a", "#ffb14a", "#c47820");
      polyFill(
        ctx,
        [-24, -8, -18, -36, -6, -16],
        rad(ctx, "cat-earL", -18, -20, 2, -16, -24, 18, "#ffc46a", "#ffb14a"),
        "#c47820"
      );
      polyFill(
        ctx,
        [24, -8, 18, -36, 6, -16],
        rad(ctx, "cat-earR", 18, -20, 2, 16, -24, 18, "#ffc46a", "#ffb14a"),
        "#c47820"
      );
      blobSolid(ctx, -16, -20, 4, 8, "#ff88a0");
      blobSolid(ctx, 16, -20, 4, 8, "#ff88a0");
      glossyEye(ctx, -10, 0, 6.5, t, 0.5, "#3a2810");
      glossyEye(ctx, 10, 0, 6.5, t, 0.85, "#3a2810");
      blob(ctx, 0, 8, 4.5, 3.5, "cat-nose", "#ff9ab8", "#ff7aa0", "#c04060");
      smile(ctx, 0, 12, 8);
      ctx.beginPath();
      ctx.moveTo(-6, 10);
      ctx.lineTo(-22, 6);
      ctx.moveTo(-6, 12);
      ctx.lineTo(-22, 12);
      ctx.moveTo(-6, 14);
      ctx.lineTo(-22, 18);
      ctx.moveTo(6, 10);
      ctx.lineTo(22, 6);
      ctx.moveTo(6, 12);
      ctx.lineTo(22, 12);
      ctx.moveTo(6, 14);
      ctx.lineTo(22, 18);
      ctx.strokeStyle = "#3a2010";
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.stroke();
      blush(ctx, 0, 8);
    },

    butterfly: function (ctx, t) {
      var flap = Math.sin(t * 14) * 0.35;
      contactShadow(ctx, 0, 36, 26, 8);
      ctx.save();
      ctx.translate(-6, 0);
      ctx.scale(0.72 + flap * 0.28, 1);
      blob(ctx, -18, -10, 18, 22, "bf-wUL", "#ff8ae0", "#ff5ad5", "#a02090", -0.35);
      blob(ctx, -16, 16, 14, 16, "bf-wLL", "#9a8cff", "#7a6bff", "#4030b0", 0.25);
      blobSolid(ctx, -16, -12, 6, 6, "#ffe14a");
      ctx.restore();
      ctx.save();
      ctx.translate(6, 0);
      ctx.scale(0.72 + flap * 0.28, 1);
      blob(ctx, 18, -10, 18, 22, "bf-wUR", "#ff8ae0", "#ff5ad5", "#a02090", 0.35);
      blob(ctx, 16, 16, 14, 16, "bf-wLR", "#9a8cff", "#7a6bff", "#4030b0", -0.25);
      blobSolid(ctx, 16, -12, 6, 6, "#ffe14a");
      ctx.restore();
      blob(ctx, 0, 4, 6, 28, "bf-body", "#5a4030", "#3a2010", "#1a1008");
      blob(ctx, 0, -24, 7, 7, "bf-head", "#5a4030", "#3a2010", "#1a1008");
      glossyEye(ctx, -3, -25, 3.2, t, 3.1);
      glossyEye(ctx, 3, -25, 3.2, t, 3.3);
      smile(ctx, 0, -23, 2.6, 1.4);
      ctx.beginPath();
      ctx.moveTo(-2, -30);
      ctx.quadraticCurveTo(-10, -48, -14, -44);
      ctx.moveTo(2, -30);
      ctx.quadraticCurveTo(10, -48, 14, -44);
      ctx.strokeStyle = "#3a2010";
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      ctx.stroke();
    },

    turtle: function (ctx, t) {
      contactShadow(ctx, 0, 32, 34, 9);
      blob(ctx, 0, 4, 30, 24, "tur-shell", "#5ed44a", "#3aaa2a", "#1a6010");
      blob(ctx, 0, 4, 22, 16, "tur-plate", "#a8e86a", "#8ed44a", "#4a9020");
      blobSolid(ctx, -8, 0, 6, 5.5, "#2a8a20");
      blobSolid(ctx, 8, 4, 5, 4.5, "#2a8a20");
      blobSolid(ctx, 0, 10, 5, 4.5, "#2a8a20");
      blob(ctx, 26, 2, 12, 11, "tur-head", "#7ef05a", "#5ed44a", "#2a8a20");
      glossyEye(ctx, 30, -2, 4.5, t, 1.7, "#1a4010");
      blob(ctx, -8, 26, 8, 5, "tur-leg", "#7ef05a", "#5ed44a", "#2a8a20");
      blob(ctx, 10, 26, 8, 5, "tur-leg", "#7ef05a", "#5ed44a", "#2a8a20");
      blob(ctx, -26, 12, 8, 5, "tur-leg", "#7ef05a", "#5ed44a", "#2a8a20");
      smile(ctx, 28, 6, 4, 1.8);
      blobSolid(ctx, 33, 4, 3.5, 2.5, "rgba(255,105,135,0.45)");
    },

    bee: function (ctx, t) {
      var flap = Math.sin(t * 18) * 0.4;
      contactShadow(ctx, 0, 26, 28, 8);
      blob(ctx, 0, 4, 24, 18, "bee-body", "#ffe86a", "#ffe14a", "#c4a018");
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 18, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#1a1a1a";
      ctx.fillRect(-9, -14, 7, 36);
      ctx.fillRect(3, -14, 7, 36);
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 18, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#c4a018";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.save();
      ctx.translate(-8, -12);
      ctx.rotate(-0.5 - flap);
      blob(ctx, -6, -4, 14, 10, "bee-wing", "rgba(220,240,255,0.95)", "rgba(160,200,240,0.75)", "rgba(100,140,180,0.9)");
      ctx.restore();
      ctx.save();
      ctx.translate(8, -12);
      ctx.rotate(0.5 + flap);
      blob(ctx, 6, -4, 14, 10, "bee-wing", "rgba(220,240,255,0.95)", "rgba(160,200,240,0.75)", "rgba(100,140,180,0.9)");
      ctx.restore();
      blob(ctx, 22, 0, 8, 8, "bee-head", "#ffe86a", "#ffe14a", "#c4a018");
      glossyEye(ctx, 24, -2, 4.2, t, 0.6);
      smile(ctx, 24, 2, 3, 1.6);
      blobSolid(ctx, 28, 3, 2.5, 1.8, "rgba(255,105,135,0.5)");
      ctx.beginPath();
      ctx.moveTo(22, -7);
      ctx.quadraticCurveTo(20, -16, 16, -18);
      ctx.moveTo(26, -7);
      ctx.quadraticCurveTo(28, -16, 32, -18);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.stroke();
      circle(ctx, 16, -18, 2.2, INK);
      circle(ctx, 32, -18, 2.2, INK);
      blob(ctx, -26, 4, 8, 5, "bee-stinger", "#3a3a3a", "#1a1a1a", "#000000");
    },

    monkey: function (ctx, t) {
      var sw = Math.sin(t * 2) * 4;
      contactShadow(ctx, 0, 46, 32, 9);
      tail(ctx, 18, 34, 34, 4 + sw, 26, "#c47a3a", 5);
      ctx.beginPath();
      ctx.arc(30, 4 + sw, 6, Math.PI * 1.1, Math.PI * 2.4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.strokeStyle = "#c47a3a";
      ctx.lineWidth = 5;
      ctx.stroke();
      sitBody(ctx, "monkey", ["#d4924a", "#c47a3a", "#7a4018"], ["#f8d8b8", "#f0c8a0", "#c49870"], ["#f8d8b8", "#f0c8a0", "#7a4018"]);
      onTop(ctx, drawers.monkeyHead, t);
    },

    monkeyHead: function (ctx, t) {
      blob(ctx, -26, -8, 14, 14, "mon-ear", "#c47a3a", "#b56a32", "#7a4018");
      blob(ctx, 26, -8, 14, 14, "mon-ear", "#c47a3a", "#b56a32", "#7a4018");
      blobSolid(ctx, -26, -8, 8, 8, "#f0c8a0");
      blobSolid(ctx, 26, -8, 8, 8, "#f0c8a0");
      blob(ctx, 0, 0, 28, 27, "mon-head", "#d4924a", "#c47a3a", "#7a4018");
      blob(ctx, 0, 10, 20, 16, "mon-muzzle", "#f8d8b8", "#f0c8a0", "#c49870");
      blob(ctx, -10, -6, 8, 8, "mon-eyeA", "#f8d8b8", "#f0c8a0", "#c49870");
      blob(ctx, 10, -6, 8, 8, "mon-eyeA", "#f8d8b8", "#f0c8a0", "#c49870");
      glossyEye(ctx, -10, -6, 6.5, t, 2.2);
      glossyEye(ctx, 10, -6, 6.5, t, 2.55);
      blob(ctx, 0, 12, 7.5, 5.5, "mon-nose", "#d4924a", "#c47a3a", "#7a4018");
      smile(ctx, 0, 16, 10);
      blush(ctx, 0, 8, 0.8);
    }
  };

  var NAMES = [
    "lion",
    "elephant",
    "giraffe",
    "penguin",
    "frog",
    "panda",
    "bunny",
    "fish",
    "owl",
    "pig",
    "duck",
    "cat",
    "butterfly",
    "turtle",
    "bee",
    "monkey"
  ];

  /* mood: "" (default) or "happy" — laughing eyes and open mouth. */
  function draw(ctx, name, x, y, scale, t, moodArg) {
    var fn = drawers[name] || drawers.panda;
    mood = moodArg || "";
    if (t == null) t = 0;
    if (scale == null) scale = 1;
    ctx.save();
    ctx.translate(x, y);
    var bounce = Math.sin(t * 10) * 6;
    var wiggle = Math.sin(t * 7) * 0.12;
    ctx.translate(0, bounce);
    ctx.rotate(wiggle);
    ctx.scale(scale, scale);
    fn(ctx, t);
    ctx.restore();
  }

  /* ABC Zoo / Letter Pop: each letter pairs only with animals whose name
     starts with it, in that language (C is cat in English, conejito — bunny —
     in Spanish). Keys are the letters the game shows; values are animal ids. */
  var LETTERS = {
    en: {
      B: ["bunny", "bee", "butterfly"], C: ["cat"], D: ["duck"], E: ["elephant"],
      F: ["frog", "fish"], G: ["giraffe"], L: ["lion"], M: ["monkey"], O: ["owl"],
      P: ["panda", "penguin", "pig"], T: ["turtle"]
    },
    es: {
      A: ["bee"], B: ["owl"], C: ["bunny", "pig"], E: ["elephant"], G: ["cat"],
      J: ["giraffe"], L: ["lion"], M: ["monkey", "butterfly"], R: ["frog"],
      P: ["penguin", "panda", "duck", "fish"], T: ["turtle"]
    }
  };

  global.GGAnimals = {
    names: NAMES,
    draw: draw,
    LETTERS: LETTERS
  };
  global.BubbleAnimals = global.GGAnimals;
})(window);
