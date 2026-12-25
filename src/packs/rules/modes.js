// Shared rule-variation scripts for the extra presets.
// The pack's `mode` field selects the feedback, validators, and generators.
// Loaded when a pack sets "rules": "script:rules/modes.js".

exports.feedbackKind = 'custom';

var WORDLE_G = 2, WORDLE_Y = 1, WORDLE_B = 0;

function tokensOf(word) {
  if (!word) return [];
  if (typeof word === 'string') return Array.from(word);
  return word;
}

function joinWord(word, pack) {
  var tokens = tokensOf(word);
  if (pack && pack.delimiter && pack.delimiter !== 'none') return tokens.join(' ');
  return tokens.join('');
}

function modeOf(ctx) {
  return (ctx && ctx.pack && ctx.pack.mode) || '';
}

function patOf(digits, base) {
  var p = 0, m = 1, i;
  for (i = 0; i < digits.length; i++, m *= base) p += digits[i] * m;
  return p;
}

function wordleDigits(guess, secret) {
  var L = guess.length;
  var digits = new Array(L);
  var left = Object.create(null);
  var i, g;
  for (i = 0; i < L; i++) {
    if (guess[i] === secret[i]) digits[i] = WORDLE_G;
    else {
      digits[i] = -1;
      left[secret[i]] = (left[secret[i]] || 0) + 1;
    }
  }
  for (i = 0; i < L; i++) {
    if (digits[i] !== -1) continue;
    g = guess[i];
    if (left[g] > 0) { digits[i] = WORDLE_Y; left[g]--; }
    else digits[i] = WORDLE_B;
  }
  return digits;
}

function simpleTypeDigits(guessTypes, secretTypes) {
  var present = Object.create(null);
  var i;
  for (i = 0; i < secretTypes.length; i++) present[secretTypes[i]] = 1;
  return guessTypes.map(function (t, i) {
    if (t === secretTypes[i]) return WORDLE_G;
    return present[t] ? WORDLE_Y : WORDLE_B;
  });
}

// ----- Purrdle: 5 cats, foods 0-9, leftmost occurrence -----
var PURR_HIDE = 0, PURR_LEFT = 1, PURR_RIGHT = 2, PURR_HIT = 3, PURR_BASE = 4;

function purrdleDigits(guess, secret) {
  var L = guess.length;
  var digits = new Array(L);
  var i, j, food, found;
  for (i = 0; i < L; i++) {
    if (guess[i] === secret[i]) { digits[i] = PURR_HIT; continue; }
    food = secret[i];
    found = -1;
    for (j = 0; j < L; j++) {
      if (guess[j] === food) { found = j; break; }
    }
    if (found < 0) digits[i] = PURR_HIDE;
    else if (found < i) digits[i] = PURR_LEFT;
    else digits[i] = PURR_RIGHT;
  }
  return digits;
}

var purrdleCache = null;
function purrdleAnswers() {
  if (purrdleCache) return purrdleCache;
  var out = [];
  var a, b, c, d, e;
  for (a = 0; a < 10; a++)
    for (b = 0; b < 10; b++)
      for (c = 0; c < 10; c++)
        for (d = 0; d < 10; d++)
          for (e = 0; e < 10; e++)
            out.push('' + a + b + c + d + e);
  purrdleCache = out;
  return out;
}

// ----- Burgerdle -----
var BURGER = [
  { id: 'Bf', type: 'patty' }, { id: 'Ch', type: 'patty' }, { id: 'Vg', type: 'patty' }, { id: 'Fi', type: 'patty' },
  { id: 'Ke', type: 'sauce' }, { id: 'My', type: 'sauce' }, { id: 'Mu', type: 'sauce' }, { id: 'Bs', type: 'sauce' },
  { id: 'Cd', type: 'topping' }, { id: 'Le', type: 'topping' }, { id: 'To', type: 'topping' }, { id: 'Pk', type: 'topping' },
  { id: 'On', type: 'topping' }, { id: 'Ba', type: 'topping' }, { id: 'Ja', type: 'topping' }
];
var BURGER_TYPE = Object.create(null);
BURGER.forEach(function (row) { BURGER_TYPE[row.id] = row.type; });

