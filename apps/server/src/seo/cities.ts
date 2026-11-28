// The fixed city list behind the lead list pages (docs/spec/lead-list-pages.md).
// A company's city comes from its OpenStreetMap address ("60613 Chicago",
// the last part of `companies.location`), else, for a local search, from the
// location the search asked for. A city not on this list gets no page.

export interface City {
  slug: string;
  name: string;
  /** ISO 3166-1 alpha-2, uppercase. */
  country: string;
  /** Other spellings an address may use, the local name first. */
  aliases?: string[];
  /** When the address carries a postcode, it must look like this one (Portland, Oregon and not Maine). */
  postcode?: RegExp;
}

const UK = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;
const CA = /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i;
const AU = /^\d{4}$/;
const FIVE = /^\d{5}$/;
const FOUR = /^\d{4}$/;

export const COUNTRY_NAMES: Record<string, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  IE: 'Ireland',
  CA: 'Canada',
  AU: 'Australia',
  NZ: 'New Zealand',
  DE: 'Germany',
  FR: 'France',
  ES: 'Spain',
  IT: 'Italy',
  NL: 'Netherlands',
  BE: 'Belgium',
  CH: 'Switzerland',
  AT: 'Austria',
  DK: 'Denmark',
  SE: 'Sweden',
  NO: 'Norway',
  FI: 'Finland',
  PL: 'Poland',
  PT: 'Portugal',
  CZ: 'Czechia',
  IN: 'India',
  SG: 'Singapore',
  AE: 'United Arab Emirates',
  ZA: 'South Africa',
};

