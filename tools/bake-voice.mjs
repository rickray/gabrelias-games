/* Bake every spoken line in the games into an audio clip.

   Why: the tablet's own text-to-speech is the weakest thing in these games,
   it differs on every device, and it needs a network on some of them. Baking
   the lines means the voice is chosen once, here, and every child hears the
   same one, offline, mixed through the same audio bus as the sound effects.

   Sources, in priority order per line:
     1. voice/raw/<lang>/<slug>.(wav|aiff|m4a|mp3)  — a real recording.
        Drop files in and re-run; recordings always win.
     2. edge-tts — the neural voice set in LANGS. Needs `edge-tts` on PATH,
        or `.venv/bin/edge-tts`, plus ffmpeg.
   There is no runtime fallback: a line with no clip is silent in the game.

   Usage:
     node tools/bake-voice.mjs                      # both languages
     node tools/bake-voice.mjs --lang es            # one language
     node tools/bake-voice.mjs --lang en --voice en-US-EmmaNeural --rate=-8%
     node tools/bake-voice.mjs --force              # re-bake existing clips
     node tools/bake-voice.mjs --list               # print lines, bake nothing

   Output: voice/<lang>/<slug>.m4a plus voice/<lang>/index.json, which maps
   each key the games say (always the English wording) to its clip, and an
   index.js twin of it. Sentences are baked as phrases AND as reusable
   fragments, so "The lion wants a banana" is two clips rather than one of a
   hundred and sixty combinations. */

import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, writeFile, stat, unlink } from "node:fs/promises";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { promisify } from "node:util";
import path from "node:path";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "..");
const voiceDir = path.join(root, "voice");

/* ------------------------------------------------------------- the lines */

/* Games speak English strings ("Where's the " + name + "?"); those strings are
   the keys in every language's index. Each language bakes its own wording for
   the same key, so a game never needs to know which language is on. */

const LANGS = {
  en: { voice: "en-US-AnaNeural", rate: "-5%" },
  es: { voice: "es-MX-DaliaNeural", rate: "-10%" }
};

const ANIMALS = [
  "lion", "elephant", "giraffe", "penguin", "frog", "panda", "bunny", "fish",
  "owl", "pig", "duck", "cat", "butterfly", "turtle", "bee", "monkey"
];

/* ABC Zoo / Letter Pop letter tables live with the animals, shared with the
   games, so a letter is never paired with an animal that does not start it. */
