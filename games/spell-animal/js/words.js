/* Spell the Animal — the words, per language, keyed by animal id. Spanish
   leaves out names with accents (león, búho, pingüino) so every tile is a
   plain A to Z letter with a baked clip. tools/verify-games.mjs checks these
   against the animal list and the Spanish names. */
(function (global) {
  "use strict";
  global.GGSpellWords = {
    en: {
      cat: "CAT", pig: "PIG", bee: "BEE", owl: "OWL",
      duck: "DUCK", frog: "FROG", fish: "FISH", lion: "LION",
      panda: "PANDA", bunny: "BUNNY", monkey: "MONKEY", turtle: "TURTLE",
      penguin: "PENGUIN", giraffe: "GIRAFFE", elephant: "ELEPHANT", butterfly: "BUTTERFLY"
    },
    es: {
      fish: "PEZ", duck: "PATO", cat: "GATO", monkey: "MONO", frog: "RANA",
      bee: "ABEJA", panda: "PANDA", giraffe: "JIRAFA", turtle: "TORTUGA",
      pig: "CERDITO", elephant: "ELEFANTE", butterfly: "MARIPOSA", bunny: "CONEJITO"
    }
  };
})(window);
