// Tongue twisters (Practice > Twisters): pace, the vowel and hiss readings, and the demo voice at each pace.
// node test/twister.test.js
const D = require('../src/dsp.js'), S = require('../src/synth.js');
const data = require('../data/twisters.json').map(x => ({ ...x, kind: 'twister' })), idx = D.pronIndex(require('../data/pron.json'));
let fails = 0;
const check = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };
const R = Math.round, fs = 48000, vowelsOf = (w) => D.wordVowelSeq(w, idx);
const byId = (id) => data.find(x => x.id === id);
function run(def, x) {
  const an = new D.Analyzer(fs), hop = Math.round(fs / 60), fr = [];
  for (let end = an.needed; end <= x.length; end += hop) fr.push(D.twFrame(def, an.analyze(x.subarray(0, end))));
  return fr;
}

// pace bands meet without a gap
check(D.twPaceOf(2) === 'slow' && D.twPaceOf(3.2) === 'steady' && D.twPaceOf(4.59) === 'steady' && D.twPaceOf(4.6) === 'fast' && D.twPaceOf(NaN) === null, 'pace bands: slow < 3.2 <= steady < 4.6 <= fast');
// syllables: one per voiced stretch, more inside one where the level dips and climbs again
{
  const q = { v: false, ve: -200 }, on = (ve) => ({ v: true, ve });
  const fr = [q, q, ...[0, 0, 0, 0, 0, 0].map(on), q, q, q, ...[0, 0, 0, -6, -6, -6, 0, 0, 0, 0].map(on), q, on(0), q];
  check(D.twNuclei(fr) === 3, `nuclei: two stretches, one with a dip inside, a one-frame flicker ignored (${D.twNuclei(fr)})`);
}
// sayings: capped at def.reps (r and l can split syllables), rounded with slack, partial before most of one
{
  const def = { syllables: 10, reps: 2, vowels: ['i'] };
  const mk = (stretches, gap) => { const out = []; for (let i = 0; i < stretches; i++) { out.push(...Array(8).fill({ s: true, v: true, ve: 0, r: { key: 'i', res: 60 }, f0: 200 })); out.push(...Array(gap).fill({ s: false, v: false, ve: -200, r: null })); } return out; };
  const a = D.twisterCheck(mk(30, 4), def), b = D.twisterCheck(mk(9, 4), def), c = D.twisterCheck(mk(4, 4), def);
  check(a.reps === 2 && b.reps === 1 && Math.abs(c.reps - 0.4) < 1e-9, `sayings: 30 syllables of a 10-syllable twister asked twice -> ${a.reps}; 9 -> ${b.reps}; 4 -> ${c.reps.toFixed(1)} so far`);
  check(Math.abs(a.rate - 20 / a.dur) < 1e-9 && a.score === 60 && a.done === 1 && a.f0 === 200, `rate = sayings x syllables / time from first to last sound (${a.rate.toFixed(2)}/s)`);
}

for (const goal of ['fem', 'masc']) {
  const fem = goal === 'fem', [lo, hi] = D.RES_BANDS[goal], on = (v) => (fem ? v >= lo : v <= hi);
  for (const def of data) {
    // the demo voice at each pace reads as that pace, with the resonance on target
    const res = [];
    for (const pace of ['slow', 'steady', 'fast']) {
      const r = D.twisterCheck(run(def, S.resoExample(fs, def, goal, D.VOWELS, { vowelsOf, sylRate: D.TW_PACE[pace].aim })), def);
      res.push(`${pace} ${r.rate.toFixed(1)}/s ${R(r.score)}`);
      if (!(r.pace === pace && on(r.score) && r.done >= r.need)) check(false, `${goal} ${def.id} ${pace}: ${r.rate.toFixed(1)}/s (${r.pace}), score ${R(r.score)}, ${r.done}/${def.vowels.length} vowels`);
      if (def.hiss && pace !== 'fast' && !(on(r.s) && on(r.sh))) check(false, `${goal} ${def.id} ${pace} hisses: /s/ ${R(r.s)} /sh/ ${R(r.sh)}`);
    }
    check(true, `${goal} ${def.id}: ${res.join(', ')}`);
  }
  // in the other goal's voice the score lands off target
  for (const id of ['tw-seashells', 'tw-mice', 'tw-red-lorry']) {
    const def = byId(id), r = D.twisterCheck(run(def, S.resoExample(fs, def, goal, D.VOWELS, { vowelsOf, sylRate: 3.8, res: fem ? 0 : 1 })), def);
    check(!on(r.score), `${goal} ${id} in the other goal's voice: score ${R(r.score)} off target`);
  }
}
console.log(fails ? `${fails} failed` : 'all ok');
process.exit(fails ? 1 : 0);
