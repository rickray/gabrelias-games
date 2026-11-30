/* Spell the Animal — an animal appears with empty letter slots; tap the
   letter tiles in order to spell its name. Every letter says its name when
   tapped. Five stages, three words each: short words with see-through
   letters first, then no help, extra wrong letters, and longer words up to
   BUTTERFLY. Each visit starts at stage 1. Follows the EN/ES switch. */

(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d", { alpha: false });

  var W = 800, H = 600, time = 0;
  var scene = GGScene.create({ ground: 0.72 });
  var pick = GGScene.pick, shuffle = GGScene.shuffle;

  var STAGES = [
    { min: 3, max: 4, ghost: true, extra: 0 },
    { min: 3, max: 4, ghost: false, extra: 1 },
    { min: 4, max: 5, ghost: false, extra: 2 },
    { min: 5, max: 6, ghost: false, extra: 2 },
    { min: 6, max: 9, ghost: false, extra: 3 }
  ];
  var WORDS_PER_STAGE = 3;
  var EXTRA_LETTERS = "ABCDEFGHIKLMNOPRSTUW";
  var HINT_AFTER = 12;

  var PALETTES = [
    { top: "#ffe259", bot: "#ffa751", border: "#ff7e00", text: "#8a3a00" },
    { top: "#ff9a9e", bot: "#fecfef", border: "#f35588", text: "#9e104e" },
    { top: "#a1c4fd", bot: "#c2e9fb", border: "#4a90e2", text: "#1a4f8b" },
    { top: "#84fab0", bot: "#8fd3f4", border: "#2ebd85", text: "#0d6b47" },
    { top: "#fbc2eb", bot: "#a6c1ee", border: "#9b51e0", text: "#561a8b" }
  ];
  var FONT = "'Avenir Next', 'Segoe UI', system-ui, sans-serif";

  var words = GGSpellWords[GGAudio.lang()] || GGSpellWords.en;
  var stage = 0, done = 0;

  var animal = "cat", recent = [];
  var slots = [], tiles = [], next = 0;
  var animalX = 0, animalY = 0, animalScale = 1, animalHop = 0;
  var busy = false, finishT = -1, celebrated = false;
  var starLanded = false, starPopT = 0;
  var lastInteraction = 0;

  function prompt() {
    GGAudio.say("Spell " + animal);
  }

  function pickWord() {
    var s = STAGES[stage];
    var pool = Object.keys(words).filter(function (id) {
      var n = words[id].length;
      return n >= s.min && n <= s.max && recent.indexOf(id) < 0;
    });
    if (!pool.length) {
      recent = [];
      return pickWord();
    }
    var id = pick(pool);
    recent.push(id);
    if (recent.length > 3) recent.shift();
    return id;
  }

  function layout() {
    var unit = Math.min(W, H);
    animalX = W / 2;
    animalY = H * 0.25;
    animalScale = Math.min(H * 0.26, W * 0.3) / 100;

    var n = slots.length, i;
    var ss = Math.min((W * 0.92) / Math.max(n, 1) * 0.86, H * 0.13, 104);
    var span = ss * 1.14 * n;
    for (i = 0; i < n; i++) {
      slots[i].x = (W - span) / 2 + ss * 1.14 * (i + 0.5);
      slots[i].y = H * 0.51;
      slots[i].s = ss;
    }

    var count = tiles.length;
    var perRow = count <= 7 ? count : Math.ceil(count / 2);
    var ts = Math.min((W * 0.92) / perRow * 0.82, H * 0.12, unit * 0.16, 100);
    var gap = ts * 1.22;
    for (i = 0; i < count; i++) {
      var row = i < perRow ? 0 : 1;
      var inRow = row ? count - perRow : perRow;
      var col = row ? i - perRow : i;
      tiles[i].hx = W / 2 + (col - (inRow - 1) / 2) * gap;
      tiles[i].hy = H * 0.7 + row * gap;
      tiles[i].s = ts;
    }
  }

  function nextWord(levelUp) {
    animal = pickWord();
    var word = words[animal];
    var s = STAGES[stage];
    var i;

    slots = [];
    for (i = 0; i < word.length; i++) slots.push({ ch: word[i], ghost: s.ghost, x: 0, y: 0, s: 60 });

    var letters = word.split("");
    var spare = EXTRA_LETTERS.split("").filter(function (c) { return word.indexOf(c) < 0; });
    shuffle(spare);
    letters = letters.concat(spare.slice(0, s.extra));
    shuffle(letters);
    tiles = letters.map(function (ch, idx) {
      return {
        ch: ch, used: false, slot: -1, mode: "idle", t: 0,
        hx: 0, hy: 0, s: 60, pal: PALETTES[idx % PALETTES.length]
      };
    });

    next = 0;
    busy = false;
    finishT = -1;
    celebrated = false;
    lastInteraction = time;
    layout();

    if (!GGAudio.isUnlocked()) return;
    if (levelUp) {
      GGAudio.say("Next level!");
      GGAudio.say("Spell " + animal, { delay: 1500, interrupt: false });
    } else {
      GGAudio.say("Spell " + animal, { delay: 600 });
    }
  }

  function finishWord() {
    celebrated = true;
    starLanded = false;
    starPopT = 0;
    GGAudio.cheer();
    GGAudio.sparkle();
    GGAudio.animal(animal);
    var id = animal;
    setTimeout(function () {
      GGAudio.say(id);
      GGAudio.say("Great spelling!", { interrupt: false });
    }, 900);
    var targetX = W / 2 - 176 / 2 + 76 + done * 38;
    var targetY = 16 + 24;
    scene.celebrate({
      animal: animal,
      x: animalX,
      y: animalY,
      duration: 3.1,
      starTarget: {
        x: targetX,
        y: targetY,
        r: 15,
        onLand: function () {
          starLanded = true;
          starPopT = 0.4;
        }
      }
    });
    for (var i = 0; i < slots.length; i++) scene.sparkle(slots[i].x, slots[i].y);
  }

  function afterCelebration() {
    starLanded = false;
    starPopT = 0;
    done++;
    var levelUp = false;
    if (done >= WORDS_PER_STAGE) {
      done = 0;
      if (stage < STAGES.length - 1) {
        stage++;
        levelUp = true;
        scene.confetti(W / 2, H * 0.3);
      }
    }
    nextWord(levelUp);
  }

  function hitTile(x, y) {
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      if (!t.used && Math.abs(x - t.hx) < t.s * 0.6 && Math.abs(y - t.hy) < t.s * 0.6) return t;
    }
    return null;
  }

  function tapTile(t) {
    GGAudio.say(t.ch);
    var slot = slots[next];
    if (t.ch === slot.ch) {
      t.used = true;
      t.slot = next;
      t.mode = "fly";
      t.t = 0;
      next++;
      GGAudio.pop();
      if (next === slots.length) {
        busy = true;
        finishT = 0;
      }
    } else {
      t.mode = "wiggle";
      t.t = 0;
      GGAudio.wiggle();
      slot.ghost = true;  /* show her which letter comes next */
    }
  }

  /* ------------------------------------------------------------ update */

  function update(dt) {
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      t.t += dt;
      if (t.mode === "wiggle" && t.t > 0.45) t.mode = "idle";
    }
    animalHop = Math.max(0, animalHop - dt * 2.5);
    starPopT = Math.max(0, starPopT - dt);

    if (finishT >= 0) {
      finishT += dt;
      if (finishT > 0.45 && !celebrated) finishWord();
      if (finishT > 3.95) afterCelebration();
      return;
    }

    if (GGAudio.isUnlocked() && time - lastInteraction > HINT_AFTER) {
      lastInteraction = time;
      if (slots[next]) slots[next].ghost = true;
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

  function letter(ch, size, color, alpha) {
    ctx.font = "900 " + Math.floor(size) + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillText(ch, 0, size * 0.04);
    ctx.globalAlpha = 1;
  }

  function drawSlot(sl, i) {
    var s = sl.s;
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.fillStyle = "rgba(255,253,245,0.82)";
    roundRect(-s / 2, -s / 2, s, s, s * 0.24);
    ctx.fill();
    ctx.setLineDash([s * 0.12, s * 0.09]);
    ctx.strokeStyle = i === next && !busy ? "#ff7e00" : "rgba(140,90,40,0.5)";
    ctx.lineWidth = i === next && !busy ? 5 : 3.5;
    ctx.stroke();
    ctx.setLineDash([]);
    if (sl.ghost && i >= next) letter(sl.ch, s * 0.62, "#8a5a2a", 0.22);
    ctx.restore();
  }

  function drawTile(t) {
    var x = t.hx, y = t.hy, s = t.s, rot = 0, sc = 1;
    if (t.used) {
      var sl = slots[t.slot];
      var u = Math.min(1, t.t / 0.32);
      var e = 1 - (1 - u) * (1 - u);
      x = t.hx + (sl.x - t.hx) * e;
      y = t.hy + (sl.y - t.hy) * e - Math.sin(u * Math.PI) * s * 0.6;
      s = t.s + (sl.s - t.s) * e;
      if (busy && finishT > 0.45) {
        var k = Math.max(0, finishT - 0.45 - t.slot * 0.08);
        y -= Math.abs(Math.sin(k * 6)) * s * 0.15 * Math.max(0, 1 - k / 2.5);
      }
    } else if (t.mode === "wiggle") {
      rot = Math.sin(t.t * 26) * 0.18;
      sc = 1 + Math.sin(t.t * 20) * 0.06;
    }

    var p = t.pal, r = s * 0.26;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.fillStyle = p.border;
    roundRect(-s / 2, -s / 2 + 5, s, s, r);
    ctx.fill();
    var g = ctx.createLinearGradient(0, -s / 2, 0, s / 2);
    g.addColorStop(0, p.top);
    g.addColorStop(1, p.bot);
    ctx.fillStyle = g;
    roundRect(-s / 2, -s / 2, s, s, r);
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,253,245,0.42)";
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.26, s * 0.34, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, 2);
    letter(t.ch, s * 0.62, "rgba(0,0,0,0.18)", 1);
    ctx.translate(0, -2);
    letter(t.ch, s * 0.62, p.text, 1);
    ctx.restore();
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

  /* Level number and three stars, one per word in this stage. */
  function drawProgress() {
    var w = 176, h = 48, x = W / 2 - w / 2, y = 16;
    var got = done + (starLanded ? 1 : 0);
    ctx.fillStyle = "rgba(255,253,245,0.92)";
    roundRect(x, y, w, h, 24);
    ctx.fill();
    ctx.strokeStyle = "#e0a040";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.save();
    ctx.translate(x + 30, y + h / 2);
    letter(String(stage + 1), 30, "#8a3a00", 1);
    ctx.restore();
    for (var i = 0; i < WORDS_PER_STAGE; i++) {
      var pop = (i === done && starLanded && starPopT > 0) ? 1 + 0.55 * Math.sin((starPopT / 0.4) * Math.PI) : 1;
      starShape(x + 76 + i * 38, y + h / 2, 15 * pop);
      ctx.fillStyle = i < got ? "#ffd93d" : "rgba(200,170,120,0.3)";
      ctx.fill();
      ctx.strokeStyle = i < got ? "#e08a00" : "rgba(160,120,70,0.5)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  function drawAnimal() {
    if (celebrated) return;  /* the celebration shows the big happy animal */
    var lift = -Math.sin(animalHop * Math.PI) * 30;
    ctx.fillStyle = "rgba(40,70,20,0.22)";
    ctx.beginPath();
    ctx.ellipse(animalX, animalY + animalScale * 48, animalScale * 42, animalScale * 10, 0, 0, Math.PI * 2);
    ctx.fill();
    GGAnimals.draw(ctx, animal, animalX, animalY + lift, animalScale, time * 0.2, "");
  }

  function render() {
    scene.draw(ctx);
    drawAnimal();
    var i;
    for (i = 0; i < slots.length; i++) drawSlot(slots[i], i);
    for (i = 0; i < tiles.length; i++) if (!tiles[i].used) drawTile(tiles[i]);
    for (i = 0; i < tiles.length; i++) if (tiles[i].used) drawTile(tiles[i]);
    drawProgress();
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
    start: function () { nextWord(false); },
    tap: function (x, y) {
      lastInteraction = time;
      if (busy) return;
      var t = hitTile(x, y);
      if (t) { tapTile(t); return; }
      var dx = x - animalX, dy = y - animalY, r = animalScale * 55;
      if (dx * dx + dy * dy < r * r) {
        animalHop = 1;
        GGAudio.animal(animal);
        GGAudio.say("Spell " + animal, { delay: 650 });
        return;
      }
      prompt();
    },
    frame: function (dt, t) {
      time = t;
      scene.update(dt);
      update(dt);
      render();
    }
  });
})();