function burgerTokens(word) {
  if (!word) return [];
  if (typeof word === 'string') return word.trim().split(/[\s,]+/).filter(Boolean);
  return word;
}

function burgerLegalGuess(word) {
  var tokens = burgerTokens(word);
  var i, t, hasP = false, hasS = false;
  if (tokens.length !== 5) return false;
  for (i = 0; i < 5; i++) {
    t = BURGER_TYPE[tokens[i]];
    if (!t) return false;
    if (t === 'patty') hasP = true;
    if (t === 'sauce') hasS = true;
  }
  return hasP && hasS;
}

function burgerLegalAnswer(word) {
  if (!burgerLegalGuess(word)) return false;
  var tokens = burgerTokens(word);
  var seen = Object.create(null);
  var i, t;
  for (i = 0; i < 5; i++) {
    t = tokens[i];
    if (BURGER_TYPE[t] !== 'topping') continue;
    if (seen[t]) return false;
    seen[t] = 1;
  }
  return true;
}

var burgerGuessCache = null;
var burgerAnswerCache = null;
function burgerCombos(answerOnly) {
  if (answerOnly && burgerAnswerCache) return burgerAnswerCache;
  if (!answerOnly && burgerGuessCache) return burgerGuessCache;
  var ids = BURGER.map(function (r) { return r.id; });
  var out = [];
  var i0, i1, i2, i3, i4, word;
  for (i0 = 0; i0 < 15; i0++)
    for (i1 = 0; i1 < 15; i1++)
      for (i2 = 0; i2 < 15; i2++)
        for (i3 = 0; i3 < 15; i3++)
          for (i4 = 0; i4 < 15; i4++) {
            word = [ids[i0], ids[i1], ids[i2], ids[i3], ids[i4]];
            if (answerOnly ? burgerLegalAnswer(word) : burgerLegalGuess(word)) out.push(word.join(' '));
          }
  if (answerOnly) burgerAnswerCache = out;
  else burgerGuessCache = out;
  return out;
}

function burgerIngredientDigits(guess, secret) {
  return wordleDigits(burgerTokens(guess), burgerTokens(secret));
}

function burgerTypeDigits(guess, secret) {
  var g = burgerTokens(guess).map(function (id) { return BURGER_TYPE[id]; });
  var s = burgerTokens(secret).map(function (id) { return BURGER_TYPE[id]; });
  return simpleTypeDigits(g, s);
}

// ----- Wordle Peaks -----
function peaksDigits(guess, secret) {
  var g = tokensOf(guess), s = tokensOf(secret);
  var digits = [], i;
  for (i = 0; i < g.length; i++) {
    if (g[i] === s[i]) digits.push(2);
    else if (g[i] < s[i]) digits.push(1); // answer is later
    else digits.push(0); // answer is earlier
  }
  return digits;
}

// ----- Primel -----
function isPrime(n) {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  var r = Math.floor(Math.sqrt(n)), f;
  for (f = 3; f <= r; f += 2) if (n % f === 0) return false;
  return true;
}

var primeCache = null;
function primelList() {
  if (primeCache) return primeCache;
  var out = [], n;
  for (n = 10007; n <= 99991; n++) if (isPrime(n)) out.push(String(n));
  primeCache = out;
  return out;
}

function primelOk(word) {
  var s = joinWord(word);
  if (!/^[0-9]{5}$/.test(s)) return false;
  return isPrime(Number(s));
}

// ----- Nerdle -----
var NERDLE_DIGS = { '0': 1, '1': 1, '2': 1, '3': 1, '4': 1, '5': 1, '6': 1, '7': 1, '8': 1, '9': 1 };
var NERDLE_OPS = { '+': 1, '-': 1, '*': 1, '/': 1 };

