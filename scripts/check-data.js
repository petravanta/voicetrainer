// Checks what the JSON Schemas can't: ids and words are unique, and ids use the prefix the app expects.
// Run: node scripts/check-data.js
const fs = require('fs'), path = require('path');
const load = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', n + '.json'), 'utf8'));
const errors = [];
const D = require('../src/dsp.js');
const unique = (file, list, key) => {
  const seen = new Set();
  for (const x of list) {
    if (seen.has(x[key])) errors.push(`${file}.json: ${key} "${x[key]}" is used more than once`);
    seen.add(x[key]);
  }
};
const prefix = (file, list, p) => list.forEach((x) => { if (!x.id.startsWith(p)) errors.push(`${file}.json: id "${x.id}" should start with "${p}"`); });

const texts = load('texts'), words = load('words'), breath = load('breath'), control = load('control'), whisper = load('whisper'), sibex = load('sibex'), reso = load('reso'), twisters = load('twisters'), embody = load('embody'), emotions = load('emotions');
unique('texts', texts, 'id'); prefix('texts', texts, 'b-');
unique('words', words, 'word');
unique('breath', breath, 'id'); prefix('breath', breath, 'b-');
unique('control', control, 'id'); prefix('control', control, 'c-');
unique('whisper', whisper, 'id'); prefix('whisper', whisper, 'wh-');
unique('sibex', sibex, 'id'); prefix('sibex', sibex, 'sb-');
sibex.forEach((x) => { if (x.kind === 'ladder' && !(x.rungs && x.rungs.length >= 2 && x.sib)) errors.push(`sibex.json: "${x.id}" is a ladder and needs sib and at least two rungs`); if (x.kind === 'pairs' && !(x.say && x.say.length)) errors.push(`sibex.json: "${x.id}" needs say`); });
unique('reso', reso, 'id'); prefix('reso', reso, 'rs-');
reso.forEach((x) => { if (x.kind === 'dog' && !x.vowel) errors.push(`reso.json: "${x.id}" is a dog exercise and needs vowel`); if (x.kind === 'chain' && !(x.vowels && x.vowels.length >= 2 && x.say && x.say.length)) errors.push(`reso.json: "${x.id}" is a chain and needs vowels and say`); });
unique('twisters', twisters, 'id'); prefix('twisters', twisters, 'tw-');
// the hand count of syllables sets the pace, so check it against a rough count from the spelling
twisters.forEach((x) => { const est = x.say.join(' ').split(/\s+/).filter((w) => /[a-z]/i.test(w)).reduce((a, w) => a + D.countSyllables(w), 0); if (Math.abs(est - x.syllables) > Math.max(2, 0.25 * x.syllables)) errors.push(`twisters.json: "${x.id}" says ${x.syllables} syllables, the spelling suggests about ${est}`); });
unique('embody', embody, 'id'); prefix('embody', embody, 'em-');
unique('emotions', emotions, 'id'); prefix('emotions', emotions, 'fe-'); unique('emotions', emotions, 'name');
if (emotions.length < 60) errors.push(`emotions.json: ${emotions.length} feelings; keep at least 60 so rerolls stay fresh`);
// Breath and text ids share the b- prefix but live in different lists; keep them distinct anyway
const textIds = new Set(texts.map((t) => t.id));
breath.forEach((b) => { if (textIds.has(b.id)) errors.push(`breath.json: id "${b.id}" is also a text id`); });

// Every word of a bundled text needs its vowels known, or a reading can't check the vowels heard on it.
// Regenerate data/pron.json with scripts/make-pron.js after adding a text.
const pron = D.pronIndex(load('pron'));
for (const t of texts) {
  const unknown = [...new Set(t.body.split(/\s+/).filter((w) => /[a-z]/i.test(w) && D.wordVowels(w, pron).why === 'unknown'))];
  if (unknown.length) errors.push(`texts.json: "${t.id}" has words missing from pron.json: ${unknown.join(' ')} (run scripts/make-pron.js)`);
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`data ok: ${texts.length} texts, ${words.length} words, ${breath.length} breath, ${control.length} control, ${whisper.length} whisper, ${sibex.length} sibilant, ${reso.length} resonance, ${twisters.length} twisters, ${embody.length} embody, ${emotions.length} feelings`);
