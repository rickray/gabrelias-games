import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const box = { window: {} };
vm.runInNewContext(fs.readFileSync("games/animal-maze/js/maze.js", "utf8"), box);
const M = box.window.GGMaze;

for (const [cols, rows] of [[4, 3], [7, 5], [12, 7], [3, 12]]) {
  for (let trial = 0; trial < 20; trial++) {
    const m = M.make(cols, rows);
    // Walls agree from both sides, and none open off the edge.
    let edges = 0;
    m.cells.forEach((bits, c) => {
      const x = c % cols, y = Math.floor(c / cols);
      if (bits & M.N) assert.ok(y > 0 && m.cells[c - cols] & M.S);
      if (bits & M.S) assert.ok(y < rows - 1 && m.cells[c + cols] & M.N);
      if (bits & M.W) assert.ok(x > 0 && m.cells[c - 1] & M.E);
      if (bits & M.E) { assert.ok(x < cols - 1 && m.cells[c + 1] & M.W); edges++; }
      if (bits & M.S) edges++;
    });
    // Perfect maze: a spanning tree, so every cell is reachable and there are no loops.
    assert.equal(edges, cols * rows - 1);
    const start = 0, home = M.farthest(m, start);
    const p = M.path(m, start, home);
    assert.equal(p[0], start);
    assert.equal(p[p.length - 1], home);
    for (let i = 1; i < p.length; i++) assert.ok(M.neighbors(m, p[i - 1]).includes(p[i]));
    for (let c = 0; c < cols * rows; c++) assert.ok(M.path(m, start, c), "every cell reachable");
    assert.ok(M.deadEnds(m).length >= 1);

    // Keys & doors must be sequentially solvable on every maze.
    const pairs = M.placeKeysAndDoors(m, start, home, cols >= 7 ? 3 : 1);
    assert.ok(pairs.length >= 1, "at least one key/door pair placed");
    const locked = pairs.map((kd) => ({ a: kd.doorA, b: kd.doorB }));
    for (let k = 0; k < pairs.length; k++) {
      const reach = M.reachableWithout(m, start, locked.slice(k));
      assert.ok(reach.includes(pairs[k].keyCell), "key must be reachable before its door");
      assert.ok(!reach.includes(home), "home must be blocked until all doors open");
    }
  }
}
console.log("✓ Animal Maze makes perfect mazes with solvable keys & doors.");
