'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const Pack = require(path.join(root, 'src/pack.js'));
const Engine = require(path.join(root, 'src/engine.js'));
require(path.join(root, 'src/core.js'));

const source = fs.readFileSync(path.join(root, 'src/packs/rules/modes.js'), 'utf8');
const rules = Pack.evalRules(source);

function loadPack(file, variantId, lists) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/packs', file), 'utf8'));
  const variant = (manifest.variants || []).filter(function (v) { return v.id === variantId; })[0] || manifest.variants[0];
  const pack = Pack.normalize(manifest, variant);
  pack.rulesImpl = Pack.evalRules(source);
  return Engine.create(pack, lists || { answers: '', guesses: '' });
}

function digits(eng, guess, secret) {
  return eng.feedbackDigits(guess, secret);
}

// ----- Purrdle -----
const purr = loadPack('purrdle.json', 'purrdle');
assert.strictEqual(purr.nKnown, 100000);
assert.strictEqual(purr.theoreticalIdx.length, 100000);
assert.strictEqual(purr.guessIdx.length, 100000);
assert.deepStrictEqual(digits(purr, '01234', '01234'), [3, 3, 3, 3, 3]);
assert.deepStrictEqual(digits(purr, '11111', '22222'), [0, 0, 0, 0, 0]);
// Favourite 2 is missing.
assert.deepStrictEqual(digits(purr, '01345', '22222'), [0, 0, 0, 0, 0]);
// Leftmost 7 is at index 1. Cat 0 looks right; cats 2-4 look left; cat 1 is correct.
assert.deepStrictEqual(digits(purr, '57575', '77777'), [2, 3, 1, 3, 1]);
// Leftmost occurrence wins even when a closer copy sits further right.
assert.deepStrictEqual(digits(purr, '70107', '77777'), [3, 1, 1, 1, 3]);
assert.deepStrictEqual(rules._purrdleDigits(['7', '0', '1', '0', '7'], ['7', '7', '7', '7', '7']), [3, 1, 1, 1, 3]);
// Cat 1 wants 7; leftmost 7 is index 0, so it looks left even though another 7 is at index 4.
assert.deepStrictEqual(digits(purr, '70107', '17777'), [2, 1, 1, 1, 3]);

const purrClue = purr.makeClue('57575', [2, 3, 1, 3, 1]);
const purrParts = purr.partition([purrClue]);
assert.ok(purrParts.known.indexOf(purr.keyIdx.get('77777')) >= 0);
assert.ok(purrParts.known.indexOf(purr.keyIdx.get('57575')) < 0);
assert.ok(purrParts.known.length < 100000);

// ----- Burgerdle -----
const burgerT = loadPack('burgerdle.json', 'burgerdle-types');
const burgerC = loadPack('burgerdle.json', 'burgerdle-colors');
assert.strictEqual(burgerC.guessIdx.length, 454080);
assert.strictEqual(burgerT.guessIdx.length, 454080);
assert.strictEqual(rules._burgerCounts().guesses, 454080);
assert.strictEqual(burgerC.nKnown, rules._burgerCounts().answers);
assert.strictEqual(burgerT.nKnown, burgerC.nKnown);
assert.ok(burgerC.nKnown > 200000);
assert.strictEqual(rules._burgerLegalGuess(['Bf', 'Ke', 'Cd', 'Le', 'To']), true);
assert.strictEqual(rules._burgerLegalGuess(['Cd', 'Le', 'To', 'Pk', 'On']), false);
assert.strictEqual(rules._burgerLegalAnswer(['Bf', 'Ke', 'Cd', 'Cd', 'To']), false);
assert.strictEqual(rules._burgerLegalAnswer(['Bf', 'Bf', 'Ke', 'Ke', 'Cd']), true);

// Wordle duplicate handling on ingredients: two Bf in the guess, one in the answer.
assert.deepStrictEqual(
  digits(burgerC, 'Bf Bf Ke Cd Le', 'Bf Ch Ke To Pk').slice(0, 5),
  [2, 0, 2, 0, 0]
);
assert.strictEqual(
  burgerC.feedbackPat(burgerC.encode('Bf Bf Ke Cd Le').ids, burgerC.keyIdx.get('Bf Ch Ke To Pk')),
  Pack.digitsToPat([2, 0, 2, 0, 0], 3)
);
// Type clues ignore copy counts: second beef is still a patty that appears in the answer.
const typeDigits = digits(burgerT, 'Bf Bf Ke Cd Le', 'My To Pk Ch Bf');
assert.strictEqual(typeDigits.length, 10);
// Guess types P P S T T vs secret S T T P P: sauce/topping/patty all appear, none of these slots match.
assert.deepStrictEqual(typeDigits.slice(5), [1, 1, 1, 1, 1]);

const typeParts = burgerT.partition([burgerT.makeClue('Bf Ke Cd Le To', burgerT.feedbackDigits('Bf Ke Cd Le To', 'Ch My To Pk On'))]);
assert.ok(typeParts.known.indexOf(burgerT.keyIdx.get('Ch My To Pk On')) >= 0);
assert.ok(typeParts.known.indexOf(burgerT.keyIdx.get('Bf Ke Cd Le To')) < 0);