export const CITIES: City[] = [
  // United States
  { slug: 'new-york', name: 'New York', country: 'US', aliases: ['new york city', 'nyc', 'brooklyn', 'manhattan', 'queens', 'bronx', 'the bronx', 'staten island'], postcode: /^1[01]\d{3}/ },
  { slug: 'los-angeles', name: 'Los Angeles', country: 'US', postcode: /^9\d{4}/ },
  { slug: 'chicago', name: 'Chicago', country: 'US', postcode: /^60\d{3}/ },
  { slug: 'houston', name: 'Houston', country: 'US', postcode: /^77\d{3}/ },
  { slug: 'phoenix', name: 'Phoenix', country: 'US', postcode: /^85\d{3}/ },
  { slug: 'philadelphia', name: 'Philadelphia', country: 'US', postcode: /^19\d{3}/ },
  { slug: 'san-antonio', name: 'San Antonio', country: 'US', postcode: /^78\d{3}/ },
  { slug: 'san-diego', name: 'San Diego', country: 'US', postcode: /^92\d{3}/ },
  { slug: 'dallas', name: 'Dallas', country: 'US', postcode: /^75\d{3}/ },
  { slug: 'austin', name: 'Austin', country: 'US', postcode: /^78\d{3}/ },
  { slug: 'san-jose', name: 'San Jose', country: 'US', postcode: /^95\d{3}/ },
  { slug: 'jacksonville', name: 'Jacksonville', country: 'US', postcode: /^32\d{3}/ },
  { slug: 'columbus', name: 'Columbus', country: 'US', postcode: /^43\d{3}/ },
  { slug: 'charlotte', name: 'Charlotte', country: 'US', postcode: /^28\d{3}/ },
  { slug: 'indianapolis', name: 'Indianapolis', country: 'US', postcode: /^46\d{3}/ },
  { slug: 'san-francisco', name: 'San Francisco', country: 'US', postcode: /^94\d{3}/ },
  { slug: 'seattle', name: 'Seattle', country: 'US', postcode: /^98\d{3}/ },
  { slug: 'denver', name: 'Denver', country: 'US', postcode: /^80\d{3}/ },
  { slug: 'washington-dc', name: 'Washington, D.C.', country: 'US', aliases: ['washington dc', 'washington d.c.', 'washington'], postcode: /^20[0-5]\d{2}/ },
  { slug: 'boston', name: 'Boston', country: 'US', postcode: /^02\d{3}/ },
  { slug: 'nashville', name: 'Nashville', country: 'US', postcode: /^37\d{3}/ },
  { slug: 'detroit', name: 'Detroit', country: 'US', postcode: /^48\d{3}/ },
  { slug: 'portland', name: 'Portland', country: 'US', postcode: /^97\d{3}/ },
  { slug: 'las-vegas', name: 'Las Vegas', country: 'US', postcode: /^89\d{3}/ },
  { slug: 'atlanta', name: 'Atlanta', country: 'US', postcode: /^3[01]\d{3}/ },
  { slug: 'miami', name: 'Miami', country: 'US', postcode: /^33\d{3}/ },
  { slug: 'orlando', name: 'Orlando', country: 'US', postcode: /^32\d{3}/ },
  { slug: 'tampa', name: 'Tampa', country: 'US', postcode: /^33\d{3}/ },
  { slug: 'minneapolis', name: 'Minneapolis', country: 'US', postcode: /^55\d{3}/ },
  { slug: 'sacramento', name: 'Sacramento', country: 'US', postcode: /^95\d{3}/ },
  { slug: 'pittsburgh', name: 'Pittsburgh', country: 'US', postcode: /^15\d{3}/ },
  { slug: 'salt-lake-city', name: 'Salt Lake City', country: 'US', postcode: /^84\d{3}/ },
  { slug: 'raleigh', name: 'Raleigh', country: 'US', postcode: /^27\d{3}/ },
  { slug: 'kansas-city', name: 'Kansas City', country: 'US', postcode: /^6[46]\d{3}/ },
  { slug: 'st-louis', name: 'St. Louis', country: 'US', aliases: ['st louis', 'saint louis'], postcode: /^63\d{3}/ },
  { slug: 'baltimore', name: 'Baltimore', country: 'US', postcode: /^21\d{3}/ },
  { slug: 'milwaukee', name: 'Milwaukee', country: 'US', postcode: /^53\d{3}/ },
  { slug: 'new-orleans', name: 'New Orleans', country: 'US', postcode: /^70\d{3}/ },
  { slug: 'cleveland', name: 'Cleveland', country: 'US', postcode: /^44\d{3}/ },
  { slug: 'cincinnati', name: 'Cincinnati', country: 'US', postcode: /^45\d{3}/ },
  // United Kingdom and Ireland
  { slug: 'london', name: 'London', country: 'GB', postcode: UK },
  { slug: 'manchester', name: 'Manchester', country: 'GB', postcode: UK },
  { slug: 'birmingham', name: 'Birmingham', country: 'GB', postcode: UK },
  { slug: 'glasgow', name: 'Glasgow', country: 'GB', postcode: UK },
  { slug: 'edinburgh', name: 'Edinburgh', country: 'GB', postcode: UK },
  { slug: 'liverpool', name: 'Liverpool', country: 'GB', postcode: UK },
  { slug: 'leeds', name: 'Leeds', country: 'GB', postcode: UK },
  { slug: 'bristol', name: 'Bristol', country: 'GB', postcode: UK },
  { slug: 'sheffield', name: 'Sheffield', country: 'GB', postcode: UK },
  { slug: 'newcastle', name: 'Newcastle upon Tyne', country: 'GB', aliases: ['newcastle'], postcode: UK },
  { slug: 'nottingham', name: 'Nottingham', country: 'GB', postcode: UK },
  { slug: 'leicester', name: 'Leicester', country: 'GB', postcode: UK },
  { slug: 'cardiff', name: 'Cardiff', country: 'GB', postcode: UK },
  { slug: 'belfast', name: 'Belfast', country: 'GB', postcode: UK },
  { slug: 'brighton', name: 'Brighton', country: 'GB', aliases: ['brighton and hove'], postcode: UK },
  { slug: 'dublin', name: 'Dublin', country: 'IE' },
  { slug: 'cork', name: 'Cork', country: 'IE' },
  // Canada, Australia, New Zealand
  { slug: 'toronto', name: 'Toronto', country: 'CA', postcode: CA },
  { slug: 'montreal', name: 'Montreal', country: 'CA', aliases: ['montréal'], postcode: CA },
  { slug: 'vancouver', name: 'Vancouver', country: 'CA', postcode: CA },
  { slug: 'calgary', name: 'Calgary', country: 'CA', postcode: CA },
  { slug: 'ottawa', name: 'Ottawa', country: 'CA', postcode: CA },
  { slug: 'edmonton', name: 'Edmonton', country: 'CA', postcode: CA },
  { slug: 'sydney', name: 'Sydney', country: 'AU', postcode: AU },
  { slug: 'melbourne', name: 'Melbourne', country: 'AU', postcode: AU },
  { slug: 'brisbane', name: 'Brisbane', country: 'AU', postcode: AU },
  { slug: 'perth', name: 'Perth', country: 'AU', postcode: AU },
  { slug: 'adelaide', name: 'Adelaide', country: 'AU', postcode: AU },
  { slug: 'auckland', name: 'Auckland', country: 'NZ', postcode: FOUR },
  { slug: 'wellington', name: 'Wellington', country: 'NZ', postcode: FOUR },
  // Europe
  { slug: 'berlin', name: 'Berlin', country: 'DE', postcode: FIVE },
  { slug: 'hamburg', name: 'Hamburg', country: 'DE', postcode: FIVE },
  { slug: 'munich', name: 'Munich', country: 'DE', aliases: ['münchen'], postcode: FIVE },
  { slug: 'cologne', name: 'Cologne', country: 'DE', aliases: ['köln'], postcode: FIVE },
  { slug: 'frankfurt', name: 'Frankfurt', country: 'DE', aliases: ['frankfurt am main'], postcode: FIVE },
  { slug: 'stuttgart', name: 'Stuttgart', country: 'DE', postcode: FIVE },
  { slug: 'dusseldorf', name: 'Düsseldorf', country: 'DE', postcode: FIVE },
  { slug: 'leipzig', name: 'Leipzig', country: 'DE', postcode: FIVE },
  { slug: 'paris', name: 'Paris', country: 'FR', postcode: FIVE },
  { slug: 'lyon', name: 'Lyon', country: 'FR', postcode: FIVE },
  { slug: 'marseille', name: 'Marseille', country: 'FR', postcode: FIVE },
  { slug: 'toulouse', name: 'Toulouse', country: 'FR', postcode: FIVE },
  { slug: 'madrid', name: 'Madrid', country: 'ES', postcode: FIVE },
  { slug: 'barcelona', name: 'Barcelona', country: 'ES', postcode: FIVE },
  { slug: 'valencia', name: 'Valencia', country: 'ES', aliases: ['valència'], postcode: FIVE },
  { slug: 'seville', name: 'Seville', country: 'ES', aliases: ['sevilla'], postcode: FIVE },
  { slug: 'rome', name: 'Rome', country: 'IT', aliases: ['roma'], postcode: FIVE },
  { slug: 'milan', name: 'Milan', country: 'IT', aliases: ['milano'], postcode: FIVE },
  { slug: 'naples', name: 'Naples', country: 'IT', aliases: ['napoli'], postcode: FIVE },
  { slug: 'turin', name: 'Turin', country: 'IT', aliases: ['torino'], postcode: FIVE },
  { slug: 'florence', name: 'Florence', country: 'IT', aliases: ['firenze'], postcode: FIVE },
  { slug: 'amsterdam', name: 'Amsterdam', country: 'NL' },
  { slug: 'rotterdam', name: 'Rotterdam', country: 'NL' },
  { slug: 'the-hague', name: 'The Hague', country: 'NL', aliases: ['den haag', "'s-gravenhage"] },
  { slug: 'utrecht', name: 'Utrecht', country: 'NL' },
  { slug: 'brussels', name: 'Brussels', country: 'BE', aliases: ['bruxelles', 'brussel'], postcode: FOUR },
  { slug: 'antwerp', name: 'Antwerp', country: 'BE', aliases: ['antwerpen', 'anvers'], postcode: FOUR },
  { slug: 'zurich', name: 'Zurich', country: 'CH', aliases: ['zürich'], postcode: FOUR },
  { slug: 'geneva', name: 'Geneva', country: 'CH', aliases: ['genève', 'genf'], postcode: FOUR },
  { slug: 'basel', name: 'Basel', country: 'CH', postcode: FOUR },
  { slug: 'vienna', name: 'Vienna', country: 'AT', aliases: ['wien'], postcode: FOUR },
  { slug: 'copenhagen', name: 'Copenhagen', country: 'DK', aliases: ['københavn'], postcode: FOUR },
  { slug: 'aarhus', name: 'Aarhus', country: 'DK', aliases: ['århus'], postcode: FOUR },
  { slug: 'stockholm', name: 'Stockholm', country: 'SE' },
  { slug: 'gothenburg', name: 'Gothenburg', country: 'SE', aliases: ['göteborg'] },
  { slug: 'oslo', name: 'Oslo', country: 'NO', postcode: FOUR },
  { slug: 'helsinki', name: 'Helsinki', country: 'FI', aliases: ['helsingfors'], postcode: FIVE },
  { slug: 'warsaw', name: 'Warsaw', country: 'PL', aliases: ['warszawa'] },
  { slug: 'krakow', name: 'Kraków', country: 'PL' },
  { slug: 'lisbon', name: 'Lisbon', country: 'PT', aliases: ['lisboa'] },
  { slug: 'porto', name: 'Porto', country: 'PT' },
  { slug: 'prague', name: 'Prague', country: 'CZ', aliases: ['praha'] },
  // Elsewhere
  { slug: 'mumbai', name: 'Mumbai', country: 'IN' },
  { slug: 'delhi', name: 'Delhi', country: 'IN', aliases: ['new delhi'] },
  { slug: 'bangalore', name: 'Bengaluru', country: 'IN', aliases: ['bangalore'] },
  { slug: 'singapore', name: 'Singapore', country: 'SG' },
  { slug: 'dubai', name: 'Dubai', country: 'AE' },
  { slug: 'cape-town', name: 'Cape Town', country: 'ZA' },
  { slug: 'johannesburg', name: 'Johannesburg', country: 'ZA' },
];

