import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const root = process.cwd();
console.log("Starting verification in", root);

// 1. Check syntax of all JavaScript files
const jsFiles = [
  "js/audio.js",
  "js/animals.js",
  "js/shell.js",
  "js/scene.js",
  "sw.js",
  "games/bubble-zoo/js/game.js",
  "games/snack-time/js/foods.js",
  "games/snack-time/js/game.js",
  "games/hide-and-seek/js/game.js",
  "games/zoo-train/js/game.js",
  "games/abc-zoo/js/game.js",
  "games/zoo-count/js/game.js",
  "games/letter-pop/js/game.js",
  "games/which-box/js/game.js",
  "games/color-mix/js/game.js",
  "games/spell-animal/js/words.js",
  "games/spell-animal/js/game.js",
  "games/animal-maze/js/maze.js",
  "games/animal-maze/js/game.js",
  "games/toy-builder/js/game.js",
  "games/zoo-jigsaw/js/game.js"
];

for (const f of jsFiles) {
  const filePath = path.join(root, f);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing JS file: ${f}`);
  }
  execFileSync("node", ["-c", filePath]);
}
console.log(`✓ All ${jsFiles.length} JavaScript files passed node -c syntax checks.`);

// 2. Check all games have index.html and that all referenced scripts and stylesheets exist
const games = [
  "games/bubble-zoo",
  "games/snack-time",
  "games/hide-and-seek",
  "games/zoo-train",
  "games/abc-zoo",
  "games/zoo-count",
  "games/letter-pop",
  "games/which-box",
  "games/color-mix",
  "games/spell-animal",
  "games/animal-maze",
  "games/toy-builder",
  "games/zoo-jigsaw"
];

for (const g of games) {
  const htmlPath = path.join(root, g, "index.html");
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`Missing index.html for game: ${g}`);
  }
  const content = fs.readFileSync(htmlPath, "utf8");

  // Check home button link
  if (!content.includes('href="../../index.html"')) {
    throw new Error(`Home button href in ${g}/index.html does not link to ../../index.html`);
  }
  if (!content.includes('aria-label="Gabriela\'s Games home"')) {
    throw new Error(`Home button aria-label in ${g}/index.html is incorrect`);
  }

  // Check script tags
  const scriptMatches = [...content.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  for (const src of scriptMatches) {
    const resolved = path.resolve(path.dirname(htmlPath), src);
    if (!fs.existsSync(resolved)) {
      throw new Error(`In ${g}/index.html: script src "${src}" resolves to non-existent file "${resolved}"`);
    }
  }

  // Check link tags
  const cssMatches = [...content.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m => m[1]);
  for (const href of cssMatches) {
    const resolved = path.resolve(path.dirname(htmlPath), href);
    if (!fs.existsSync(resolved)) {
      throw new Error(`In ${g}/index.html: stylesheet href "${href}" resolves to non-existent file "${resolved}"`);
    }
  }
}
console.log(`✓ All ${games.length} game index.html files verified with valid scripts, css links, and home buttons.`);

// 3. Verify root index.html has a tile per game and links
const rootHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const g of games) {
  const expectedLink = `${g}/index.html`;
  if (!rootHtml.includes(expectedLink)) {
    throw new Error(`Root index.html is missing link to ${expectedLink}`);
  }
}
console.log(`✓ Root index.html links to all ${games.length} game tiles.`);

// 4. Verify sw.js FILES array contains all existing game files
const swContent = fs.readFileSync(path.join(root, "sw.js"), "utf8");
for (const f of jsFiles) {
  if (f === "sw.js") continue; // Service workers do not cache themselves
  if (!swContent.includes(`"${f}"`)) {
    throw new Error(`sw.js FILES list missing "${f}"`);
  }
}
for (const g of games) {
  const indexRel = `${g}/index.html`;
  if (!swContent.includes(`"${indexRel}"`)) {
    throw new Error(`sw.js FILES list missing "${indexRel}"`);
  }
}
console.log("✓ sw.js cache list contains all games and JS files.");

// 4b. The stats roster in shell.js must name every game, so none goes untracked
const shellContent = fs.readFileSync(path.join(root, "js/shell.js"), "utf8");
for (const g of games) {
  const id = g.replace("games/", "");
  if (!shellContent.includes(`id: "${id}"`)) {
    throw new Error(`js/shell.js GAMES list missing "${id}"`);
  }
}
console.log("✓ shell.js stats roster names all games.");

// 5. Letter tables: every letter pairs only with animals whose name starts
//    with it, in each language. The tables live in js/animals.js.
const animalsSandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "js/animals.js"), "utf8"), animalsSandbox);
const LETTERS = animalsSandbox.window.GGAnimals.LETTERS;
const ES_NAMES = {
  lion: "león", elephant: "elefante", giraffe: "jirafa", penguin: "pingüino",
  frog: "rana", panda: "panda", bunny: "conejito", fish: "pez", owl: "búho",
  pig: "cerdito", duck: "pato", cat: "gato", butterfly: "mariposa",
  turtle: "tortuga", bee: "abeja", monkey: "mono"
};
const allAnimals = animalsSandbox.window.GGAnimals.names;
for (const lang of ["en", "es"]) {
  const seen = new Set();
  for (const [letter, anims] of Object.entries(LETTERS[lang])) {
    for (const a of anims) {
      const word = lang === "es" ? ES_NAMES[a] : a;
      if (!word.toUpperCase().startsWith(letter)) {
        throw new Error(`${lang}: ${a} (${word}) does not start with ${letter}`);
      }
      seen.add(a);
    }
  }
  if (lang === "es" && seen.size !== allAnimals.length) {
    throw new Error("es letter table should cover every animal");
  }
}
console.log("✓ Letter to animal mapping validated in English and Spanish.");

// 6. Baked voice must cover every line the learning games build, in both
//    languages; there is no device-voice fallback, so a missing clip is silence.
function pluralAnimal(name) {
  if (name === "butterfly") return "butterflies";
  if (name === "bunny") return "bunnies";
  if (name === "fish") return "fish";
  return name + "s";
}

function makeSegment(clips) {
  const keys = Object.keys(clips).sort((a, b) => b.length - a.length);
  return function segment(text) {
    let rest = text;
    const files = [];
    while (rest.length) {
      if (rest.charAt(0) === " ") {
        rest = rest.slice(1);
        continue;
      }
      let hit = null;
      for (const key of keys) {
        if (rest.length >= key.length && rest.slice(0, key.length) === key) {
          hit = key;
          break;
        }
      }
      if (!hit) return null;
      files.push(clips[hit]);
      rest = rest.slice(hit.length);
    }
    return files.length ? files : null;
  };
}

for (const lang of ["en", "es"]) {
  const indexPath = path.join(root, "voice", lang, "index.json");
  if (!fs.existsSync(indexPath)) throw new Error(`Missing voice/${lang}/index.json`);
  const clips = JSON.parse(fs.readFileSync(indexPath, "utf8")).clips || {};
  for (const file of new Set(Object.values(clips))) {
    if (!fs.existsSync(path.join(root, "voice", lang, file))) {
      throw new Error(`Missing voice file ${lang}/${file}`);
    }
  }
  const segment = makeSegment(clips);
  const spoken = [];
  for (const [letter, anims] of Object.entries(LETTERS[lang])) {
    spoken.push("Find the " + letter, "That's " + letter);
    for (const a of anims) spoken.push(letter + " is for " + a);
  }
  for (const a of allAnimals) {
    spoken.push(a, "That's the " + a, "How many " + pluralAnimal(a) + "?",
      "Where's the " + a + "?", "You found the " + a + "!", "I'm the " + a + "!",
      "The " + a + " wants a banana");
  }
  for (const n of [1, 2, 3, 4, 5]) {
    spoken.push(["", "One", "Two", "Three", "Four", "Five"][n] + "!", "That's " + n);
  }
  for (const n of [1, 2, 3]) spoken.push("Find the " + n, "Car " + n + " is full");
  spoken.push("All aboard!", "Yum!", "That's a banana");
  // Spell the Animal: each tile's letter, the prompt, and the cheers.
  const spellWords = scriptData("games/spell-animal/js/words.js", (w) => w.GGSpellWords)[lang];
  for (const [a, word] of Object.entries(spellWords)) {
    if (!allAnimals.includes(a)) throw new Error(`${lang}: spell word for unknown animal ${a}`);
    const expected = (lang === "es" ? ES_NAMES[a] : a).toUpperCase();
    if (word !== expected || !/^[A-Z]+$/.test(word)) throw new Error(`${lang}: spell word ${word} should be plain ${expected}`);
    spoken.push("Spell " + a);
  }
  for (const L of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") spoken.push(L);
  spoken.push("Great spelling!", "Next level!", "Home sweet home!");
  for (const a of allAnimals) spoken.push("Help the " + a + " get home!");
  for (const line of spoken) {
    if (!segment(line)) throw new Error(`${lang}: no baked clip for "${line}"`);
  }
  console.log(`✓ ${spoken.length} ${lang} spoken lines match baked clips.`);
}

// 7. Every animal makes a sound: a recording in sounds/ or a synthesised call.
const soundIndexAll = JSON.parse(fs.readFileSync(path.join(root, "sounds/index.json"), "utf8"));
const soundIndex = soundIndexAll.sounds;
const audioSrc = fs.readFileSync(path.join(root, "js/audio.js"), "utf8");
for (const a of allAnimals) {
  if (soundIndex[a]) {
    if (!fs.existsSync(path.join(root, "sounds", soundIndex[a]))) throw new Error(`Missing sounds/${soundIndex[a]}`);
  } else if (!new RegExp("\\n    " + a + ": function \\(t\\)").test(audioSrc)) {
    throw new Error(`${a} has no recording and no synthesised call`);
  }
}
// The pages load the index.js twins (they work from file:// too); they must
// carry exactly what index.json says.
function scriptData(file, read) {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, file), "utf8"), box);
  return read(box.window);
}
for (const lang of ["en", "es"]) {
  const fromJs = scriptData(`voice/${lang}/index.js`, (w) => w.GGVoice[lang]);
  const fromJson = JSON.parse(fs.readFileSync(path.join(root, `voice/${lang}/index.json`), "utf8"));
  if (JSON.stringify(fromJs) !== JSON.stringify(fromJson)) throw new Error(`voice/${lang}/index.js is out of step with index.json; re-run the baker`);
}
if (JSON.stringify(scriptData("sounds/index.js", (w) => w.GGSounds)) !== JSON.stringify(soundIndexAll)) {
  throw new Error("sounds/index.js is out of step with sounds/index.json");
}
console.log(`✓ All ${allAnimals.length} animals have a call (${Object.keys(soundIndex).length} recorded).`);

const letterPop = fs.readFileSync(path.join(root, "games/letter-pop/js/game.js"), "utf8");
if (!letterPop.includes("drawLetterCard") || !letterPop.includes("targetLetter")) {
  throw new Error("Letter Pop must show the target letter on screen");
}
console.log("✓ Letter Pop shows the target letter on screen.");

// 8. Verify Which Box has watch, ask, guess, and celebration logic
const whichBox = fs.readFileSync(path.join(root, "games/which-box/js/game.js"), "utf8");
if (!whichBox.includes("startWatchPhase") || !whichBox.includes("drawCelebration") || !whichBox.includes("onCorrectBox")) {
  throw new Error("Which Box game logic missing watch/celebration phases");
}
console.log("✓ Which Box game logic and celebration verified.");

// 9. Verify Color Mix has mix table, bowl, primary blobs, and celebration logic
const colorMix = fs.readFileSync(path.join(root, "games/color-mix/js/game.js"), "utf8");
if (!colorMix.includes("drawCelebration") || !colorMix.includes("drawBowl") || !colorMix.includes("MIX_TABLE")) {
  throw new Error("Color Mix game logic missing bowl, mix table, or celebration");
}
console.log("✓ Color Mix game logic and celebration verified.");

console.log("\nALL VERIFICATIONS PASSED SUCCESSFULLY!");