// ----- Peaks -----
const peaks = loadPack('peaks.json', 'wordle-peaks', {
  answers: fs.readFileSync(path.join(root, 'src/packs/wordle-original-answers.txt'), 'utf8'),
  guesses: fs.readFileSync(path.join(root, 'src/packs/wordle-original-guesses.txt'), 'utf8')
});
assert.strictEqual(peaks.nKnown, 2315);
assert.deepStrictEqual(digits(peaks, 'slate', 'slate'), [2, 2, 2, 2, 2]);
// s>c, l<r, a< a? slate vs crane: s>c earlier(0), l<r later(1), a=a correct(2), t>n earlier(0), e=e correct(2)
assert.deepStrictEqual(digits(peaks, 'slate', 'crane'), [0, 1, 2, 0, 2]);
const peakClue = peaks.makeClue('slate', [0, 1, 2, 0, 2]);
const peakParts = peaks.partition([peakClue]);
assert.ok(peakParts.known.indexOf(peaks.keyIdx.get('crane')) >= 0);
assert.ok(peakParts.known.indexOf(peaks.keyIdx.get('slate')) < 0);

// ----- Primel -----
const primel = loadPack('primel.json', 'primel');
assert.strictEqual(primel.nKnown, 8363);
assert.strictEqual(primel.guessIdx.length, 8363);
assert.strictEqual(rules._primelList()[0], '10007');
assert.strictEqual(rules._primelList()[rules._primelList().length - 1], '99991');
assert.strictEqual(rules.validGuess(['1', '0', '0', '0', '0'], primel), false);
assert.strictEqual(rules.validGuess(['1', '0', '0', '0', '7'], primel), true);
assert.deepStrictEqual(digits(primel, '10111', '11351'), [2, 0, 1, 0, 2]);

// ----- Nerdle -----
const nerdle = loadPack('nerdle.json', 'nerdle');
assert.strictEqual(nerdle.nKnown, 17723);
assert.strictEqual(rules._nerdleOk('12+35=47'), true);
assert.strictEqual(rules._nerdleOk('3+2*4=11'), true);
assert.strictEqual(rules._nerdleOk('3+2*4=20'), false);
assert.strictEqual(rules._nerdleOk('5/2*4=10'), true);
assert.strictEqual(rules._nerdleOk('01+2+3=6'), false);
assert.strictEqual(rules._nerdleOk('0+12+3=15'), false);
assert.strictEqual(rules._nerdleOk('8-8+1=-1'), false);
assert.strictEqual(rules._nerdleOk('11-2-9=0'), true);
assert.deepStrictEqual(digits(nerdle, '12+35=47', '12+35=47'), [2, 2, 2, 2, 2, 2, 2, 2]);
assert.deepStrictEqual(digits(nerdle, '12+35=47', '48-36=12').length, 8);

// ----- Fibble -----
const fibble = loadPack('fibble.json', 'fibble', {
  answers: 'crane\nslate\ntrace\ncigar\nrebut\n',
  guesses: 'crane\nslate\ntrace\ncigar\nrebut\nsissy\n'
});
assert.strictEqual(fibble.pack.mode, 'fibble');
assert.ok(fibble.scoringHooks && fibble.scoringHooks.lieExact);
const truth = fibble.feedbackDigits('slate', 'crane');
assert.deepStrictEqual(truth, [0, 0, 2, 0, 2]);
// A truthful row is not a legal Fibble clue: exactly one tile must lie.
assert.strictEqual(fibble.clueFits(fibble.keyIdx.get('crane'), fibble.makeClue('slate', truth)), false);
const oneLie = truth.slice();
oneLie[0] = 2; // first tile lies green
assert.strictEqual(fibble.clueFits(fibble.keyIdx.get('crane'), fibble.makeClue('slate', oneLie)), true);
const twoLies = oneLie.slice();
twoLies[1] = 2;
assert.strictEqual(fibble.clueFits(fibble.keyIdx.get('crane'), fibble.makeClue('slate', twoLies)), false);
const fibParts = fibble.partition([fibble.makeClue('slate', oneLie)]);
assert.ok(fibParts.known.indexOf(fibble.keyIdx.get('crane')) >= 0);

const fibFull = loadPack('fibble.json', 'fibble', {
  answers: fs.readFileSync(path.join(root, 'src/packs/wordle-original-answers.txt'), 'utf8'),
  guesses: fs.readFileSync(path.join(root, 'src/packs/wordle-original-guesses.txt'), 'utf8')
});
assert.strictEqual(fibFull.nKnown, 2315);

console.log('ok modes', {
  purrdle: purr.nKnown,
  burgerGuesses: burgerC.guessIdx.length,
  burgerAnswers: burgerC.nKnown,
  primel: primel.nKnown,
  nerdle: nerdle.nKnown,
  peaks: peaks.nKnown,
  fibble: fibFull.nKnown
});