function loadLetters() {
  const src = readFileSync(path.join(root, "js/animals.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);
  return sandbox.window.GGAnimals.LETTERS;
}
const LETTERS = loadLetters();

const NUMBER_WORDS = {
  en: ["", "One", "Two", "Three", "Four", "Five"],
  es: ["", "Uno", "Dos", "Tres", "Cuatro", "Cinco"]
};

/* Snack Time's tables, kept in step with games/snack-time/js/foods.js. */
const WANT = {
  banana: "a banana", bamboo: "bamboo", carrot: "a carrot", apple: "an apple",
  leaf: "a leaf", peanut: "a peanut", fish: "a fish", corn: "corn",
  steak: "a steak", milk: "milk"
};
const WANT_ES = {
  banana: "un plátano", bamboo: "bambú", carrot: "una zanahoria", apple: "una manzana",
  leaf: "una hoja", peanut: "un cacahuate", fish: "un pescado", corn: "maíz",
  steak: "un bistec", milk: "leche"
};

/* Spanish name, gender, plural. */
const ES = {
  lion: ["león", "m", "leones"], elephant: ["elefante", "m", "elefantes"],
  giraffe: ["jirafa", "f", "jirafas"], penguin: ["pingüino", "m", "pingüinos"],
  frog: ["rana", "f", "ranas"], panda: ["panda", "m", "pandas"],
  bunny: ["conejito", "m", "conejitos"], fish: ["pez", "m", "peces"],
  owl: ["búho", "m", "búhos"], pig: ["cerdito", "m", "cerditos"],
  duck: ["pato", "m", "patos"], cat: ["gato", "m", "gatos"],
  butterfly: ["mariposa", "f", "mariposas"], turtle: ["tortuga", "f", "tortugas"],
  bee: ["abeja", "f", "abejas"], monkey: ["mono", "m", "monos"]
};

function plural(name) {
  if (name === "butterfly") return "butterflies";
  if (name === "bunny") return "bunnies";
  if (name === "fish") return "fish";
  return name + "s";
}

/* Map of key (what the game says) -> what this language speaks. */
function lines(lang) {
  const map = new Map();
  const es = lang === "es";
  const add = (key, spanish) => map.set(key, es ? spanish : key);
  const fem = (a) => ES[a][1] === "f";
  const the = (a) => (fem(a) ? "la " : "el ") + ES[a][0];
  const The = (a) => (fem(a) ? "La " : "El ") + ES[a][0];

  for (const a of ANIMALS) {
    /* Bubble Zoo and Zoo Train speak bare names; ABC Zoo reuses them. */
    add(a, ES[a][0]);
    /* Hide and Seek. */
    add("Where's the " + a + "?", "¿Dónde está " + the(a) + "?");
    add("You found the " + a + "!", "¡Encontraste " + (fem(a) ? "a la " : "al ") + ES[a][0] + "!");
    add("That's the " + a, (fem(a) ? "Esa es " : "Ese es ") + the(a));
    /* Snack Time: "The lion wants" + "a banana" is 26 clips, not 160. */
    add("The " + a + " wants", The(a) + " quiere");
    add("I'm the " + a + "!", "¡Soy " + the(a) + "!");
    /* Zoo Count. Always plural: "How many lions?" even when the answer is 1. */
    add("How many " + plural(a) + "?", "¿Cuánt" + (fem(a) ? "as " : "os ") + ES[a][2] + "?");
  }
  for (const food of Object.keys(WANT)) {
    add(WANT[food], WANT_ES[food]);
    add("That's " + WANT[food], "Eso es " + WANT_ES[food]);
  }
  add("Yum!", "¡Ñam, ñam!");
  add("All aboard!", "¡Todos a bordo!");

  /* ABC Zoo / Letter Pop. "B is for" + "bunny" reuses the animal clips. */
  for (const letter of Object.keys(LETTERS[lang])) {
    add(letter + " is for", "La " + letter + " es de");
    add("Find the " + letter, "Busca la " + letter);
    add("That's " + letter, "Esa es la " + letter);
  }

  for (let n = 1; n <= 5; n++) {
    add(NUMBER_WORDS.en[n] + "!", "¡" + NUMBER_WORDS.es[n] + "!");
    add("That's " + n, "Ese es el " + NUMBER_WORDS.es[n].toLowerCase());
  }
  /* Number Train. "Find the 1" matches Letter Pop; "One!" is the reward. */
  for (let n = 1; n <= 3; n++) {
    add("Find the " + n, "Busca el " + NUMBER_WORDS.es[n].toLowerCase());
    add("Car " + n + " is full", "¡El vagón " + NUMBER_WORDS.es[n].toLowerCase() + " está lleno!");
  }

  /* Spell the Animal. Every tile says its letter; the text is spelled out
     so the voice says "ay", not "uh". "Spell" + "lion" reuses the names. */
  const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const EN_ABC = ["ay", "bee", "see", "dee", "ee", "ef", "jee", "aitch", "eye", "jay", "kay", "el", "em",
    "en", "oh", "pee", "cue", "ar", "ess", "tee", "you", "vee", "double you", "ex", "why", "zee"];
  const ES_ABC = ["a", "be", "ce", "de", "e", "efe", "ge", "hache", "i", "jota", "ka", "ele", "eme",
    "ene", "o", "pe", "cu", "erre", "ese", "te", "u", "uve", "doble uve", "equis", "ye", "zeta"];
  ABC.forEach((L, i) => map.set(L, es ? ES_ABC[i] : EN_ABC[i]));
  add("Spell", "Escribe");
  add("Great spelling!", "¡Muy bien escrito!");
  add("Next level!", "¡Siguiente nivel!");

  /* Animal Maze. */
  for (const a of ANIMALS) {
    add("Help the " + a + " get home!", "¡Ayuda " + (fem(a) ? "a la " : "al ") + ES[a][0] + " a llegar a casa!");
  }
  add("Home sweet home!", "¡Llegaste a casa!");
  return map;
}

/* --------------------------------------------------------------- helpers */

function slug(text) {
  const base = text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "clip";
}

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function recordings(rawDir) {
  const found = new Map();
  if (!(await exists(rawDir))) return found;
  for (const name of await readdir(rawDir)) {
    const ext = path.extname(name).toLowerCase();
    if (![".wav", ".aiff", ".aif", ".m4a", ".mp3", ".caf"].includes(ext)) continue;
    found.set(path.basename(name, ext), path.join(rawDir, name));
  }
  return found;
}

async function findEdgeTts() {
  const named = process.env.EDGE_TTS;
  const local = path.join(root, ".venv/bin/edge-tts");
  if (named && await exists(named)) return named;
  if (await exists(local)) return local;
  try {
    await run("which", ["edge-tts"]);
    return "edge-tts";
  } catch {
    throw new Error(
      "edge-tts not found. Install it with:\n" +
      "  python3 -m venv .venv && .venv/bin/pip install edge-tts"
    );
  }
}

/* AAC in an m4a container: every browser that can run these games can decode
   it. Mono, and not squeezed: the whole voice is only about 1.3 MB, it is
   fetched once into the service-worker cache, and clarity matters more than
   a few hundred kilobytes when a 4-year-old is learning the words. */
async function toM4a(input, output) {
  /* Trim the dead air neural TTS leaves on either end, then a short pad so
     joined fragments ("The lion wants" + "a banana") do not slam together. */
  await run("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", input,
    "-ac", "1",
    "-ar", "24000",
    "-c:a", "aac",
    "-b:a", "48000",
    "-af",
    "silenceremove=start_periods=1:start_threshold=-38dB:start_silence=0.05:detection=peak," +
    "areverse," +
    "silenceremove=start_periods=1:start_threshold=-38dB:start_silence=0.05:detection=peak," +
    "areverse," +
    "apad=pad_dur=0.04",
    output
  ]);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function speak(text, voice, rate, dest, edgeTts) {
  const args = [
    "--voice", voice,
    "--rate", String(rate),
    "--text", text,
    "--write-media", dest
  ];
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await run(edgeTts, args);
      return;
    } catch (err) {
      last = err;
      await sleep(400 * (attempt + 1));
    }
  }
  throw last;
}

