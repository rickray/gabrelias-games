/* Animal Maze — maze generation and path finding, kept apart from the drawing
   so test/animal-maze.test.mjs can check it.

   A maze is { cols, rows, cells }, where cells[i] is a bitmask of the open
   sides of cell i (i = y * cols + x). Mazes are "perfect": exactly one path
   between any two cells, so there is always a way home and no loops. */

(function (global) {
  "use strict";

  var N = 1, E = 2, S = 4, W = 8;
  var DIRS = [
    { bit: N, dx: 0, dy: -1, back: S },
    { bit: E, dx: 1, dy: 0, back: W },
    { bit: S, dx: 0, dy: 1, back: N },
    { bit: W, dx: -1, dy: 0, back: E }
  ];

  /* Recursive backtracker: long winding corridors with real dead ends. */
  function make(cols, rows, rnd) {
    rnd = rnd || Math.random;
    var total = cols * rows;
    var cells = [];
    var seen = [];
    var i;
    for (i = 0; i < total; i++) { cells.push(0); seen.push(false); }
    var stack = [0];
    seen[0] = true;
    while (stack.length) {
      var c = stack[stack.length - 1];
      var x = c % cols, y = (c / cols) | 0;
      var options = [];
      for (i = 0; i < 4; i++) {
        var d = DIRS[i], nx = x + d.dx, ny = y + d.dy;
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx]) options.push(d);
      }
      if (!options.length) { stack.pop(); continue; }
      var pickD = options[(rnd() * options.length) | 0];
      var n = (y + pickD.dy) * cols + (x + pickD.dx);
      cells[c] |= pickD.bit;
      cells[n] |= pickD.back;
      seen[n] = true;
      stack.push(n);
    }
    return { cols: cols, rows: rows, cells: cells };
  }

  function neighbors(m, c) {
    var out = [];
    var x = c % m.cols, y = (c / m.cols) | 0;
    for (var i = 0; i < 4; i++) {
      if (m.cells[c] & DIRS[i].bit) out.push((y + DIRS[i].dy) * m.cols + (x + DIRS[i].dx));
    }
    return out;
  }

  /* Breadth-first distances and parents from one cell. */
  function bfs(m, from) {
    var dist = [], prev = [], i;
    for (i = 0; i < m.cells.length; i++) { dist.push(-1); prev.push(-1); }
    dist[from] = 0;
    var queue = [from], head = 0;
    while (head < queue.length) {
      var c = queue[head++];
      var nb = neighbors(m, c);
      for (i = 0; i < nb.length; i++) {
        if (dist[nb[i]] < 0) {
          dist[nb[i]] = dist[c] + 1;
          prev[nb[i]] = c;
          queue.push(nb[i]);
        }
      }
    }
    return { dist: dist, prev: prev };
  }

  /* Cells from `from` to `to`, both included. */
  function path(m, from, to) {
    var r = bfs(m, from);
    if (r.dist[to] < 0) return null;
    var out = [to];
    while (out[0] !== from) out.unshift(r.prev[out[0]]);
    return out;
  }

  /* The cell furthest from `from` along the maze: the hardest place for home. */
  function farthest(m, from) {
    var dist = bfs(m, from).dist, best = from;
    for (var i = 0; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
    return best;
  }

  function deadEnds(m) {
    var out = [];
    for (var i = 0; i < m.cells.length; i++) if (neighbors(m, i).length === 1) out.push(i);
    return out;
  }

  /* Cells reachable from `from` without crossing any blocked edge {a, b}. */
  function reachableWithout(m, from, blocked) {
    var seen = {}, queue = [from], head = 0, out = [], i, j, nb, c, n, ok;
    seen[from] = true;
    while (head < queue.length) {
      c = queue[head++];
      out.push(c);
      nb = neighbors(m, c);
      for (i = 0; i < nb.length; i++) {
        n = nb[i];
        if (seen[n]) continue;
        ok = true;
        for (j = 0; j < blocked.length; j++) {
          if ((blocked[j].a === c && blocked[j].b === n) || (blocked[j].a === n && blocked[j].b === c)) {
            ok = false;
            break;
          }
        }
        if (ok) {
          seen[n] = true;
          queue.push(n);
        }
      }
    }
    return out;
  }

  /* Place up to `count` sequential (key, door) pairs guaranteed solvable.
     Each door sits on the unique path from start to home; its key sits in
     a cell reachable BEFORE that door (preferring off-path dead ends). */
  function placeKeysAndDoors(m, start, home, count, rnd) {
    rnd = rnd || Math.random;
    if (count <= 0) return [];
    var main = path(m, start, home);
    if (!main || main.length < 4) return [];

    var onMain = {};
    var i;
    for (i = 0; i < main.length; i++) onMain[main[i]] = true;
    var deSet = {};
    var des = deadEnds(m);
    for (i = 0; i < des.length; i++) deSet[des[i]] = true;

    /* Pick evenly spaced door edges along main[1 .. main.length-2] */
    var maxDoors = Math.min(count, Math.floor((main.length - 2) / 2));
    if (maxDoors <= 0) return [];

    var doorEdges = [];
    for (i = 0; i < maxDoors; i++) {
      var idx = Math.floor(((i + 1) / (maxDoors + 1)) * (main.length - 2)) + 1;
      if (idx < 1) idx = 1;
      if (idx > main.length - 2) idx = main.length - 2;
      if (doorEdges.length && idx <= doorEdges[doorEdges.length - 1].idx) {
        idx = doorEdges[doorEdges.length - 1].idx + 1;
      }
      if (idx > main.length - 2) break;
      doorEdges.push({ idx: idx, a: main[idx], b: main[idx + 1] });
    }

    var usedKeys = {};
    usedKeys[start] = true;
    usedKeys[home] = true;
    var pairs = [];
    var prevReach = {};

    for (i = 0; i < doorEdges.length; i++) {
      var edge = doorEdges[i];
      /* Reachable from start when this door (and any later doors) are locked */
      var reach = reachableWithout(m, start, doorEdges.slice(i));

      /* Bucket candidates: prefer new-section off-path dead ends -> new-section off-path -> any off-path -> any reachable */
      var b1 = [], b2 = [], b3 = [], b4 = [];
      for (var r = 0; r < reach.length; r++) {
        var c = reach[r];
        if (usedKeys[c]) continue;
        var isNew = !prevReach[c];
        var offMain = !onMain[c];
        if (isNew && offMain && deSet[c]) b1.push(c);
        else if (isNew && offMain) b2.push(c);
        else if (offMain) b3.push(c);
        else b4.push(c);
      }
      var pool = b1.length ? b1 : b2.length ? b2 : b3.length ? b3 : b4;
      if (!pool.length) break;

      var keyCell = pool[(rnd() * pool.length) | 0];
      usedKeys[keyCell] = true;
      pairs.push({
        colorIndex: i,
        keyCell: keyCell,
        doorA: edge.a,
        doorB: edge.b
      });
      for (r = 0; r < reach.length; r++) prevReach[reach[r]] = true;
    }

    return pairs;
  }

  global.GGMaze = {
    N: N, E: E, S: S, W: W,
    make: make,
    neighbors: neighbors,
    path: path,
    farthest: farthest,
    deadEnds: deadEnds,
    reachableWithout: reachableWithout,
    placeKeysAndDoors: placeKeysAndDoors
  };
})(window);
