/* Web Worker: scores candidate guesses, and builds opener trees, off the UI thread. */
importScripts('core.js', 'pack.js', 'tree.js');

function scoringHooks(d) {
  if (!d || !d.feedbackSource) return null;
  var rules = SolverPack.evalRules(d.feedbackSource);
  var pack = { mode: d.packMode || null, length: d.L, clueLength: d.clueLen || d.L, delimiter: d.delimiter || 'none' };
  if (typeof rules.applyOptions === 'function') rules.applyOptions(pack, {});
  return SolverPack.hooksFromRules(rules, {
    base: d.clueBase,
    clueLen: d.clueLen || d.L,
    greenDigit: d.greenDigit,
    syms: d.syms || [],
    pack: pack,
    ctx: { pack: pack, syms: d.syms || [], clueLen: d.clueLen || d.L, clueBase: d.clueBase },
    correctValues: d.correctValues,
    revealedValues: d.revealedValues
  });
}

self.onmessage = function (e) {
  var d = e.data;
  var hooks = scoringHooks(d);
  if (hooks) d.hooks = hooks;
  if (d.type === 'tree') {
    var tTree = Date.now();
    try {
      var tree = SolverCore.buildOpenerTree(d, function (done, total, nodes) {
        self.postMessage({ type: 'progress', id: d.id, done: done, total: total, nodes: nodes, phase: 'tree' });
      });
      self.postMessage({ type: 'tree', id: d.id, tree: tree, ms: Date.now() - tTree });
    } catch (err) {
      self.postMessage({
        type: 'error',
        id: d.id,
        message: (err && err.message) ? String(err.message) : 'Tree build failed.'
      });
    }
    return;
  }
  var t0 = Date.now();
  var scores = SolverCore.scorePool(d.U, d.L, d.K, d.rule, d.rem, d.pool, d.isCand, function (done, total) {
    self.postMessage({ type: 'progress', id: d.id, done: done, total: total, phase: 'ply' });
  }, d.hooks);
  if (d.mode === 'steps') {
    var s = d.steps || {};
    SolverCore.attachExpectedSteps(scores, d.U, d.L, d.K, d.rule, d.rem, d.pool, {
      guessMode: s.guessMode,
      hard: s.hard,
      dict: s.dict,
      clues: s.clues || [],
      hooks: d.hooks,
      onProgress: function (done, total) {
        self.postMessage({ type: 'progress', id: d.id, done: done, total: total, phase: 'steps' });
      }
    });
    d.stepsAttached = true;
  }
  var finished = SolverCore.finishScores(scores, d, function (done, total) {
    self.postMessage({ type: 'progress', id: d.id, done: done, total: total, phase: 'depth' });
  });
  self.postMessage({
    type: 'result', id: d.id, top: finished.top, scored: scores.length,
    ms: Date.now() - t0, depth: finished.depth
  });
};