/* ------------------------------------------------------------------ main */

const argv = process.argv.slice(2);
function flag(name, fallback) {
  const prefix = "--" + name;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === prefix) return argv[i + 1];
    if (argv[i].startsWith(prefix + "=")) return argv[i].slice(prefix.length + 1);
  }
  return fallback;
}

const langArg = flag("lang", "all");
const langs = langArg === "all" ? Object.keys(LANGS) : [langArg];

for (const lang of langs) {
  if (!LANGS[lang]) throw new Error("unknown --lang " + lang);
  const all = lines(lang);

  if (argv.includes("--list")) {
    for (const [key, text] of all) console.log(lang + "  " + slug(key).padEnd(28) + text);
    console.log(all.size + " " + lang + " lines\n");
    continue;
  }

  const voice = flag("voice", LANGS[lang].voice);
  const rate = flag("rate", LANGS[lang].rate);
  const outDir = path.join(voiceDir, lang);
  await mkdir(outDir, { recursive: true });
  const raw = await recordings(path.join(voiceDir, "raw", lang));
  const clips = {};
  const edgeTts = await findEdgeTts();
  const tmp = path.join(outDir, ".bake.mp3");
  let spoken = 0;
  let recorded = 0;

  try {
    for (const [key, words] of all) {
      const id = slug(key);
      const out = path.join(outDir, id + ".m4a");
      const source = raw.get(id);
      if (source) {
        await toM4a(source, out);
        recorded++;
      } else if (await exists(out) && !argv.includes("--force")) {
        /* ponytail: skip re-encoding existing clips; --force to rebuild all */
      } else {
        await speak(words, voice, rate, tmp, edgeTts);
        await toM4a(tmp, out);
        spoken++;
      }
      clips[key] = id + ".m4a";
    }
  } finally {
    if (await exists(tmp)) await unlink(tmp);
  }

  const index = { voice: recorded ? voice + " + recordings" : voice, lang, clips };
  await writeFile(path.join(outDir, "index.json"), JSON.stringify(index, null, 1) + "\n");
  /* Same data as a script, which also loads when the page is opened from
     disk (file://), where fetch() is blocked. */
  await writeFile(
    path.join(outDir, "index.js"),
    "(window.GGVoice = window.GGVoice || {})[" + JSON.stringify(lang) + "] = " + JSON.stringify(index) + ";\n"
  );

  let bytes = 0;
  for (const name of Object.values(clips)) {
    const sz = (await stat(path.join(outDir, name))).size;
    if (sz < 1500) throw new Error("clip too small: " + lang + "/" + name);
    bytes += sz;
  }

  console.log(
    lang + ": " + all.size + " clips (" + recorded + " recorded, " + spoken + " synthesised), " +
    Math.round(bytes / 1024) + " KB total"
  );
}
