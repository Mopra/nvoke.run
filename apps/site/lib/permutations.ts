/*
 * The email permutator's formats, in the browser. Ordered by how often
 * companies use them, the same order the finder ranks by (the server's
 * PATTERN_PRIOR in apps/server/src/leads/patterns.ts), then the rarer ones
 * and the forms with a middle name.
 */

export type Permutation = { address: string; format: string };

type Parts = { first: string; middle: string; last: string };

const FORMATS: Array<[format: string, build: (p: Parts) => string | null]> = [
  ['first', (p) => p.first],
  ['first.last', (p) => p.last && `${p.first}.${p.last}`],
  ['firstlast', (p) => p.last && `${p.first}${p.last}`],
  ['flast', (p) => p.last && `${p.first[0]}${p.last}`],
  ['f.last', (p) => p.last && `${p.first[0]}.${p.last}`],
  ['firstl', (p) => p.last && `${p.first}${p.last[0]}`],
  ['first_last', (p) => p.last && `${p.first}_${p.last}`],
  ['last', (p) => p.last],
  ['first-last', (p) => p.last && `${p.first}-${p.last}`],
  ['last.first', (p) => p.last && `${p.last}.${p.first}`],
  ['lastf', (p) => p.last && `${p.last}${p.first[0]}`],
  ['first.l', (p) => p.last && `${p.first}.${p.last[0]}`],
  ['lastfirst', (p) => p.last && `${p.last}${p.first}`],
  ['l.first', (p) => p.last && `${p.last[0]}.${p.first}`],
  ['last_first', (p) => p.last && `${p.last}_${p.first}`],
  ['last-first', (p) => p.last && `${p.last}-${p.first}`],
  ['f_last', (p) => p.last && `${p.first[0]}_${p.last}`],
  ['f-last', (p) => p.last && `${p.first[0]}-${p.last}`],
  ['fl', (p) => p.last && `${p.first[0]}${p.last[0]}`],
  ['lfirst', (p) => p.last && `${p.last[0]}${p.first}`],
  ['last.f', (p) => p.last && `${p.last}.${p.first[0]}`],
  ['first.m.last', (p) => p.last && p.middle && `${p.first}.${p.middle[0]}.${p.last}`],
  ['fmlast', (p) => p.last && p.middle && `${p.first[0]}${p.middle[0]}${p.last}`],
  ['firstmlast', (p) => p.last && p.middle && `${p.first}${p.middle[0]}${p.last}`],
  ['f.m.last', (p) => p.last && p.middle && `${p.first[0]}.${p.middle[0]}.${p.last}`],
  ['first.middle.last', (p) => p.last && p.middle && `${p.first}.${p.middle}.${p.last}`],
  ['fml', (p) => p.last && p.middle && `${p.first[0]}${p.middle[0]}${p.last[0]}`],
];

/** Letters with a usual ASCII spelling of their own; the rest lose their accents. */
const LETTERS: Record<string, string> = {
  ø: 'o', æ: 'ae', å: 'a', ü: 'u', ö: 'o', ä: 'a', ß: 'ss', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i',
};
/** The other spelling some companies use: Søren as soeren, Müller as mueller. */
const ALT: Record<string, string> = { ø: 'oe', å: 'aa', ü: 'ue', ö: 'oe', ä: 'ae' };

function fold(word: string, table: Record<string, string>): string {
  let out = '';
  for (const ch of word.normalize('NFC').toLowerCase()) {
    out += table[ch] ?? LETTERS[ch] ?? ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  return out.replace(/[^a-z0-9]/g, '');
}

/** One name part as local part spellings, the usual first: "van der Berg" gives vanderberg and berg. */
function forms(name: string, last: boolean): string[] {
  const words = name.trim().split(/[\s-]+/).filter(Boolean);
  if (words.length === 0) return [''];
  const out: string[] = [];
  for (const table of [{}, ALT]) {
    out.push(last ? fold(words.join(''), table) : fold(words[0]!, table));
    if (last && words.length > 1) out.push(fold(words[words.length - 1]!, table));
  }
  return [...new Set(out.filter(Boolean))];
}

/** Every common address for the name at the domain, most used formats first, each address once. */
export function permutations(input: { first: string; middle?: string; last: string; domain: string }): Permutation[] {
  const domain = input.domain.trim().toLowerCase();
  const firsts = forms(input.first, false);
  const lasts = forms(input.last, true);
  const middle = forms(input.middle ?? '', false)[0] ?? '';
  const out: Permutation[] = [];
  const seen = new Set<string>();
  // Each spelling of the name in turn, so the usual spelling's formats come first.
  for (const first of firsts) {
    if (!first) continue;
    for (const last of lasts) {
      for (const [format, build] of FORMATS) {
        const local = build({ first, middle, last });
        if (!local) continue;
        const address = `${local}@${domain}`;
        if (seen.has(address)) continue;
        seen.add(address);
        out.push({ address, format });
      }
    }
  }
  return out;
}

/** The list as a CSV file's text, with a header row. */
export function permutationsCsv(rows: Permutation[]): string {
  return ['email,format', ...rows.map((r) => `${r.address},${r.format}`)].join('\n') + '\n';
}