function nerdleTokenize(lhs) {
  var tokens = [], i = 0, n = lhs.length, j, num;
  if (!n) return null;
  while (i < n) {
    if (NERDLE_DIGS[lhs.charAt(i)]) {
      j = i;
      while (j < n && NERDLE_DIGS[lhs.charAt(j)]) j++;
      num = lhs.slice(i, j);
      if (num.length > 1 && num.charAt(0) === '0') return null;
      if (num === '0') return null;
      tokens.push({ t: 'n', v: Number(num) });
      i = j;
    } else if (NERDLE_OPS[lhs.charAt(i)]) {
      if (!tokens.length || tokens[tokens.length - 1].t === 'o') return null;
      tokens.push({ t: 'o', v: lhs.charAt(i) });
      i++;
    } else return null;
  }
  if (!tokens.length || tokens[tokens.length - 1].t === 'o') return null;
  return tokens;
}

function nerdleEval(tokens) {
  var nums = [tokens[0].v], ops = [], i, op, num;
  for (i = 1; i < tokens.length; i++) {
    if (tokens[i].t === 'o') ops.push(tokens[i].v);
    else nums.push(tokens[i].v);
  }
  var nn = [nums[0]], oo = [];
  for (i = 0; i < ops.length; i++) {
    op = ops[i];
    num = nums[i + 1];
    if (op === '*') nn[nn.length - 1] *= num;
    else if (op === '/') {
      if (num === 0) return null;
      nn[nn.length - 1] /= num;
    } else {
      oo.push(op);
      nn.push(num);
    }
  }
  var acc = nn[0];
  for (i = 0; i < oo.length; i++) acc = oo[i] === '+' ? acc + nn[i + 1] : acc - nn[i + 1];
  return acc;
}

function nerdleOk(word) {
  var s = joinWord(word);
  var parts, lhs, rhs, tokens, val, rounded;
  if (s.length !== 8) return false;
  if (s.indexOf('-0') >= 0) return false;
  parts = s.split('=');
  if (parts.length !== 2) return false;
  lhs = parts[0];
  rhs = parts[1];
  if (!rhs || !/^[0-9]+$/.test(rhs)) return false;
  if (rhs.length > 1 && rhs.charAt(0) === '0') return false;
  tokens = nerdleTokenize(lhs);
  if (!tokens) return false;
  val = nerdleEval(tokens);
  if (val == null || !isFinite(val)) return false;
  rounded = Math.round(val);
  if (Math.abs(val - rounded) > 1e-9) return false;
  if (rounded < 0) return false;
  return rounded === Number(rhs);
}

var nerdleCache = null;
function nerdleList() {
  if (nerdleCache) return nerdleCache;
  var alph = '0123456789+-*/';
  var out = [];
  var lhsLen, rhsLen, lhsN, a, x, i, lhs, tokens, val, rounded, rhs, s;
  for (lhsLen = 1; lhsLen <= 6; lhsLen++) {
    rhsLen = 7 - lhsLen;
    lhsN = Math.pow(14, lhsLen);
    for (a = 0; a < lhsN; a++) {
      x = a;
      lhs = '';
      for (i = 0; i < lhsLen; i++) { lhs = alph.charAt(x % 14) + lhs; x = Math.floor(x / 14); }
      if (!NERDLE_DIGS[lhs.charAt(0)] || !NERDLE_DIGS[lhs.charAt(lhs.length - 1)]) continue;
      s = lhs + '=';
      tokens = nerdleTokenize(lhs);
      if (!tokens) continue;
      val = nerdleEval(tokens);
      if (val == null || !isFinite(val)) continue;
      rounded = Math.round(val);
      if (Math.abs(val - rounded) > 1e-9 || rounded < 0) continue;
      rhs = String(rounded);
      if (rhs.length !== rhsLen) continue;
      s = lhs + '=' + rhs;
      if (nerdleOk(s)) out.push(s);
    }
  }
  nerdleCache = out;
  return out;
}

function hammingOne(truePat, cluePat, clueLen, base) {
  var diffs = 0, i;
  for (i = 0; i < clueLen; i++) {
    if ((truePat % base) !== (cluePat % base)) diffs++;
    truePat = Math.floor(truePat / base);
    cluePat = Math.floor(cluePat / base);
  }
  return diffs === 1;
}

function feedbackFromDigits(digits, base) {
  return { shape: 'perSlot', digits: digits, pat: patOf(digits, base) };
}

