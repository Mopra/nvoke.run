// Founders named in a launch post. Show HN and Launch HN posts often open
// with "Hey HN, we're Ana, Ben and Cy from Acme" or "Hi HN, I'm Jane Doe".
// foundersFromPost reads those names so the pipeline can guess and verify
// their addresses. Pure: no network, no database.

import type { FoundPerson } from '../leads/sources/types.js';

/** Most people one post yields. More is a list of something else. */
export const MAX_FOUNDERS = 4;
const TITLE = 'Founder';

/** A capitalised word with at least one lowercase letter after the capital: "Jane", "McKay", "O'Neil", "Jean-Luc". Not "HN" or "AI". */
const WORD = String.raw`\p{Lu}\p{Ll}[\p{L}]*(?:['’-]\p{L}+)*`;
/** One person: one or two words. */
const PERSON = String.raw`${WORD}(?:\s+${WORD})?`;
/** "A", "A and B", "A, B, and C", "A & B". */
const LIST = String.raw`${PERSON}(?:\s*,\s*${PERSON})*(?:\s*,?\s*(?:and|&)\s+${PERSON})?`;
const APOS = `['’]`;

/** Each pattern's first group holds one person or a list of them. */
const PATTERNS: RegExp[] = [
  // "we're A, B, and C", "we are A and B"
  new RegExp(String.raw`\b[Ww]e(?:${APOS}re|\s+are)\s+(${LIST})`, 'gu'),
  // "I'm A", "I am Jane Doe"
  new RegExp(String.raw`\bI(?:${APOS}m|\s+am)\s+(${PERSON})`, 'gu'),
  // "my name is Jane Doe"
  new RegExp(String.raw`\b[Mm]y\s+name\s+is\s+(${PERSON})`, 'gu'),
  // "Jane and I built", "my co-founder Jane and I have"
  new RegExp(String.raw`(${PERSON})\s+and\s+I(?:${APOS}\p{Ll}+|\s+\p{Ll}+)`, 'gu'),
  // "co-founders A and B", "my cofounder Jane"
  new RegExp(String.raw`\b[Cc]o-?[Ff]ounders?\s*,?\s+(${LIST})`, 'gu'),
  // "founded by A and B"
  new RegExp(String.raw`\b[Ff]ounded\s+by\s+(${LIST})`, 'gu'),
];

/** Capitalised words that are not first or last names. */
const NOT_NAMES = new Set(
  [
    // openers and post words
    'hey', 'hi', 'hello', 'hn', 'show', 'launch', 'ask', 'yc', 'thanks', 'today', 'here', 'now', 'just', 'so', 'yes', 'no',
    // pronouns, articles and small words that start sentences
    'we', 'i', 'you', 'they', 'our', 'my', 'this', 'that', 'these', 'those', 'the', 'a', 'an', 'and', 'or', 'but', 'it', 'its',
    'also', 'not', 'very', 'really', 'still', 'all', 'both', 'two', 'three', 'four', 'excited', 'happy', 'thrilled', 'proud',
    'building', 'working', 'back', 'currently', 'from', 'with', 'at', 'in', 'on', 'of', 'for', 'to',
    // family and friends, as in "my wife and I"
    'wife', 'husband', 'brother', 'sister', 'friend', 'friends', 'partner', 'partners', 'dad', 'mom', 'mum', 'son', 'daughter',
    'cofounder', 'colleague', 'team', 'family',
    // roles
    'founder', 'founders', 'cofounder', 'co-founder', 'co-founders', 'ceo', 'cto', 'coo', 'cpo', 'engineer', 'engineers', 'team',
    'developer', 'developers', 'dev', 'devs', 'student', 'students', 'dad', 'mom', 'solo', 'indie', 'hacker', 'hackers',
    // months and days
    'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
    // places and peoples a post names after "we're" or "I'm"
    'american', 'british', 'canadian', 'german', 'french', 'indian', 'european', 'swiss', 'dutch', 'danish', 'swedish',
    'stanford', 'mit', 'harvard', 'berkeley', 'google', 'meta', 'apple', 'amazon', 'microsoft',
    // product words
    'open', 'source', 'beta', 'app', 'api', 'ai', 'saas',
  ],
);

/** Plain text from text that may still hold HN's HTML: tags and the common entities. */
function plain(text: string): string {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x2F;/gi, '/')
    .replace(/&#x27;|&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&gt;/gi, '>')
    .replace(/&lt;/gi, '<')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ');
}

const wordRe = new RegExp(`^${WORD}$`, 'u');

/** The people in one matched list: "Ana, Ben, and Cy Doe". */
function peopleIn(list: string, excluded: Set<string>): FoundPerson[] {
  const out: FoundPerson[] = [];
  for (const part of list.split(/\s*,\s*|\s+(?:and|&)\s+/)) {
    // Words that are no names fall away; the first name left starts the person.
    const words = part
      .replace(/^(?:and|&)\s+/, '')
      .split(/\s+/)
      .filter((w) => wordRe.test(w));
    const named: string[] = [];
    for (const w of words) {
      const bad = NOT_NAMES.has(w.toLowerCase()) || excluded.has(w.toLowerCase());
      if (bad) {
        // A bad word after a first name ends the person: "Jane Founder" is Jane.
        if (named.length > 0) break;
        continue;
      }
      named.push(w);
    }
    const [firstName, lastName] = named;
    if (!firstName) continue;
    out.push(lastName ? { firstName, lastName, title: TITLE } : { firstName, title: TITLE });
  }
  return out;
}

/**
 * The founders a launch post names, at most MAX_FOUNDERS, in the order the
 * post names them. `text` is the title and description; `exclude` holds the
 * product and company names, which are capitalised words too.
 */
export function foundersFromPost(text: string | null | undefined, exclude: Array<string | null | undefined> = []): FoundPerson[] {
  if (!text) return [];
  const body = plain(text);
  const excluded = new Set(
    exclude.flatMap((e) => (e ?? '').toLowerCase().split(/[^\p{L}\p{N}'-]+/u)).filter(Boolean),
  );
  const found: Array<{ at: number; person: FoundPerson }> = [];
  for (const re of PATTERNS) {
    for (const m of body.matchAll(re)) {
      const at = m.index ?? 0;
      for (const person of peopleIn(m[1]!, excluded)) found.push({ at, person });
    }
  }
  found.sort((a, b) => a.at - b.at);
  const out: FoundPerson[] = [];
  for (const { person } of found) {
    const first = person.firstName.toLowerCase();
    // "I'm Jane" then "Jane Doe and I" is one person; keep the fuller name.
    const same = out.findIndex(
      (p) => p.firstName.toLowerCase() === first && (!p.lastName || !person.lastName || p.lastName === person.lastName),
    );
    if (same >= 0) {
      if (!out[same]!.lastName && person.lastName) out[same] = person;
      continue;
    }
    out.push(person);
    if (out.length >= MAX_FOUNDERS) break;
  }
  return out;
}