const BY_SLUG = new Map(CITIES.map((c) => [c.slug, c]));

export function cityBySlug(slug: string): City | undefined {
  return BY_SLUG.get(slug);
}

/** Lowercase, accents folded, one space: "München" and "munchen" compare equal. */
export function foldName(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ø/gi, 'o')
    .replace(/æ/gi, 'ae')
    .replace(/å/gi, 'a')
    .toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every spelling, longest first, so "new york" is tried before "york". */
const SPELLINGS = CITIES.flatMap((city) => [city.name, city.slug.replace(/-/g, ' '), ...(city.aliases ?? [])].map((s) => ({ s: foldName(s), city })))
  .filter((x, i, all) => all.findIndex((y) => y.s === x.s && y.city === x.city) === i)
  .sort((a, b) => b.s.length - a.s.length);

/**
 * The city of an OpenStreetMap address, "North Lincoln Avenue 3864, 60613
 * Chicago": its last part is the postcode and the city. The postcode, when
 * there is one, must fit the city's.
 */
export function cityForAddress(location: string | null | undefined): City | undefined {
  if (!location) return undefined;
  const parts = location.split(',');
  const last = foldName(parts[parts.length - 1] ?? '');
  if (!last) return undefined;
  for (const { s, city } of SPELLINGS) {
    if (last !== s && !last.endsWith(` ${s}`)) continue;
    const postcode = last.slice(0, last.length - s.length).trim();
    if (postcode && !/\d/.test(postcode)) continue; // "west new york" is not New York
    if (postcode && city.postcode && !city.postcode.test(postcode)) continue;
    return city;
  }
  return undefined;
}

/** The city a local search asked for, "Copenhagen" or "Austin, TX". */
export function cityForSearchLocation(location: string | null | undefined): City | undefined {
  if (!location) return undefined;
  const first = foldName(location.split(',')[0] ?? '');
  return SPELLINGS.find(({ s }) => s === first)?.city;
}
