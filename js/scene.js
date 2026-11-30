/* Gabrelia's Games — shared outdoor scene: sky, hills, decor, juice particles.
   Canvas 2D only, ES5, gradients cached on resize, no shadowBlur. */

(function (global) {
  "use strict";

  var TWO_PI = Math.PI * 2;
  var MAX_PARTICLES = 180;
  var CONFETTI_COLORS = [
    "#ff4d9a", "#ff8a1a", "#ffe14a", "#7a5cff", "#3dbfff",
    "#ff5ad5", "#6ed85a", "#fff", "#ff6b6b", "#4ecdc4"
  ];
  var SPARKLE_COLORS = ["#fff6a0", "#ffe14a", "#ff8ad8", "#fff", "#7a6bff", "#a8f0ff"];
  /* Storybook toybox palette: sunlit sky, warm cream clouds, lush meadow hills. */
  var PAL = {
    sky: [[0, "#52b4f7"], [0.42, "#8bd3ff"], [0.76, "#ffe8c8"], [0.93, "#fff4d6"], [1, "#e8f4b8"]],
    sun: "#ffe96b", sunRim: "#f5a623",
    hill0: [[0, "#b4df8c"], [1, "#8cc868"]], haze: "rgba(255,244,218,0.28)",
    hill1: [[0, "#88d45c"], [1, "#5cb444"]],
    hill2: [[0, "#6cc84c"], [0.55, "#4aa83c"], [1, "#338832"]],
    crest: "rgba(255,250,190,0.42)",
    grass: "#2b7d34", leaf: "#4ea842",
    treeTrunk: "#8c5b3c", treeDark: "#45993b", treeMid: "#62bd49", treeLight: "#98df68",
    flowers: ["#ff6b8b", "#ff9f43", "#ffd93d", "#a67cff", "#5bc0ff", "#fff9f0"],
    cloud: "rgba(255,253,248,0.97)", cloudShade: "rgba(220,190,175,0.32)"
  };

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function pick(arr) {
    return arr[(Math.random() * arr.length) | 0];
  }

  /* Fisher-Yates, in place. */
  function shuffle(arr) {
    var i, j, t;
    for (i = arr.length - 1; i > 0; i--) {
      j = (Math.random() * (i + 1)) | 0;
      t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  function createScene(opts) {
    opts = opts || {};
    var groundFrac = typeof opts.ground === "number" ? opts.ground : 0.78;

    var W = 800;
    var H = 600;
    var time = 0;
    var groundYpx = H * groundFrac;

    var skyGrad = null;
    var sunGlow = null;
    var hillGrads = [null, null, null];
    var sunX = 0;
    var sunY = 0;
    var sunR = 40;

    var clouds = [];
    var trees = [];
    var motes = [];
    var flowers = [];
    var grass = [];
    var butterflies = [];
    var particles = [];
    var particleCount = 0;
    var cel = null;

    /* Pre-sized particle pool — slots reused, never grown past MAX. */
    var i;
    for (i = 0; i < MAX_PARTICLES; i++) {
      particles.push({
        alive: false,
        kind: 0, /* 0 confetti, 1 sparkle */
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 4,
        rot: 0,
        spin: 0,
        life: 0,
        maxLife: 1,
        color: "#fff",
        w: 6,
        h: 10
      });
    }

    function allocParticle() {
      var j, p;
      for (j = 0; j < MAX_PARTICLES; j++) {
        p = particles[j];
        if (!p.alive) {
          p.alive = true;
          particleCount++;
          return p;
        }
      }
      /* Cap hit: steal oldest-ish by overwriting first live slot. */
      p = particles[0];
      if (!p.alive) particleCount++;
      p.alive = true;
      return p;
    }

    function layout() {
      clouds.length = 0;
      trees.length = 0;
      motes.length = 0;
      flowers.length = 0;
      grass.length = 0;
      butterflies.length = 0;

      var n, k, c, f, g, b, tr, m, baseY;
      baseY = groundYpx;

      /* Distant cozy storybook trees perched along the mid-hill ridge. */
      var treeSlots = W > H ? [0.07, 0.16, 0.78, 0.90] : [0.09, 0.88];
      for (k = 0; k < treeSlots.length; k++) {
        tr = {
          x: W * treeSlots[k] + rand(-18, 18),
          y: H * 0.67 + rand(-H * 0.015, H * 0.015),
          s: rand(0.75, 1.15) * Math.min(1.15, Math.max(0.7, Math.min(W, H) / 680)),
          phase: rand(0, TWO_PI)
        };
        trees.push(tr);
      }

      /* Gentle drifting golden sun-motes. */
      n = W > H ? 12 : 8;
      for (k = 0; k < n; k++) {
        m = {
          x: rand(0, W),
          y: rand(H * 0.12, groundYpx - H * 0.04),
          r: rand(1.8, 3.6),
          driftX: rand(4, 12),
          driftY: rand(-5, -1.5),
          phase: rand(0, TWO_PI)
        };
        motes.push(m);
      }

      n = W > H ? 7 : 5;
      for (k = 0; k < n; k++) {
        c = {
          x: (k + 0.25) * (W / n) + rand(-40, 40),
          y: rand(H * 0.05, H * 0.26),
          s: rand(0.55, 1.45),
          drift: 0,
          phase: rand(0, TWO_PI)
        };
        /* Smaller clouds drift faster (parallax). */
        c.drift = rand(8, 18) / Math.max(0.55, c.s);
        clouds.push(c);
      }

      n = W > H ? 14 : 10;
      for (k = 0; k < n; k++) {
        f = {
          x: (k + 0.35) * (W / n) + rand(-18, 18),
          y: baseY + rand(H * 0.04, H * 0.16),
          color: pick(PAL.flowers),
          s: rand(0.75, 1.35),
          phase: rand(0, TWO_PI),
          petals: 5 + ((Math.random() * 2) | 0),
          kind: k % 3 === 0 ? 1 : 0 /* 0 daisy, 1 tulip */
        };
        if (f.y > H - 8) f.y = H - 8;
        flowers.push(f);
      }

      n = W > H ? 22 : 16;
      for (k = 0; k < n; k++) {
        g = {
          x: (k + 0.2) * (W / n) + rand(-14, 14),
          y: baseY + rand(-6, H * 0.08),
          s: rand(0.7, 1.25),
          phase: rand(0, TWO_PI),
          blades: 3 + ((Math.random() * 3) | 0)
        };
        grass.push(g);
      }

      n = 3;
      for (k = 0; k < n; k++) {
        b = {
          x: rand(W * 0.1, W * 0.9),
          y: rand(H * 0.28, groundYpx - H * 0.08),
          s: rand(0.7, 1.1),
          speed: rand(18, 36),
          amp: rand(10, 22),
          phase: rand(0, TWO_PI),
          wing: rand(0, TWO_PI),
          dir: Math.random() < 0.5 ? -1 : 1,
          color: pick(["#ff8ad8", "#ffb347", "#a78bfa", "#60a5fa"])
        };
        butterflies.push(b);
      }
    }

    function cacheGradients() {
      skyGrad = null;
      sunGlow = null;
      hillGrads[0] = null;
      hillGrads[1] = null;
      hillGrads[2] = null;

      /* Multi-stop sky — cooler zenith, warm near horizon. */
      skyGrad = {
        /* rebuilt with real canvas gradient when draw has a ctx; store stops */
        stops: PAL.sky
      };

      sunX = W * 0.84;
      sunY = H * 0.13;
      sunR = Math.min(W, H) * 0.085;

      sunGlow = {
        x: sunX,
        y: sunY,
        r: sunR,
        stops: [
          [0, "rgba(255,246,160,0.95)"],
          [0.35, "rgba(255,225,74,0.55)"],
          [0.7, "rgba(255,200,80,0.18)"],
          [1, "rgba(255,225,74,0)"]
        ]
      };

      /* Hill vertical fills: far → mid → front */
      hillGrads[0] = { stops: PAL.hill0, haze: PAL.haze };
      hillGrads[1] = { stops: PAL.hill1 };
      hillGrads[2] = { stops: PAL.hill2 };
    }

    /* Canvas gradients must bind to a ctx — build on first draw after resize. */
    var boundSky = null;
    var boundSun = null;
    var boundHills = [null, null, null];
    var boundW = 0;
    var boundH = 0;
    var boundCtx = null;

    function ensureBound(ctx) {
      if (boundCtx === ctx && boundW === W && boundH === H && boundSky) return;

      boundCtx = ctx;
      boundW = W;
      boundH = H;

      var g, s, j;

      g = ctx.createLinearGradient(0, 0, 0, H);
      for (j = 0; j < skyGrad.stops.length; j++) {
        s = skyGrad.stops[j];
        g.addColorStop(s[0], s[1]);
      }
      boundSky = g;

      g = ctx.createRadialGradient(sunX, sunY, sunR * 0.15, sunX, sunY, sunR * 2.4);
      for (j = 0; j < sunGlow.stops.length; j++) {
        s = sunGlow.stops[j];
        g.addColorStop(s[0], s[1]);
      }
      boundSun = g;

      /* Far hill */
      g = ctx.createLinearGradient(0, H * 0.52, 0, H);
      for (j = 0; j < hillGrads[0].stops.length; j++) {
        s = hillGrads[0].stops[j];
        g.addColorStop(s[0], s[1]);
      }
      boundHills[0] = g;

      g = ctx.createLinearGradient(0, H * 0.62, 0, H);
      for (j = 0; j < hillGrads[1].stops.length; j++) {
        s = hillGrads[1].stops[j];
        g.addColorStop(s[0], s[1]);
      }
      boundHills[1] = g;

      g = ctx.createLinearGradient(0, groundYpx - H * 0.06, 0, H);
      for (j = 0; j < hillGrads[2].stops.length; j++) {
        s = hillGrads[2].stops[j];
        g.addColorStop(s[0], s[1]);
      }
      boundHills[2] = g;
    }

    function resize(w, h) {
      W = w;
      H = h;
      groundYpx = H * groundFrac;
      boundSky = null;
      boundSun = null;
      boundHills[0] = null;
      boundHills[1] = null;
      boundHills[2] = null;
      boundW = 0;
      boundH = 0;
      boundCtx = null;
      cacheGradients();
      layout();
    }

    function update(dt) {
      if (!(dt > 0) || dt > 0.1) dt = 0.016;
      time += dt;

      var j, c, b, p, m;

      for (j = 0; j < clouds.length; j++) {
        c = clouds[j];
        c.x += c.drift * dt;
        if (c.x > W + 80 * c.s) c.x = -90 * c.s;
      }

      for (j = 0; j < motes.length; j++) {
        m = motes[j];
        m.x += m.driftX * dt;
        m.y += m.driftY * dt;
        if (m.x > W + 16) m.x = -16;
        if (m.y < H * 0.08) m.y = groundYpx - H * 0.04;
      }

      for (j = 0; j < butterflies.length; j++) {
        b = butterflies[j];
        b.x += b.speed * b.dir * dt;
        b.wing += dt * 14;
        b.phase += dt * 1.6;
        if (b.x > W + 40) {
          b.x = -40;
          b.y = rand(H * 0.28, groundYpx - H * 0.08);
        } else if (b.x < -40) {
          b.x = W + 40;
          b.y = rand(H * 0.28, groundYpx - H * 0.08);
        }
      }

      for (j = 0; j < MAX_PARTICLES; j++) {
        p = particles[j];
        if (!p.alive) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.alive = false;
          particleCount--;
          continue;
        }
        if (p.kind === 0) {
          p.vy += 420 * dt;
          p.vx *= 1 - 1.4 * dt;
          p.vy *= 1 - 0.15 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.spin * dt;
        } else {
          p.vx *= 1 - 2.2 * dt;
          p.vy *= 1 - 2.2 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      }

      if (cel) {
        updateCelebration(dt);
      }
    }

    function celebrate(opts) {
      opts = opts || {};
      var dur = typeof opts.duration === "number" ? opts.duration : 2.6;
      var animalsLib = global.GGAnimals;
      var hero = null;
      var sides = [];
      var targetScale = (Math.min(W, H) * 0.52) / 40;

      if (opts.animal && animalsLib) {
        hero = {
          name: opts.animal,
          x: typeof opts.x === "number" ? opts.x : W * 0.5,
          y: typeof opts.y === "number" ? opts.y : H * 0.58,
          targetX: W * 0.5,
          targetY: H * 0.46,
          scale: typeof opts.scale === "number" ? opts.scale : targetScale * 0.45,
          targetScale: targetScale,
          bounceT: 0
        };
      }

      if (opts.sideAnimals !== false && animalsLib && animalsLib.names) {
        var extraPool = [];
        var ei;
        for (ei = 0; ei < animalsLib.names.length; ei++) {
          if (animalsLib.names[ei] !== opts.animal) extraPool.push(animalsLib.names[ei]);
        }
        shuffle(extraPool);
        sides.push({
          name: extraPool[0] || "panda",
          x: -80,
          targetX: W * 0.14,
          y: H * 0.76,
          scale: (Math.min(W, H) * 0.22) / 40,
          dir: 1,
          bouncePhase: 0
        });
        sides.push({
          name: extraPool[1] || "bunny",
          x: W + 80,
          targetX: W * 0.86,
          y: H * 0.76,
          scale: (Math.min(W, H) * 0.22) / 40,
          dir: -1,
          bouncePhase: 1.5
        });
        if (W > 600) {
          sides.push({
            name: extraPool[2] || "monkey",
            x: -100,
            targetX: W * 0.26,
            y: H * 0.84,
            scale: (Math.min(W, H) * 0.18) / 40,
            dir: 1,
            bouncePhase: 0.8
          });
          sides.push({
            name: extraPool[3] || "frog",
            x: W + 100,
            targetX: W * 0.74,
            y: H * 0.84,
            scale: (Math.min(W, H) * 0.18) / 40,
            dir: -1,
            bouncePhase: 2.2
          });
        }
      }

      var starTarget = opts.starTarget || null;
      var morphDur = starTarget ? 0.42 : 0;
      var flyDur = starTarget ? 0.68 : 0;
      var morphStart = starTarget ? Math.max(0.8, dur - morphDur - flyDur) : dur + 1;

      cel = {
        t: 0,
        duration: dur,
        auraAngle: 0,
        cannonT: 0,
        hero: hero,
        sides: sides,
        starTarget: starTarget,
        morphStart: morphStart,
        morphDur: morphDur,
        flyDur: flyDur,
        morphBurst: false,
        starLanded: false,
        trailT: 0,
        shockwaves: [{
          x: W * 0.5,
          y: H * 0.46,
          r: 12,
          maxR: Math.max(W, H) * 0.8,
          life: 0,
          maxLife: 1.1,
          color: "rgba(255, 235, 90, 0.85)"
        }],
        stars: []
      };
      fireCelebrationCannon();
    }

    function stopCelebration() {
      cel = null;
    }

    function fireCelebrationCannon() {
      if (!cel) return;
      var origins = [
        { x: W * 0.2, y: H * 0.82 },
        { x: W * 0.5, y: H * 0.52 },
        { x: W * 0.8, y: H * 0.82 },
        { x: W * 0.35, y: H * 0.3 },
        { x: W * 0.65, y: H * 0.3 }
      ];
      var pt = pick(origins);
      confetti(pt.x + rand(-30, 30), pt.y + rand(-20, 20));
      sparkle(pt.x + rand(-40, 40), pt.y + rand(-30, 30));

      var k;
      for (k = 0; k < 6; k++) {
        cel.stars.push({
          x: W * 0.5 + rand(-W * 0.4, W * 0.4),
          y: H * 0.5 + rand(-H * 0.35, H * 0.35),
          vx: rand(-60, 60),
          vy: rand(-120, -30),
          r: rand(8, 22),
          rot: rand(0, TWO_PI),
          vrot: rand(-5, 5),
          color: pick(["#fff", "#ffe040", "#ff69b4", "#5ce6ff", "#ffb347", "#76ff5a"]),
          life: 0,
          maxLife: rand(0.6, 1.2)
        });
      }
    }

    function updateCelebration(dt) {
      var i, sw, sp, sa;
      cel.t += dt;
      cel.auraAngle += dt * 1.4;
      cel.cannonT += dt;

      var cannonStop = cel.starTarget ? cel.morphStart - 0.15 : cel.duration - 0.5;
      if (cel.cannonT >= 0.42 && cel.t < cannonStop) {
        cel.cannonT = 0;
        fireCelebrationCannon();
        if (cel.shockwaves.length < 3) {
          cel.shockwaves.push({
            x: W * 0.5,
            y: H * 0.46,
            r: 12,
            maxR: Math.max(W, H) * 0.8,
            life: 0,
            maxLife: 1.0,
            color: pick(["rgba(255, 235, 90, 0.8)", "rgba(255, 130, 200, 0.75)", "rgba(110, 225, 255, 0.75)"])
          });
        }
      }

      if (cel.starTarget && !cel.morphBurst && cel.t >= cel.morphStart) {
        cel.morphBurst = true;
        sparkle(W * 0.5, H * 0.46);
        confetti(W * 0.5, H * 0.46);
        if (global.GGAudio && global.GGAudio.whoosh) global.GGAudio.whoosh();
      }

      /* Golden sparkle trail while the big star flies to the progress bar */
      if (cel.starTarget && cel.t >= cel.morphStart + cel.morphDur) {
        cel.trailT += dt;
        if (cel.trailT >= 0.04) {
          cel.trailT = 0;
          var pos = flyingStarPos();
          cel.stars.push({
            x: pos.x + rand(-10, 10),
            y: pos.y + rand(-10, 10),
            vx: rand(-25, 25),
            vy: rand(-20, 35),
            r: rand(6, 13),
            rot: rand(0, TWO_PI),
            vrot: rand(-6, 6),
            color: pick(["#fffef0", "#ffd93d", "#ffe97a"]),
            life: 0,
            maxLife: 0.42
          });
        }
      }

      if (cel.hero) {
        var h = cel.hero;
        var k = Math.min(1, dt * 7);
        h.x += (h.targetX - h.x) * k;
        h.y += (h.targetY - h.y) * k;
        h.scale += (h.targetScale - h.scale) * k;
        h.bounceT += dt * 4.5;
      }

      for (i = 0; i < cel.sides.length; i++) {
        sa = cel.sides[i];
        sa.x += (sa.targetX - sa.x) * Math.min(1, dt * 6);
      }

      for (i = cel.shockwaves.length - 1; i >= 0; i--) {
        sw = cel.shockwaves[i];
        sw.life += dt;
        sw.r = sw.maxR * Math.min(1, sw.life / sw.maxLife);
        if (sw.life >= sw.maxLife) cel.shockwaves.splice(i, 1);
      }

      for (i = cel.stars.length - 1; i >= 0; i--) {
        sp = cel.stars[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.rot += sp.vrot * dt;
        if (sp.life >= sp.maxLife) cel.stars.splice(i, 1);
      }

      if (cel.t >= cel.duration) {
        if (cel.starTarget && !cel.starLanded) {
          cel.starLanded = true;
          sparkle(cel.starTarget.x, cel.starTarget.y);
          if (global.GGAudio && global.GGAudio.sparkle) global.GGAudio.sparkle();
          if (cel.starTarget.onLand) cel.starTarget.onLand();
        }
        cel = null;
      }
    }

    function flyingStarPos() {
      var st = cel.starTarget;
      var flyStart = cel.morphStart + cel.morphDur;
      var sx = W * 0.5, sy = H * 0.46;
      var startR = Math.min(W, H) * 0.16;
      var endR = st.r || 15;
      if (cel.t < flyStart) {
        var u = Math.max(0, Math.min(1, (cel.t - cel.morphStart) / cel.morphDur));
        /* Overshoot pop: 0 -> 1.18 -> 1.0 */
        var pop = u < 0.7 ? (u / 0.7) * 1.18 : 1.18 - ((u - 0.7) / 0.3) * 0.18;
        return { x: sx, y: sy, r: startR * pop, rot: (1 - u) * -Math.PI * 1.2 };
      }
      var v = Math.max(0, Math.min(1, (cel.t - flyStart) / cel.flyDur));
      /* Smooth cubic ease-in-out */
      var e = v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
      var arcX = Math.sin(v * Math.PI) * (sx < st.x ? -45 : 45);
      var arcY = -Math.sin(v * Math.PI) * 32;
      return {
        x: sx + (st.x - sx) * e + arcX,
        y: sy + (st.y - sy) * e + arcY,
        r: startR + (endR - startR) * e,
        rot: v * Math.PI * 2.5
      };
    }

    function drawGoldStar(ctx, x, y, r, rot) {
      if (r <= 1) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      /* Warm halo */
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.35, 0, TWO_PI);
      ctx.fillStyle = "rgba(255, 232, 110, 0.32)";
      ctx.fill();
      /* 5-point star */
      ctx.beginPath();
      for (var k = 0; k < 10; k++) {
        var a = -Math.PI * 0.5 + (k * Math.PI) / 5;
        var rr = k % 2 ? r * 0.45 : r;
        if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = "#ffd93d";
      ctx.fill();
      ctx.strokeStyle = "#e08a00";
      ctx.lineWidth = Math.max(2.5, r * 0.12);
      ctx.lineJoin = "round";
      ctx.stroke();
      /* Inner gleam */
      ctx.beginPath();
      for (k = 0; k < 10; k++) {
        a = -Math.PI * 0.5 + (k * Math.PI) / 5;
        rr = (k % 2 ? r * 0.45 : r) * 0.45;
        if (k === 0) ctx.moveTo(-r * 0.1 + Math.cos(a) * rr, -r * 0.12 + Math.sin(a) * rr);
        else ctx.lineTo(-r * 0.1 + Math.cos(a) * rr, -r * 0.12 + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 255, 235, 0.75)";
      ctx.fill();
      ctx.restore();
    }

    function drawCelebration(ctx) {
      if (!cel) return;
      var hasStar = !!cel.starTarget;
      var fade = (!hasStar && cel.t > cel.duration - 0.3) ? Math.max(0, (cel.duration - cel.t) / 0.3) : 1;
      if (fade <= 0.01) return;

      /* During morph/fly, fade out the sunburst & side animals so eyes track the star */
      var partyAlpha = fade;
      if (hasStar && cel.t >= cel.morphStart) {
        partyAlpha = Math.max(0, 1 - (cel.t - cel.morphStart) / cel.morphDur) * fade;
      }

      var i, k, sw, sa, sp;
      ctx.save();
      ctx.globalAlpha = partyAlpha;

      /* Warm celebratory radial pulse */
      if (partyAlpha > 0.01) {
        var pulse = Math.sin(cel.t * 8) * 0.5 + 0.5;
        var flashGrad = ctx.createRadialGradient(W * 0.5, H * 0.46, 20, W * 0.5, H * 0.46, Math.max(W, H) * 0.7);
        flashGrad.addColorStop(0, "rgba(255, 240, 150, " + (0.34 * pulse) + ")");
        flashGrad.addColorStop(0.5, "rgba(255, 180, 220, " + (0.18 * pulse) + ")");
        flashGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, W, H);
      }

      /* Expanding shockwaves */
      for (i = 0; i < cel.shockwaves.length; i++) {
        sw = cel.shockwaves[i];
        var swAlpha = Math.max(0, 1 - sw.life / sw.maxLife) * 0.8 * partyAlpha;
        if (swAlpha <= 0.01) continue;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = Math.max(1, 14 * (1 - sw.life / sw.maxLife));
        ctx.globalAlpha = swAlpha;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, TWO_PI);
        ctx.stroke();
        ctx.restore();
      }

      /* Rotating 14-ray golden/pink sunburst aura */
      if (partyAlpha > 0.01) {
        ctx.save();
        ctx.translate(W * 0.5, H * 0.46);
        ctx.rotate(cel.auraAngle);
        var rayCount = 14;
        var rayLen = Math.max(W, H) * 0.55;
        var rayW = rayLen * 0.12;
        for (k = 0; k < rayCount; k++) {
          ctx.save();
          ctx.rotate((k / rayCount) * TWO_PI);
          ctx.beginPath();
          ctx.moveTo(-rayW * 0.4, 0);
          ctx.lineTo(0, rayLen);
          ctx.lineTo(rayW * 0.4, 0);
          ctx.closePath();
          ctx.fillStyle = k % 2 === 0 ? "rgba(255, 225, 60, 0.28)" : "rgba(255, 120, 200, 0.22)";
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      /* Side cheer-squad animals */
      if (global.GGAnimals && partyAlpha > 0.01) {
        for (i = 0; i < cel.sides.length; i++) {
          sa = cel.sides[i];
          var bounceHop = -Math.abs(Math.sin(cel.t * 8 + sa.bouncePhase)) * (H * 0.08);
          ctx.save();
          ctx.translate(sa.x, sa.y + bounceHop);
          ctx.scale(sa.dir, 1);
          global.GGAnimals.draw(ctx, sa.name, 0, 0, sa.scale, cel.t * 4, "happy");
          ctx.restore();
        }

        /* Superstar center hero animal (spins & shrinks away during morph) */
        if (cel.hero) {
          var ca = cel.hero;
          var heroBounce = -Math.abs(Math.sin(ca.bounceT * 2)) * (H * 0.06);
          var heroSquash = 1 + Math.sin(ca.bounceT * 4) * 0.08;
          var heroStretch = 1 - Math.sin(ca.bounceT * 4) * 0.06;
          var morphSpin = 0;
          var morphShrink = 1;
          if (hasStar && cel.t >= cel.morphStart) {
            var mu = Math.min(1, (cel.t - cel.morphStart) / (cel.morphDur * 0.75));
            morphShrink = Math.max(0, 1 - mu);
            morphSpin = mu * Math.PI * 1.4;
          }
          if (morphShrink > 0.02) {
            ctx.save();
            ctx.translate(ca.x, ca.y + heroBounce * morphShrink);
            ctx.scale(heroSquash * morphShrink, heroStretch * morphShrink);
            ctx.rotate(Math.sin(ca.bounceT * 2) * 0.08 + morphSpin);
            global.GGAnimals.draw(ctx, ca.name, 0, 0, ca.scale, cel.t * 3.5, "happy");
            ctx.restore();
          }
        }
      }

      /* Shimmering 4-point star sparkles (keep full alpha during star flight!) */
      ctx.globalAlpha = fade;
      for (i = 0; i < cel.stars.length; i++) {
        sp = cel.stars[i];
        var spAlpha = Math.max(0, 1 - sp.life / sp.maxLife) * fade;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot);
        ctx.globalAlpha = spAlpha;
        ctx.fillStyle = sp.color;
        var sr = sp.r;
        ctx.beginPath();
        ctx.moveTo(0, -sr);
        ctx.quadraticCurveTo(0, 0, sr, 0);
        ctx.quadraticCurveTo(0, 0, 0, sr);
        ctx.quadraticCurveTo(0, 0, -sr, 0);
        ctx.quadraticCurveTo(0, 0, 0, -sr);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      /* Big golden star that emerges from the animal and flies to the star display! */
      if (hasStar && cel.t >= cel.morphStart) {
        var fp = flyingStarPos();
        drawGoldStar(ctx, fp.x, fp.y, fp.r, fp.rot);
      }

      ctx.restore();
    }

    function drawCloud(ctx, c) {
      var s = c.s;
      var x = c.x;
      var y = c.y + Math.sin(time * 0.4 + c.phase) * 3;
      var bob = y;

      /* Soft underside (blue-grey). */
      ctx.fillStyle = PAL.cloudShade;
      ctx.beginPath();
      ctx.ellipse(x + 8 * s, bob + 10 * s, 30 * s, 14 * s, 0, 0, TWO_PI);
      ctx.ellipse(x + 36 * s, bob + 12 * s, 26 * s, 12 * s, 0, 0, TWO_PI);
      ctx.fill();

      /* Main lobes — brighter top. */
      ctx.fillStyle = PAL.cloud;
      ctx.beginPath();
      ctx.arc(x, bob, 22 * s, 0, TWO_PI);
      ctx.arc(x + 26 * s, bob - 10 * s, 30 * s, 0, TWO_PI);
      ctx.arc(x + 54 * s, bob + 2 * s, 22 * s, 0, TWO_PI);
      ctx.arc(x + 24 * s, bob + 10 * s, 20 * s, 0, TWO_PI);
      ctx.arc(x + 44 * s, bob - 4 * s, 18 * s, 0, TWO_PI);
      ctx.fill();

      /* Highlight cap. */
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.ellipse(x + 22 * s, bob - 14 * s, 18 * s, 10 * s, -0.2, 0, TWO_PI);
      ctx.fill();
    }

    function drawHillPath(ctx, y0, crestA, crestB, crestC) {
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, y0);
      ctx.quadraticCurveTo(W * 0.18, y0 + crestA, W * 0.36, y0);
      ctx.quadraticCurveTo(W * 0.52, y0 + crestB, W * 0.68, y0 + crestC * 0.3);
      ctx.quadraticCurveTo(W * 0.84, y0 + crestC, W, y0 + crestA * 0.4);
      ctx.lineTo(W, H);
      ctx.closePath();
    }

    function drawGrassTuft(ctx, g) {
      var sway = Math.sin(time * 2.1 + g.phase) * 0.18;
      var j, ang, h, tipX;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(sway);
      ctx.scale(g.s, g.s);
      ctx.strokeStyle = PAL.grass;
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      for (j = 0; j < g.blades; j++) {
        ang = (j - (g.blades - 1) * 0.5) * 0.28 + sway * 0.4;
        h = 10 + j * 2;
        tipX = Math.sin(ang) * h;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(tipX * 0.4, -h * 0.5, tipX, -h);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawTree(ctx, tr) {
      var sway = Math.sin(time * 0.9 + tr.phase) * 0.035;
      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.scale(tr.s, tr.s);

      /* Trunk */
      ctx.fillStyle = PAL.treeTrunk;
      ctx.beginPath();
      ctx.moveTo(-6, 18);
      ctx.lineTo(-4, -14);
      ctx.lineTo(4, -14);
      ctx.lineTo(7, 18);
      ctx.closePath();
      ctx.fill();

      /* Canopy puffs with gentle breeze sway */
      ctx.save();
      ctx.rotate(sway);
      ctx.fillStyle = PAL.treeDark;
      ctx.beginPath();
      ctx.arc(-16, -18, 17, 0, TWO_PI);
      ctx.arc(16, -16, 16, 0, TWO_PI);
      ctx.arc(0, -30, 21, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = PAL.treeMid;
      ctx.beginPath();
      ctx.arc(-14, -21, 15, 0, TWO_PI);
      ctx.arc(13, -20, 14, 0, TWO_PI);
      ctx.arc(-1, -33, 19, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = PAL.treeLight;
      ctx.beginPath();
      ctx.arc(-9, -37, 11, 0, TWO_PI);
      ctx.arc(5, -34, 8, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    function drawMote(ctx, m) {
      var pulse = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.8 + m.phase));
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "#fff8c8";
      ctx.beginPath();
      ctx.arc(m.x, m.y + Math.sin(time * 1.1 + m.phase) * 5, m.r, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }

    function drawFlower(ctx, f) {
      var sway = Math.sin(time * 1.7 + f.phase) * 0.12;
      var j, a, px, py, pr;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(sway);
      ctx.scale(f.s, f.s);

      /* Stem */
      ctx.strokeStyle = PAL.grass;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.quadraticCurveTo(sway * 20, 12, 0, 22);
      ctx.stroke();

      /* Leaf */
      ctx.fillStyle = PAL.leaf;
      ctx.beginPath();
      ctx.ellipse(6, 14, 7, 3.5, 0.5, 0, TWO_PI);
      ctx.fill();

      if (f.kind === 1) {
        /* Storybook tulip cup + second leaf */
        ctx.beginPath();
        ctx.ellipse(-6, 15, 6.5, 3, -0.55, 0, TWO_PI);
        ctx.fill();

        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.moveTo(-9, -4);
        ctx.quadraticCurveTo(-10, 6, 0, 6);
        ctx.quadraticCurveTo(10, 6, 9, -4);
        ctx.lineTo(5, -12);
        ctx.lineTo(0, -6);
        ctx.lineTo(-5, -12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(60,30,15,0.18)";
        ctx.lineWidth = 1.5;
        ctx.lineJoin = "round";
        ctx.stroke();

        ctx.fillStyle = "rgba(255,255,245,0.35)";
        ctx.beginPath();
        ctx.ellipse(-4, -3, 2.5, 4.5, -0.2, 0, TWO_PI);
        ctx.fill();

        ctx.restore();
        return;
      }

      /* Petals with slight radial gradient feel via darker rim + fill */
      pr = 7.5;
      for (j = 0; j < f.petals; j++) {
        a = (j / f.petals) * TWO_PI - Math.PI * 0.5;
        px = Math.cos(a) * 8;
        py = Math.sin(a) * 8 - 6;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TWO_PI);
        ctx.fillStyle = f.color;
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.12)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      /* Centre + gloss */
      ctx.beginPath();
      ctx.arc(0, -6, 5.5, 0, TWO_PI);
      ctx.fillStyle = "#ffe14a";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -6, 5.5, 0, TWO_PI);
      ctx.strokeStyle = "#e0a820";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-1.5, -7.5, 2, 0, TWO_PI);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fill();

      ctx.restore();
    }

    function drawButterfly(ctx, b) {
      var y = b.y + Math.sin(b.phase) * b.amp;
      var flap = 0.55 + Math.sin(b.wing) * 0.45;
      var bodyR = 3.2 * b.s;

      ctx.save();
      ctx.translate(b.x, y);
      if (b.dir < 0) ctx.scale(-1, 1);
      ctx.scale(b.s, b.s);

      /* Wings */
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(-7, -2, 9 * flap, 7, -0.4, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-6, 5, 7 * flap, 5.5, 0.35, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(7, -2, 9 * flap, 7, 0.4, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(6, 5, 7 * flap, 5.5, -0.35, 0, TWO_PI);
      ctx.fill();

      /* Wing highlights */
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.ellipse(-8, -4, 3.5 * flap, 2.5, -0.4, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(8, -4, 3.5 * flap, 2.5, 0.4, 0, TWO_PI);
      ctx.fill();

      /* Body */
      ctx.fillStyle = "#3a2a18";
      ctx.beginPath();
      ctx.ellipse(0, 1, bodyR * 0.55, bodyR * 2.1, 0, 0, TWO_PI);
      ctx.fill();

      /* Antennae */
      ctx.strokeStyle = "#3a2a18";
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -bodyR * 1.6);
      ctx.quadraticCurveTo(-3, -bodyR * 3.2, -5, -bodyR * 3.6);
      ctx.moveTo(0, -bodyR * 1.6);
      ctx.quadraticCurveTo(3, -bodyR * 3.2, 5, -bodyR * 3.6);
      ctx.stroke();

      ctx.restore();
    }

    function drawSun(ctx) {
      var rayLen, rayW, ang, k, ca, sa;
      var glowR = sunR * 2.4;

      ctx.fillStyle = boundSun;
      ctx.beginPath();
      ctx.arc(sunX, sunY, glowR, 0, TWO_PI);
      ctx.fill();

      /* Long faint rays — rotation from accumulated scene time. */
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(time * 0.12);
      rayLen = sunR * 3.2;
      rayW = sunR * 0.12;
      for (k = 0; k < 8; k++) {
        ang = (k / 8) * TWO_PI;
        ca = Math.cos(ang);
        sa = Math.sin(ang);
        ctx.beginPath();
        ctx.moveTo(ca * sunR * 1.15 - sa * rayW, sa * sunR * 1.15 + ca * rayW);
        ctx.lineTo(ca * rayLen - sa * rayW * 0.3, sa * rayLen + ca * rayW * 0.3);
        ctx.lineTo(ca * rayLen + sa * rayW * 0.3, sa * rayLen - ca * rayW * 0.3);
        ctx.lineTo(ca * sunR * 1.15 + sa * rayW, sa * sunR * 1.15 - ca * rayW);
        ctx.closePath();
        ctx.fillStyle = k % 2 === 0 ? "rgba(255,236,140,0.14)" : "rgba(255,246,180,0.09)";
        ctx.fill();
      }
      ctx.restore();

      /* Disc */
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, TWO_PI);
      ctx.fillStyle = PAL.sun;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, TWO_PI);
      ctx.strokeStyle = PAL.sunRim;
      ctx.lineWidth = Math.max(2, sunR * 0.06);
      ctx.stroke();

      /* Specular */
      ctx.beginPath();
      ctx.arc(sunX - sunR * 0.28, sunY - sunR * 0.26, sunR * 0.32, 0, TWO_PI);
      ctx.fillStyle = "rgba(255,255,240,0.75)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sunX - sunR * 0.12, sunY - sunR * 0.1, sunR * 0.12, 0, TWO_PI);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fill();
    }

    function draw(ctx) {
      var j;

      ensureBound(ctx);

      ctx.fillStyle = boundSky;
      ctx.fillRect(0, 0, W, H);

      drawSun(ctx);

      for (j = 0; j < clouds.length; j++) {
        drawCloud(ctx, clouds[j]);
      }

      /* Far hill — desaturated / hazy */
      drawHillPath(ctx, H * 0.58, -H * 0.06, H * 0.05, -H * 0.04);
      ctx.fillStyle = boundHills[0];
      ctx.fill();
      ctx.fillStyle = hillGrads[0].haze;
      ctx.fill();

      /* Mid hill + cozy distant trees */
      for (j = 0; j < trees.length; j++) {
        drawTree(ctx, trees[j]);
      }
      drawHillPath(ctx, H * 0.68, -H * 0.05, H * 0.04, -H * 0.03);
      ctx.fillStyle = boundHills[1];
      ctx.fill();

      /* Front grass hill — crest at groundY */
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, groundYpx);
      ctx.quadraticCurveTo(W * 0.25, groundYpx - H * 0.08, W * 0.5, groundYpx);
      ctx.quadraticCurveTo(W * 0.75, groundYpx + H * 0.08, W, groundYpx - H * 0.04);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = boundHills[2];
      ctx.fill();

      /* Soft crest highlight strip */
      ctx.beginPath();
      ctx.moveTo(0, groundYpx);
      ctx.quadraticCurveTo(W * 0.25, groundYpx - H * 0.08, W * 0.5, groundYpx);
      ctx.quadraticCurveTo(W * 0.75, groundYpx + H * 0.08, W, groundYpx - H * 0.04);
      ctx.lineTo(W, groundYpx + 10);
      ctx.quadraticCurveTo(W * 0.75, groundYpx + H * 0.08 + 10, W * 0.5, groundYpx + 10);
      ctx.quadraticCurveTo(W * 0.25, groundYpx - H * 0.08 + 10, 0, groundYpx + 10);
      ctx.closePath();
      ctx.fillStyle = PAL.crest;
      ctx.fill();

      for (j = 0; j < grass.length; j++) {
        drawGrassTuft(ctx, grass[j]);
      }
      for (j = 0; j < flowers.length; j++) {
        drawFlower(ctx, flowers[j]);
      }
      for (j = 0; j < butterflies.length; j++) {
        drawButterfly(ctx, butterflies[j]);
      }
      for (j = 0; j < motes.length; j++) {
        drawMote(ctx, motes[j]);
      }
    }

    function drawParticles(ctx) {
      if (cel) drawCelebration(ctx);
      var j, p, life, alpha, rw, rh;
      for (j = 0; j < MAX_PARTICLES; j++) {
        p = particles[j];
        if (!p.alive) continue;
        life = p.life / p.maxLife;
        if (p.kind === 0) {
          alpha = life < 0.7 ? 1 : 1 - (life - 0.7) / 0.3;
          if (alpha <= 0) continue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = alpha;
          rw = p.w;
          rh = p.h * (0.55 + 0.45 * Math.abs(Math.cos(p.rot * 1.3)));
          ctx.fillStyle = p.color;
          ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
          ctx.restore();
        } else {
          alpha = life < 0.35 ? life / 0.35 : 1 - (life - 0.35) / 0.65;
          if (alpha <= 0) continue;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 - life * 0.4), 0, TWO_PI);
          ctx.fill();
          /* Cross twinkle */
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.5;
          ctx.lineCap = "round";
          var tw = p.r * (1.6 - life);
          ctx.beginPath();
          ctx.moveTo(p.x - tw, p.y);
          ctx.lineTo(p.x + tw, p.y);
          ctx.moveTo(p.x, p.y - tw);
          ctx.lineTo(p.x, p.y + tw);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      ctx.globalAlpha = 1;
    }

    function confetti(x, y) {
      var n = 22;
      var k, p, a, sp;
      for (k = 0; k < n; k++) {
        p = allocParticle();
        a = rand(0, TWO_PI);
        sp = rand(80, 280);
        p.kind = 0;
        p.x = x + rand(-8, 8);
        p.y = y + rand(-8, 8);
        p.vx = Math.cos(a) * sp;
        p.vy = Math.sin(a) * sp - rand(80, 200);
        p.r = rand(3, 6);
        p.w = rand(5, 10);
        p.h = rand(8, 14);
        p.rot = rand(0, TWO_PI);
        p.spin = rand(-10, 10);
        p.life = 0;
        p.maxLife = rand(0.7, 1.35);
        p.color = pick(CONFETTI_COLORS);
      }
    }

    function sparkle(x, y) {
      var n = 10;
      var k, p, a, sp;
      for (k = 0; k < n; k++) {
        p = allocParticle();
        a = (k / n) * TWO_PI + rand(-0.2, 0.2);
        sp = rand(40, 160);
        p.kind = 1;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(a) * sp;
        p.vy = Math.sin(a) * sp - 30;
        p.r = rand(3, 7);
        p.w = p.r;
        p.h = p.r;
        p.rot = 0;
        p.spin = 0;
        p.life = 0;
        p.maxLife = rand(0.35, 0.7);
        p.color = pick(SPARKLE_COLORS);
      }
    }

    function getGroundY() {
      return groundYpx;
    }

    /* Initial layout at default size so groundY is valid before first resize. */
    cacheGradients();
    layout();

    return {
      resize: resize,
      update: update,
      draw: draw,
      drawParticles: drawParticles,
      confetti: confetti,
      sparkle: sparkle,
      celebrate: celebrate,
      stopCelebration: stopCelebration,
      groundY: getGroundY
    };
  }

  global.GGScene = {
    create: createScene,
    rand: rand,
    pick: pick,
    shuffle: shuffle
  };
})(window);
