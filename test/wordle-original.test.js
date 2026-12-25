'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const Core = require(path.join(root, 'src/core.js'));
require(path.join(root, 'src/tree.js'));
const Pack = require(path.join(root, 'src/pack.js'));
const Engine = require(path.join(root, 'src/engine.js'));

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('ok', name);
}

function wordsOf(file) {
  return fs.readFileSync(path.join(root, 'src/packs', file), 'utf8').split(/\n/).filter(Boolean);
}

function sha256(words) {
  return crypto.createHash('sha256').update(words.join('\n') + '\n').digest('hex');
}

const ANSWERS_SHA256 = 'f40e47975cf360ff9febe7d49c8e285054d8fa3fb9644cea575922060951d6ee';
const GUESSES_SHA256 = 'feacc549249b5dcb43e2799fbbcda14ebc33d55904fb15d043779104e60c1579';
const OPENERS = ['slate', 'tarps', 'crane', 'cramp', 'trace', 'stare', 'crate', 'raise', 'alert', 'later'];

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/packs/wordle-original.json'), 'utf8'));
const answers = wordsOf('wordle-original-answers.txt');
const guesses = wordsOf('wordle-original-guesses.txt');

check('original answer list is the canonical 2,315 unique 5-letter words', function () {
  assert.strictEqual(answers.length, 2315);
  assert.strictEqual(new Set(answers).size, 2315);
  answers.forEach(function (w) {
    assert.ok(/^[a-z]{5}$/.test(w), w);
  });
  assert.deepStrictEqual(answers, answers.slice().sort());
  assert.strictEqual(sha256(answers), ANSWERS_SHA256);
  assert.ok(answers.indexOf('cigar') >= 0);
  assert.ok(answers.indexOf('shave') >= 0);
  assert.ok(answers.indexOf('aback') >= 0);
  assert.ok(answers.indexOf('zonal') >= 0);
  assert.strictEqual(answers.indexOf('aahed'), -1);
  assert.strictEqual(answers.indexOf('tarps'), -1);
});

check('original guess dictionary is the 12,972 allowed words and includes every answer', function () {
  assert.strictEqual(guesses.length, 12972);
  assert.strictEqual(new Set(guesses).size, 12972);
  guesses.forEach(function (w) {
    assert.ok(/^[a-z]{5}$/.test(w), w);
  });
  assert.deepStrictEqual(guesses, guesses.slice().sort());
  assert.strictEqual(sha256(guesses), GUESSES_SHA256);
  const guessSet = new Set(guesses);
  answers.forEach(function (w) {
    assert.ok(guessSet.has(w), w);
  });
  assert.ok(guessSet.has('aahed'));
  assert.ok(guessSet.has('tarps'));
  assert.ok(guessSet.has('zymic'));
  assert.strictEqual(guesses.length - answers.length, 10657);
});

check('original pack JSON matches the English Wordle shape', function () {
  assert.strictEqual(manifest.id, 'wordle-original');
  assert.strictEqual(manifest.rules, 'builtin:wordle');
  assert.strictEqual(manifest.pools.theoretical, 'guessList');
  assert.deepStrictEqual(manifest.openers, OPENERS);
  assert.strictEqual(manifest.variants.length, 1);
  assert.strictEqual(manifest.variants[0].knownSolutions, 'wordle-original-answers.txt');
  assert.strictEqual(manifest.variants[0].guessList, 'wordle-original-guesses.txt');
  const valid = Pack.validateManifest(manifest);
  assert.strictEqual(valid.ok, true, JSON.stringify(valid.errors));
});

