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

  global.GGMaze = {
    N: N, E: E, S: S, W: W,
    make: make,
    neighbors: neighbors,
    path: path,
    farthest: farthest,
    deadEnds: deadEnds
  };
})(window);