function currentMode(ctx) {
  return modeOf(ctx);
}

exports.generateSolutions = function (ctx) {
  var mode = currentMode(ctx);
  if (mode === 'purrdle') return purrdleAnswers().slice();
  if (mode === 'burgerdle-types' || mode === 'burgerdle-colors') return burgerCombos(true).slice();
  if (mode === 'primel') return primelList().slice();
  if (mode === 'nerdle') return nerdleList().slice();
  return [];
};

exports.generateGuesses = function (ctx) {
  var mode = currentMode(ctx);
  if (mode === 'purrdle') return purrdleAnswers().slice();
  if (mode === 'burgerdle-types' || mode === 'burgerdle-colors') return burgerCombos(false).slice();
  if (mode === 'primel') return primelList().slice();
  if (mode === 'nerdle') return nerdleList().slice();
  return [];
};

exports.validGuess = function (word, ctx) {
  var mode = currentMode(ctx);
  if (mode === 'purrdle') return ctx.structural(word);
  if (mode === 'burgerdle-types' || mode === 'burgerdle-colors') return burgerLegalGuess(word);
  if (mode === 'primel') return primelOk(word);
  if (mode === 'nerdle') return nerdleOk(word);
  if (mode === 'peaks' || mode === 'fibble') return ctx.structural(word) && ctx.inLists(word);
  return ctx.structural(word) && ctx.inLists(word);
};

exports.validSolution = function (word, ctx) {
  var mode = currentMode(ctx);
  if (mode === 'purrdle') return ctx.structural(word);
  if (mode === 'burgerdle-types' || mode === 'burgerdle-colors') return burgerLegalAnswer(word);
  if (mode === 'primel') return primelOk(word);
  if (mode === 'nerdle') return nerdleOk(word);
  if (mode === 'peaks' || mode === 'fibble') return ctx.structural(word) && ctx.inLists(word);
  return ctx.structural(word) && ctx.inLists(word);
};

exports.feedback = function (guess, secret, ctx) {
  var mode = currentMode(ctx);
  var g = tokensOf(guess), s = tokensOf(secret), digits;
  if (mode === 'purrdle') return feedbackFromDigits(purrdleDigits(g, s), PURR_BASE);
  if (mode === 'peaks') return feedbackFromDigits(peaksDigits(g, s), 3);
  if (mode === 'burgerdle-colors') return feedbackFromDigits(burgerIngredientDigits(guess, secret), 3);
  if (mode === 'burgerdle-types') {
    digits = burgerIngredientDigits(guess, secret).concat(burgerTypeDigits(guess, secret));
    return feedbackFromDigits(digits, 3);
  }
  digits = wordleDigits(g, s);
  return feedbackFromDigits(digits, 3);
};

exports.feedbackIds = function (g, go, a, ao, L, ctx) {
  var mode = currentMode(ctx);
  var i, j, found, p = 0, m = 1, digits, gs, ss;
  if (mode === 'purrdle') {
    for (i = 0; i < L; i++) {
      gs = g[go + i];
      ss = a[ao + i];
      if (gs === ss) p += PURR_HIT * m;
      else {
        found = -1;
        for (j = 0; j < L; j++) if (g[go + j] === ss) { found = j; break; }
        if (found < 0) p += PURR_HIDE * m;
        else if (found < i) p += PURR_LEFT * m;
        else p += PURR_RIGHT * m;
      }
      m *= PURR_BASE;
    }
    return p;
  }
  if (mode === 'burgerdle-colors' || mode === 'burgerdle-types') {
    return burgerFeedbackIds(g, go, a, ao, L, ctx, mode === 'burgerdle-types');
  }
  var guess = [], secret = [];
  var syms = ctx && ctx.syms;
  for (i = 0; i < L; i++) {
    guess.push(syms ? syms[g[go + i]] : String(g[go + i]));
    secret.push(syms ? syms[a[ao + i]] : String(a[ao + i]));
  }
  digits = exports.feedback(guess, secret, ctx).digits;
  for (i = 0; i < digits.length; i++, m *= 3) p += digits[i] * m;
  return p;
};