check('original pack loads into the solver with every answer and guess', function () {
  const pack = Pack.normalize(manifest, manifest.variants[0]);
  assert.deepStrictEqual(pack.openers, OPENERS);
  const eng = Engine.create(pack, {
    answers: answers.join('\n'),
    guesses: guesses.join('\n')
  });
  assert.strictEqual(eng.nKnown, 2315);
  assert.strictEqual(eng.nWords, 12972);
  assert.strictEqual(eng.guessIdx.length, 12972);
  assert.strictEqual(eng.theoreticalIdx.length, 12972);
  assert.strictEqual(eng.dup, 2315);
  assert.strictEqual(eng.rej, 0);
  assert.ok(eng.flags.every(function (f) { return !f.known || f.theoretical; }));
  OPENERS.forEach(function (w) {
    assert.ok(eng.keyIdx.has(w), w);
    assert.strictEqual(eng.flags[eng.keyIdx.get(w)].guess, true);
  });
  assert.strictEqual(eng.flags[eng.keyIdx.get('tarps')].known, false);
  assert.strictEqual(eng.flags[eng.keyIdx.get('slate')].known, true);
  assert.deepStrictEqual(eng.feedbackDigits('slate', 'crane'), [0, 0, 2, 0, 2]);

  const clue = eng.makeClue('slate', [0, 0, 2, 0, 2]);
  const parts = eng.partition([clue]);
  assert.ok(parts.known.length < 2315);
  assert.ok(parts.known.indexOf(eng.keyIdx.get('crane')) >= 0);
  assert.ok(parts.known.indexOf(eng.keyIdx.get('slate')) < 0);
  assert.ok(parts.theoretical.length > parts.known.length);

  const dict = eng.buildPool({
    guessMode: 'dictionary', valid: 'both', hard: 'off', ansOnly: false,
    remaining: parts.known, clues: [clue], max: 20000
  });
  assert.strictEqual(dict.pool.length, 12972);

  const answersOnly = eng.buildPool({
    guessMode: 'answersOnly', valid: 'both', hard: 'off', ansOnly: true,
    remaining: parts.known, clues: [clue], max: 20000
  });
  assert.strictEqual(answersOnly.pool.length, parts.known.length);

  const listedOnly = eng.buildPool({
    guessMode: 'dictionary', valid: 'answers', hard: 'off', ansOnly: false,
    remaining: parts.known, clues: [clue], max: 20000
  });
  assert.strictEqual(listedOnly.pool.length, 2315);

  const hard = eng.buildPool({
    guessMode: 'hard', valid: 'both', hard: 'off', ansOnly: false,
    remaining: parts.known, clues: [clue], max: 20000
  });
  assert.ok(hard.pool.length > 0 && hard.pool.length < 12972);
  hard.pool.forEach(function (idx) {
    assert.ok(eng.consistentAllIndex(idx, [clue]));
  });

  const anyMode = eng.buildPool({
    guessMode: 'any', valid: 'any', hard: 'off', ansOnly: false,
    remaining: parts.known, clues: [clue], max: 20000
  });
  assert.strictEqual(anyMode.pool.length, 12972);
  assert.strictEqual(eng.validityNote('zzzzz', { guessMode: 'any', valid: 'any' }), '');
  assert.ok(eng.validityNote('zzzzz', { guessMode: 'dictionary', valid: 'both' }));
  assert.strictEqual(eng.encode('aahed').key, 'aahed');
  assert.ok(eng.rules.validGuess(Pack.parseWord('aahed', pack), eng));
  assert.ok(!eng.flags[eng.keyIdx.get('aahed')].known);
});

check('original pack can build an opener tree on a narrowed answer list', function () {
  const pack = Pack.normalize(manifest, manifest.variants[0]);
  const eng = Engine.create(pack, {
    answers: answers.join('\n'),
    guesses: guesses.join('\n')
  });
  const clue = eng.makeClue('slate', [2, 2, 2, 2, 2]);
  const parts = eng.partition([clue]);
  assert.deepStrictEqual(parts.known.map(function (i) { return eng.keys[i]; }), ['slate']);

  const graySlate = eng.makeClue('slate', [0, 0, 0, 0, 0]);
  const grayCorny = eng.makeClue('corny', [0, 0, 0, 0, 0]);
  const narrowed = eng.partition([graySlate, grayCorny]);
  assert.ok(narrowed.known.length > 1 && narrowed.known.length < 40);

  const enc = eng.encode('crane');
  const tree = Core.buildOpenerTree({
    U: eng.U,
    L: 5,
    K: eng.syms.length,
    rule: eng.feedbackRule,
    rem: narrowed.known,
    guessIdx: eng.guessIdx,
    clues: [
      { ids: graySlate.ids, pat: graySlate.pat, digits: graySlate.digits },
      { ids: grayCorny.ids, pat: grayCorny.pat, digits: grayCorny.digits }
    ],
    hard: 'off',
    guessMode: 'dictionary',
    opener: eng.keyIdx.get('crane'),
    openerIds: enc.ids,
    budget: 6,
    policy: 'worst',
    limits: { timeCapMs: 8000 }
  });
  assert.strictEqual(tree.depths.length, narrowed.known.length);
  assert.ok(tree.summary.maxDepth >= 1);
  assert.ok(tree.summary.playedOut);
});

check('original pack sits in the menu after the live WordleBot default', function () {
  const app = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');
  const nytAt = app.indexOf("id: 'nyt'");
  const originalAt = app.indexOf("id: 'original'");
  const enAt = app.indexOf("id: 'en5'");
  assert.ok(nytAt > 0 && originalAt > nytAt && enAt > originalAt);
  assert.ok(app.indexOf("var packId = 'nyt'") !== -1);
  assert.ok(app.indexOf("manifest: 'packs/wordle-original.json'") !== -1);
  assert.ok(app.indexOf("variant: 'wordle-original'") !== -1);
});

console.log(passed + ' passed');
