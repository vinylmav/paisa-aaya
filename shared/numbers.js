// Pull an ID (mobile / job card digits) out of a spoken sentence.

const NATIVE_ZERO = [0x0966 /* Devanagari ० */, 0x0be6 /* Tamil ௦ */];

const DIGIT_WORDS = {
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
  'பூஜ்ஜியம்': 0, 'பூஜ்யம்': 0, 'சைபர்': 0, 'ஒன்று': 1, 'ஒண்ணு': 1, 'இரண்டு': 2, 'ரெண்டு': 2, 'மூன்று': 3,
  'மூணு': 3, 'நான்கு': 4, 'நாலு': 4, 'ஐந்து': 5, 'அஞ்சு': 5, 'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8, 'ஒன்பது': 9,
};
const REPEATERS = { double: 2, triple: 3, 'डबल': 2, 'ट्रिपल': 3, 'டபுள்': 2, 'ட்ரிபிள்': 3 };

export const MIN_ID_DIGITS = 6;

function toAsciiDigits(text) {
  let out = '';
  for (const ch of String(text ?? '')) {
    const cp = ch.codePointAt(0);
    const zero = NATIVE_ZERO.find((z) => cp >= z && cp <= z + 9);
    out += zero === undefined ? ch : String(cp - zero);
  }
  return out;
}

export function extractDigits(text) {
  const words = toAsciiDigits(text).toLowerCase().split(/[\s,.\-–/]+/).filter(Boolean);
  let digits = '';
  let repeat = 1;
  for (const w of words) {
    if (REPEATERS[w]) { repeat = REPEATERS[w]; continue; }
    if (/\d/.test(w)) {
      const d = w.replace(/\D/g, '');
      digits += d[0].repeat(repeat) + d.slice(1);
    } else if (w in DIGIT_WORDS) {
      digits += String(DIGIT_WORDS[w]).repeat(repeat);
    }
    repeat = 1;
  }
  return digits;
}

export const digitsOnly = (s) => String(s ?? '').replace(/\D/g, '');