var BURGER_TYPE_ID = { patty: 0, sauce: 1, topping: 2 };
var burgerTypeBySym = null;
function burgerTypesFor(ctx) {
  if (burgerTypeBySym && burgerTypeBySym.syms === (ctx && ctx.syms)) return burgerTypeBySym;
  var map = [];
  var syms = (ctx && ctx.syms) || [];
  var i, t;
  for (i = 0; i < syms.length; i++) {
    t = BURGER_TYPE[syms[i]];
    map[i] = t ? BURGER_TYPE_ID[t] : -1;
  }
  burgerTypeBySym = map;
  burgerTypeBySym.syms = ctx && ctx.syms;
  return map;
}

var BURGER_LEFT = new Int16Array(64);
var BURGER_USED = new Int16Array(8);
var BURGER_MARK = new Int16Array(8);

function burgerFeedbackIds(g, go, a, ao, L, ctx, withTypes) {
  var n = 0, i, gs, ss, p = 0, m = 1;
  for (i = 0; i < L; i++) {
    ss = a[ao + i];
    if (BURGER_LEFT[ss] === 0) BURGER_USED[n++] = ss;
    if (g[go + i] === ss) BURGER_MARK[i] = 2;
    else {
      BURGER_MARK[i] = -1;
      BURGER_LEFT[ss]++;
    }
  }
  for (i = 0; i < L; i++) {
    if (BURGER_MARK[i] !== -1) continue;
    gs = g[go + i];
    if (BURGER_LEFT[gs] > 0) { BURGER_MARK[i] = 1; BURGER_LEFT[gs]--; }
    else BURGER_MARK[i] = 0;
  }
  for (i = 0; i < L; i++, m *= 3) p += BURGER_MARK[i] * m;
  if (withTypes) {
    var types = burgerTypesFor(ctx);
    var present0 = 0, present1 = 0, present2 = 0, gt, st;
    for (i = 0; i < L; i++) {
      st = types[a[ao + i]];
      if (st === 0) present0 = 1;
      else if (st === 1) present1 = 1;
      else if (st === 2) present2 = 1;
    }
    for (i = 0; i < L; i++, m *= 3) {
      gt = types[g[go + i]];
      st = types[a[ao + i]];
      if (gt === st) p += 2 * m;
      else if ((gt === 0 && present0) || (gt === 1 && present1) || (gt === 2 && present2)) p += m;
    }
  }
  for (i = 0; i < n; i++) BURGER_LEFT[BURGER_USED[i]] = 0;
  return p;
}

exports.lieExact = false;

exports.matches = function (truePat, cluePat, clue, ctx) {
  if (currentMode(ctx) !== 'fibble') return truePat === cluePat;
  var clueLen = (ctx && ctx.clueLen) || (ctx && ctx.pack && (ctx.pack.clueLength || ctx.pack.length)) || 5;
  var base = (ctx && ctx.clueBase) || 3;
  return hammingOne(truePat, cluePat, clueLen, base);
};

exports.consistent = function (guess, clue, secret, ctx) {
  var fb = exports.feedback(guess, secret, ctx);
  var pat = ctx && ctx.cluePattern ? ctx.cluePattern(clue) : (clue && clue.pat);
  if (currentMode(ctx) === 'fibble') {
    var clueLen = (ctx.pack && (ctx.pack.clueLength || ctx.pack.length)) || 5;
    return hammingOne(fb.pat, pat, clueLen, 3);
  }
  return fb.pat === pat;
};

exports.applyOptions = function (pack) {
  if (pack && pack.mode === 'fibble') exports.lieExact = true;
  else exports.lieExact = false;
  return pack;
};

// Test helpers
exports._purrdleDigits = purrdleDigits;
exports._burgerLegalGuess = burgerLegalGuess;
exports._burgerLegalAnswer = burgerLegalAnswer;
exports._nerdleOk = nerdleOk;
exports._primelList = primelList;
exports._nerdleList = nerdleList;
exports._burgerCounts = function () {
  return { guesses: burgerCombos(false).length, answers: burgerCombos(true).length };
};
