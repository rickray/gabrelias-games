/* Gabrelia's Games — shared game shell.

   Every game is one full-screen canvas with the same needs: size to the
   device pixel ratio, turn a touch anywhere into game coordinates, run a
   frame loop, and wire the two corner buttons. That lives here once, so a
   game file only contains the game.

   Usage:

     GGShell.mount({
       canvas: canvas,
       ctx: ctx,
       resize: function (w, h) { ... },   // after every size change
       start: function () { ... },        // once, after the first resize
       tap: function (x, y) { ... },      // a touch, in game coordinates
       frame: function (dt, time) { ... } // dt and time are seconds
     });

   The loop stops while the app is in the background, so a tablet left on a
   game screen is not burning battery drawing frames nobody can see. */

(function (global) {
  "use strict";

  var TAP_GAP = 40;        /* ms; ignores the double events touch screens send */
  var MAX_DPR = 2;         /* past this the Fire HD gains nothing but heat */
  var MAX_STEP = 0.033;    /* clamp dt so a stall cannot teleport anything */
  var STATS_KEY = "gg-stats";
  var IDLE_CUTOFF = 30;    /* seconds without a tap before play time pauses */

  /* -------------------------------------------------------------- stats
     On-device play tracker so parents can see which games are loved and
     which go untouched. Stored in localStorage under "gg-stats". */

  var GAMES = [
    { id: "bubble-zoo",   name: "Bubble Zoo",    icon: "🐼" },
    { id: "snack-time",   name: "Snack Time",    icon: "🍌" },
    { id: "hide-and-seek",name: "Hide and Seek", icon: "🦁" },
    { id: "zoo-train",    name: "Zoo Train",     icon: "🚂" },
    { id: "abc-zoo",      name: "ABC Zoo",       icon: "🔤" },
    { id: "zoo-count",    name: "Zoo Count",     icon: "🔢" },
    { id: "letter-pop",   name: "Letter Pop",    icon: "🎈" },
    { id: "which-box",    name: "Which Box",     icon: "🎁" },
    { id: "color-mix",    name: "Color Mix",     icon: "🎨" },
    { id: "spell-animal", name: "Spell the Animal", icon: "✏️" },
    { id: "animal-maze",  name: "Animal Maze",   icon: "🧭" },
    { id: "toy-builder",  name: "Toy Builder",   icon: "🚀" },
    { id: "zoo-jigsaw",   name: "Zoo Jigsaw",    icon: "🧩" }
  ];

  function detectGameId() {
    var path = (global.location && global.location.pathname) || "";
    var m = path.match(/\/games\/([^\/]+)\//);
    if (m && m[1]) return m[1];
    return null;
  }

  function loadStats() {
    var raw = null;
    try {
      raw = global.localStorage && global.localStorage.getItem(STATS_KEY);
    } catch (e) {}
    var data = null;
    if (raw) {
      try { data = JSON.parse(raw); } catch (e) { data = null; }
    }
    if (!data || typeof data !== "object" || !data.games) {
      data = { since: Date.now(), games: {} };
    }
    return data;
  }

  function saveStats(data) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STATS_KEY, JSON.stringify(data));
      }
    } catch (e) {}
  }

  function ensureEntry(data, id) {
    if (!data.games[id]) {
      data.games[id] = {
        launches: 0,
        seconds: 0,
        taps: 0,
        lastPlayed: 0
      };
    }
    return data.games[id];
  }

  function getStats() {
    var data = loadStats();
    var rows = [];
    var totalSeconds = 0;
    var totalLaunches = 0;
    var totalTaps = 0;
    var i, g, rec;
    for (i = 0; i < GAMES.length; i++) {
      g = GAMES[i];
      rec = data.games[g.id] || { launches: 0, seconds: 0, taps: 0, lastPlayed: 0 };
      var secs = Math.round(rec.seconds || 0);
      var launches = rec.launches || 0;
      var taps = rec.taps || 0;
      totalSeconds += secs;
      totalLaunches += launches;
      totalTaps += taps;
      rows.push({
        id: g.id,
        name: g.name,
        icon: g.icon,
        launches: launches,
        seconds: secs,
        taps: taps,
        lastPlayed: rec.lastPlayed || 0
      });
    }
    /* Sort most played first (by active play time, then launches, then taps) */
    rows.sort(function (a, b) {
      if (b.seconds !== a.seconds) return b.seconds - a.seconds;
      if (b.launches !== a.launches) return b.launches - a.launches;
      return b.taps - a.taps;
    });
    return {
      since: data.since || Date.now(),
      totalSeconds: totalSeconds,
      totalLaunches: totalLaunches,
      totalTaps: totalTaps,
      games: rows
    };
  }

  function resetStats() {
    var fresh = { since: Date.now(), games: {} };
    saveStats(fresh);
    return getStats();
  }

  /* The two corner buttons. The hub page has a sound toggle too, so this is
     callable on its own, without a canvas. */
  function wireControls() {
    var muteBtn = document.getElementById("mute");

    function syncMute() {
      var m = GGAudio.isMuted();
      muteBtn.classList.toggle("muted", m);
      muteBtn.setAttribute("aria-pressed", m ? "true" : "false");
      muteBtn.setAttribute("aria-label", m ? "Turn sound on" : "Turn sound off");
    }

    if (muteBtn) {
      muteBtn.addEventListener("click", function () {
        GGAudio.unlock();
        var quiet = !GGAudio.isMuted();
        GGAudio.setMuted(quiet);
        /* Unmuting clicks back, so a child hears that it worked. */
        if (!quiet) GGAudio.tap();
        syncMute();
      });
      syncMute();
    }

    var homeBtn = document.querySelector(".home-btn");
    if (homeBtn) {
      /* Never let a voice follow the child out of the game. */
      homeBtn.addEventListener("click", function () { GGAudio.hush(); });
    }
  }

  function mount(opts) {
    var canvas = opts.canvas;
    var ctx = opts.ctx;

    var width = 0;
    var height = 0;
    var lastTap = 0;
    var lastFrame = 0;
    var elapsed = 0;
    var raf = 0;
    var resizeTimer = 0;

    /* Play tracking for this session */
    var gameId = opts.id || detectGameId();
    var pendingSeconds = 0;
    var pendingTaps = 0;
    var idleFor = 0;
    var flushTimer = 0;

    function flushStats() {
      if (!gameId || (pendingSeconds <= 0 && pendingTaps <= 0)) return;
      var data = loadStats();
      var entry = ensureEntry(data, gameId);
      entry.seconds = Math.round(((entry.seconds || 0) + pendingSeconds) * 10) / 10;
      entry.taps = (entry.taps || 0) + pendingTaps;
      entry.lastPlayed = Date.now();
      pendingSeconds = 0;
      pendingTaps = 0;
      saveStats(data);
    }

    if (gameId) {
      var initData = loadStats();
      var initEntry = ensureEntry(initData, gameId);
      initEntry.launches = (initEntry.launches || 0) + 1;
      initEntry.lastPlayed = Date.now();
      saveStats(initData);
      flushTimer = setInterval(flushStats, 5000);
    }

    function size() {
      var vw = global.innerWidth;
      var vh = global.innerHeight;
      var dpr = Math.max(1, Math.min(MAX_DPR, global.devicePixelRatio || 1));
      width = vw;
      height = vh;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      canvas.style.width = vw + "px";
      canvas.style.height = vh + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (opts.resize) opts.resize(width, height);
    }

    function frame(now) {
      var dt = Math.min(MAX_STEP, (now - lastFrame) / 1000);
      lastFrame = now;
      elapsed += dt;
      idleFor += dt;
      if (idleFor < IDLE_CUTOFF) {
        pendingSeconds += dt;
      }
      if (opts.frame) opts.frame(dt, elapsed);
      raf = global.requestAnimationFrame(frame);
    }

    function run() {
      if (raf) return;
      lastFrame = global.performance ? performance.now() : Date.now();
      raf = global.requestAnimationFrame(frame);
    }

    function halt() {
      flushStats();
      if (!raf) return;
      global.cancelAnimationFrame(raf);
      raf = 0;
    }

    function point(e) {
      var rect = canvas.getBoundingClientRect();
      var src = e;
      if (e.changedTouches && e.changedTouches[0]) src = e.changedTouches[0];
      return {
        x: (src.clientX - rect.left) * (width / rect.width),
        y: (src.clientY - rect.top) * (height / rect.height)
      };
    }

    var activePtrId = null;

    function onTap(e) {
      e.preventDefault();
      var t = global.performance ? performance.now() : Date.now();
      if (t - lastTap < TAP_GAP) return;
      lastTap = t;
      idleFor = 0;
      pendingTaps++;
      /* Audio can only start from inside a real gesture, so every touch
         tries again until it takes. */
      GGAudio.unlock();
      var p = point(e);
      if (opts.dragStart) {
        activePtrId = e.pointerId != null ? e.pointerId : "mouse";
        if (e.pointerId != null && canvas.setPointerCapture) {
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        }
        opts.dragStart(p.x, p.y);
      }
      if (opts.tap) opts.tap(p.x, p.y);
    }

    function onMove(e) {
      if (activePtrId === null || !opts.dragMove) return;
      if (e.pointerId != null && e.pointerId !== activePtrId) return;
      e.preventDefault();
      idleFor = 0;
      var p = point(e);
      opts.dragMove(p.x, p.y);
    }

    function onUp(e) {
      if (activePtrId === null) return;
      if (e.pointerId != null && e.pointerId !== activePtrId) return;
      e.preventDefault();
      activePtrId = null;
      if (e.pointerId != null && canvas.releasePointerCapture) {
        try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      if (opts.dragEnd) {
        var p = point(e);
        opts.dragEnd(p.x, p.y);
      }
    }

    wireControls();

    var homeBtn = document.querySelector(".home-btn");
    if (homeBtn) {
      homeBtn.addEventListener("click", flushStats);
    }
    global.addEventListener("pagehide", flushStats);
    /* Reset game cleanly if restored from browser bfcache when returning from Home. */
    global.addEventListener("pageshow", function (e) {
      if (e.persisted && opts.start) {
        activePtrId = null;
        size();
        opts.start();
        run();
      }
    });

    /* ------------------------------------------------------------- events */

    if (global.PointerEvent) {
      canvas.addEventListener("pointerdown", onTap, { passive: false });
      canvas.addEventListener("pointermove", onMove, { passive: false });
      canvas.addEventListener("pointerup", onUp, { passive: false });
      canvas.addEventListener("pointercancel", onUp, { passive: false });
    } else {
      canvas.addEventListener("touchstart", onTap, { passive: false });
      canvas.addEventListener("touchmove", onMove, { passive: false });
      canvas.addEventListener("touchend", onUp, { passive: false });
      canvas.addEventListener("touchcancel", onUp, { passive: false });
      canvas.addEventListener("mousedown", onTap);
      global.addEventListener("mousemove", onMove);
      global.addEventListener("mouseup", onUp);
    }
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    global.addEventListener("resize", size);
    global.addEventListener("orientationchange", function () {
      /* The reported size lags the rotation on Fire tablets. */
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(size, 200);
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) halt();
      else run();
    });

    size();
    if (opts.start) opts.start();
    run();
  }

  global.GGShell = {
    mount: mount,
    wireControls: wireControls,
    getStats: getStats,
    resetStats: resetStats
  };
})(window);
