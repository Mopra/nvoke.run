// The fixed trade list behind the lead list pages (docs/spec/lead-list-pages.md).
// A company gets a trade from its OpenStreetMap tag (`companies.category`,
// "amenity=dentist"), else, for a local search, from the niche the search
// asked for. Anything that maps to no trade gets no page.

export interface Trade {
  slug: string;
  /** Plural display name: "Dentists". */
  name: string;
  /** Singular, lowercase: "dentist". */
  singular: string;
  /** OpenStreetMap `key=value` tags, as `companies.category` stores them. */
  tags: string[];
  /** Words a local search's niche may use, singular; a trailing s or es also matches. */
  keywords: string[];
  /** Words that mark a name as a business of this trade, for the sample. */
  words: string[];
}

export const TRADES: Trade[] = [
  {
    slug: 'dentists',
    name: 'Dentists',
    singular: 'dentist',
    tags: ['amenity=dentist', 'healthcare=dentist'],
    keywords: ['dentist', 'dental', 'dental clinic', 'dental practice', 'orthodontist'],
    words: ['dental', 'dentist', 'dentistry', 'dentists', 'orthodontic', 'orthodontics', 'endodontic', 'endodontics', 'periodontic', 'periodontics', 'smile', 'smiles', 'teeth', 'tooth', 'implant', 'implants', 'tandlæge', 'zahnarzt', 'zahnarztpraxis', 'dentaire', 'dentale'],
  },
  {
    slug: 'medical-clinics',
    name: 'Medical clinics',
    singular: 'medical clinic',
    tags: ['amenity=doctors', 'amenity=clinic', 'healthcare=doctor', 'healthcare=clinic'],
    keywords: ['doctor', 'medical clinic', 'clinic', 'gp', 'general practitioner'],
    words: ['medical', 'medicine', 'health', 'healthcare', 'family', 'primary', 'urgent', 'care', 'practice', 'surgery'],
  },
  {
    slug: 'physiotherapists',
    name: 'Physiotherapists',
    singular: 'physiotherapist',
    tags: ['healthcare=physiotherapist', 'amenity=physiotherapist'],
    keywords: ['physiotherapist', 'physiotherapy', 'physio', 'physical therapist', 'physical therapy'],
    words: ['physio', 'physiotherapy', 'physiotherapie', 'physical', 'therapy', 'rehab', 'rehabilitation', 'sports', 'fysioterapi', 'kine'],
  },
  {
    slug: 'veterinarians',
    name: 'Veterinarians',
    singular: 'veterinarian',
    tags: ['amenity=veterinary'],
    keywords: ['veterinarian', 'veterinary', 'vet', 'animal hospital', 'vet clinic'],
    words: ['vet', 'vets', 'veterinary', 'animal', 'animals', 'pet', 'pets', 'dyrlæge', 'tierarzt'],
  },
  {
    slug: 'pharmacies',
    name: 'Pharmacies',
    singular: 'pharmacy',
    tags: ['amenity=pharmacy', 'healthcare=pharmacy'],
    keywords: ['pharmacy', 'chemist', 'drugstore'],
    words: ['pharmacy', 'chemist', 'chemists', 'apotek', 'apotheke', 'pharmacie', 'farmacia'],
  },
  {
    slug: 'opticians',
    name: 'Opticians',
    singular: 'optician',
    tags: ['shop=optician', 'healthcare=optometrist'],
    keywords: ['optician', 'optometrist', 'eye care'],
    words: ['optician', 'opticians', 'optical', 'optics', 'optometry', 'eye', 'eyes', 'eyecare', 'vision', 'eyewear', 'optik', 'optiker'],
  },
  {
    slug: 'restaurants',
    name: 'Restaurants',
    singular: 'restaurant',
    tags: ['amenity=restaurant'],
    keywords: ['restaurant'],
    words: ['restaurant', 'ristorante', 'trattoria', 'pizzeria', 'bistro', 'brasserie', 'grill', 'kitchen', 'diner', 'eatery', 'steakhouse', 'sushi', 'taverna', 'cantina'],
  },
  {
    slug: 'cafes',
    name: 'Cafes',
    singular: 'cafe',
    tags: ['amenity=cafe'],
    keywords: ['cafe', 'coffee shop'],
    words: ['cafe', 'café', 'coffee', 'espresso', 'roasters', 'roastery', 'kaffe', 'kaffee'],
  },
  {
    slug: 'bars',
    name: 'Bars and pubs',
    singular: 'bar',
    tags: ['amenity=bar', 'amenity=pub'],
    keywords: ['bar', 'pub', 'cocktail bar'],
    words: ['bar', 'pub', 'tavern', 'taproom', 'brewery', 'inn', 'lounge', 'cocktail', 'cocktails'],
  },
  {
    slug: 'hotels',
    name: 'Hotels',
    singular: 'hotel',
    tags: ['tourism=hotel', 'tourism=motel', 'tourism=guest_house'],
    keywords: ['hotel', 'motel', 'guest house', 'b&b'],
    words: ['hotel', 'motel', 'inn', 'lodge', 'suites', 'guest', 'guesthouse', 'hostel', 'resort'],
  },
  {
    slug: 'bakeries',
    name: 'Bakeries',
    singular: 'bakery',
    tags: ['shop=bakery', 'shop=pastry'],
    keywords: ['bakery', 'baker', 'patisserie'],
    words: ['bakery', 'bakehouse', 'bakers', 'bake', 'bread', 'patisserie', 'boulangerie', 'bäckerei', 'bageri', 'pastry'],
  },
  {
    slug: 'florists',
    name: 'Florists',
    singular: 'florist',
    tags: ['shop=florist'],
    keywords: ['florist', 'flower shop'],
    words: ['florist', 'florists', 'flower', 'flowers', 'floral', 'blomster', 'blumen', 'fleurs'],
  },
  {
    slug: 'lawyers',
    name: 'Lawyers',
    singular: 'lawyer',
    tags: ['office=lawyer', 'office=notary'],
    keywords: ['lawyer', 'law firm', 'attorney', 'solicitor', 'notary'],
    words: ['law', 'legal', 'lawyers', 'attorneys', 'solicitors', 'advokat', 'advokater', 'rechtsanwalt', 'rechtsanwälte', 'avocats', 'notary', 'notaries', 'llp'],
  },
  {
    slug: 'accountants',
    name: 'Accountants',
    singular: 'accountant',
    tags: ['office=accountant', 'office=tax_advisor'],
    keywords: ['accountant', 'accounting', 'bookkeeper', 'bookkeeping', 'tax advisor'],
    words: ['accounting', 'accountants', 'accountancy', 'bookkeeping', 'tax', 'taxes', 'payroll', 'revisor', 'revision', 'steuerberatung', 'audit'],
  },
  {
    slug: 'real-estate-agents',
    name: 'Real estate agents',
    singular: 'real estate agent',
    tags: ['office=estate_agent'],
    keywords: ['real estate agent', 'real estate', 'realtor', 'estate agent', 'property agent'],
    words: ['realty', 'real', 'estate', 'estates', 'properties', 'property', 'homes', 'lettings', 'realtors', 'immobilien', 'ejendomsmægler'],
  },
  {
    slug: 'insurance-agents',
    name: 'Insurance agents',
    singular: 'insurance agent',
    tags: ['office=insurance'],
    keywords: ['insurance agent', 'insurance broker', 'insurance'],
    words: ['insurance', 'assurance', 'brokers', 'broker', 'versicherung', 'forsikring'],
  },
  {
    slug: 'architects',
    name: 'Architects',
    singular: 'architect',
    tags: ['office=architect'],
    keywords: ['architect', 'architecture firm'],
    words: ['architects', 'architecture', 'architectural', 'arkitekter', 'architekten', 'design', 'studio'],
  },
  {
    slug: 'it-services',
    name: 'IT companies',
    singular: 'IT company',
    tags: ['office=it', 'craft=computer', 'shop=computer'],
    keywords: ['it company', 'it services', 'it support', 'managed it', 'computer repair'],
    words: ['it', 'tech', 'technology', 'technologies', 'computer', 'computers', 'software', 'systems', 'digital', 'data', 'network', 'networks', 'cloud'],
  },
  {
    slug: 'plumbers',
    name: 'Plumbers',
    singular: 'plumber',
    tags: ['craft=plumber'],
    keywords: ['plumber', 'plumbing'],
    words: ['plumbing', 'plumbers', 'plumber', 'heating', 'drain', 'drains', 'vvs', 'sanitär', 'gas'],
  },
  {
    slug: 'electricians',
    name: 'Electricians',
    singular: 'electrician',
    tags: ['craft=electrician'],
    keywords: ['electrician', 'electrical contractor'],
    words: ['electric', 'electrical', 'electricians', 'electrician', 'elektro', 'el', 'power', 'lighting', 'solar'],
  },
  {
    slug: 'roofers',
    name: 'Roofing companies',
    singular: 'roofing company',
    tags: ['craft=roofer'],
    keywords: ['roofer', 'roofing', 'roofing company', 'roofing contractor'],
    words: ['roofing', 'roofers', 'roofer', 'roof', 'roofs', 'gutters', 'tag', 'dach'],
  },
  {
    slug: 'carpenters',
    name: 'Carpenters',
    singular: 'carpenter',
    tags: ['craft=carpenter', 'craft=joiner', 'craft=cabinet_maker'],
    keywords: ['carpenter', 'joiner', 'joinery', 'cabinet maker'],
    words: ['carpentry', 'carpenters', 'carpenter', 'joinery', 'joiners', 'cabinets', 'cabinetry', 'woodwork', 'woodworks', 'tømrer', 'snedker', 'tischlerei', 'schreinerei'],
  },
  {
    slug: 'painters',
    name: 'Painters and decorators',
    singular: 'painter',
    tags: ['craft=painter'],
    keywords: ['painter', 'painting contractor', 'decorator', 'painter and decorator'],
    words: ['painting', 'painters', 'painter', 'decorating', 'decorators', 'decor', 'maler', 'malerfirma'],
  },
  {
    slug: 'builders',
    name: 'Builders',
    singular: 'builder',
    tags: ['craft=builder', 'office=construction_company', 'craft=stonemason', 'craft=tiler'],
    keywords: ['builder', 'construction company', 'general contractor', 'building contractor'],
    words: ['builders', 'building', 'construction', 'contractors', 'contracting', 'homes', 'renovation', 'renovations', 'remodeling', 'bau', 'byg', 'stone', 'tiling'],
  },
  {
    slug: 'hvac',
    name: 'HVAC companies',
    singular: 'HVAC company',
    tags: ['craft=hvac'],
    keywords: ['hvac', 'heating and cooling', 'air conditioning'],
    words: ['hvac', 'heating', 'cooling', 'air', 'conditioning', 'climate', 'comfort', 'mechanical', 'refrigeration'],
  },
  {
    slug: 'landscapers',
    name: 'Landscapers',
    singular: 'landscaper',
    tags: ['craft=gardener', 'craft=landscaper', 'shop=garden_centre'],
    keywords: ['landscaper', 'landscaping', 'gardener', 'gardening', 'garden centre', 'lawn care'],
    words: ['landscaping', 'landscapes', 'landscape', 'garden', 'gardens', 'gardening', 'lawn', 'tree', 'trees', 'nursery', 'outdoor'],
  },
  {
    slug: 'cleaning-companies',
    name: 'Cleaning companies',
    singular: 'cleaning company',
    tags: ['craft=cleaning', 'office=cleaning', 'shop=dry_cleaning', 'shop=laundry'],
    keywords: ['cleaning company', 'cleaner', 'cleaning service', 'janitorial', 'dry cleaner', 'laundry'],
    words: ['cleaning', 'cleaners', 'clean', 'janitorial', 'maid', 'maids', 'laundry', 'rengøring', 'reinigung'],
  },
  {
    slug: 'locksmiths',
    name: 'Locksmiths',
    singular: 'locksmith',
    tags: ['craft=locksmith', 'shop=locksmith'],
    keywords: ['locksmith'],
    words: ['locksmith', 'locksmiths', 'locks', 'lock', 'keys', 'key', 'security', 'låsesmed'],
  },
  {
    slug: 'car-repair',
    name: 'Car repair shops',
    singular: 'car repair shop',
    tags: ['shop=car_repair', 'shop=tyres', 'shop=car_parts'],
    keywords: ['car repair', 'auto repair', 'mechanic', 'garage', 'auto body', 'tyre shop', 'tire shop'],
    words: ['auto', 'automotive', 'autos', 'motors', 'motor', 'garage', 'mechanics', 'mechanical', 'repair', 'repairs', 'tyres', 'tires', 'collision', 'body', 'service', 'autoværksted', 'werkstatt'],
  },
  {
    slug: 'car-dealers',
    name: 'Car dealers',
    singular: 'car dealer',
    tags: ['shop=car'],
    keywords: ['car dealer', 'car dealership', 'used cars'],
    words: ['motors', 'cars', 'auto', 'autos', 'automotive', 'dealership', 'sales', 'autohaus', 'bilhus'],
  },
  {
    slug: 'hair-salons',
    name: 'Hair salons and barbers',
    singular: 'hair salon',
    tags: ['shop=hairdresser'],
    keywords: ['hair salon', 'hairdresser', 'barber', 'barbershop', 'salon'],
    words: ['hair', 'salon', 'salons', 'barber', 'barbers', 'barbershop', 'cuts', 'styling', 'stylists', 'frisør', 'friseur', 'coiffure'],
  },
  {
    slug: 'beauty-salons',
    name: 'Beauty salons',
    singular: 'beauty salon',
    tags: ['shop=beauty', 'shop=cosmetics', 'leisure=spa'],
    keywords: ['beauty salon', 'nail salon', 'spa', 'day spa', 'beautician'],
    words: ['beauty', 'spa', 'nails', 'nail', 'lash', 'lashes', 'brows', 'skin', 'skincare', 'aesthetics', 'wellness', 'salon', 'cosmetics', 'klinik'],
  },
  {
    slug: 'gyms',
    name: 'Gyms',
    singular: 'gym',
    tags: ['leisure=fitness_centre', 'leisure=sports_centre'],
    keywords: ['gym', 'fitness center', 'fitness centre', 'fitness studio', 'crossfit', 'yoga studio', 'pilates studio'],
    words: ['gym', 'fitness', 'crossfit', 'yoga', 'pilates', 'training', 'strength', 'boxing', 'athletic', 'sports', 'studio', 'club'],
  },
  {
    slug: 'driving-schools',
    name: 'Driving schools',
    singular: 'driving school',
    tags: ['amenity=driving_school'],
    keywords: ['driving school', 'driving instructor'],
    words: ['driving', 'school', 'academy', 'driver', 'drivers', 'køreskole', 'fahrschule'],
  },
  {
    slug: 'language-schools',
    name: 'Language schools',
    singular: 'language school',
    tags: ['amenity=language_school'],
    keywords: ['language school', 'english school'],
    words: ['language', 'languages', 'english', 'school', 'academy', 'institute', 'lingua', 'sprachschule'],
  },
  {
    slug: 'childcare',
    name: 'Childcare centres',
    singular: 'childcare centre',
    tags: ['amenity=kindergarten', 'amenity=childcare'],
    keywords: ['childcare', 'daycare', 'nursery', 'kindergarten', 'preschool'],
    words: ['childcare', 'daycare', 'nursery', 'kindergarten', 'preschool', 'montessori', 'kids', 'children', 'early', 'learning', 'børnehave', 'kita'],
  },
  {
    slug: 'travel-agencies',
    name: 'Travel agencies',
    singular: 'travel agency',
    tags: ['shop=travel_agency', 'office=travel_agent'],
    keywords: ['travel agency', 'travel agent', 'tour operator'],
    words: ['travel', 'travels', 'tours', 'tour', 'holidays', 'vacations', 'journeys', 'rejser', 'reisen', 'voyages'],
  },
  {
    slug: 'photographers',
    name: 'Photographers',
    singular: 'photographer',
    tags: ['craft=photographer', 'shop=photo'],
    keywords: ['photographer', 'photography studio'],
    words: ['photography', 'photo', 'photos', 'studio', 'studios', 'pictures', 'images', 'fotograf', 'foto'],
  },
  {
    slug: 'jewelers',
    name: 'Jewelers',
    singular: 'jeweler',
    tags: ['shop=jewelry'],
    keywords: ['jeweler', 'jeweller', 'jewelry store', 'jewellery shop'],
    words: ['jewelry', 'jewellery', 'jewelers', 'jewellers', 'diamonds', 'diamond', 'gold', 'goldsmith', 'guldsmed', 'schmuck', 'bijouterie'],
  },
  {
    slug: 'furniture-stores',
    name: 'Furniture stores',
    singular: 'furniture store',
    tags: ['shop=furniture', 'shop=interior_decoration'],
    keywords: ['furniture store', 'furniture shop', 'interior design shop'],
    words: ['furniture', 'interiors', 'interior', 'home', 'living', 'design', 'sofa', 'beds', 'møbler', 'möbel'],
  },
  {
    slug: 'bike-shops',
    name: 'Bike shops',
    singular: 'bike shop',
    tags: ['shop=bicycle'],
    keywords: ['bike shop', 'bicycle shop', 'cycle shop'],
    words: ['bike', 'bikes', 'bicycle', 'bicycles', 'cycle', 'cycles', 'cycling', 'cykler', 'fahrrad', 'velo'],
  },
  {
    slug: 'pet-shops',
    name: 'Pet shops and groomers',
    singular: 'pet shop',
    tags: ['shop=pet', 'shop=pet_grooming'],
    keywords: ['pet shop', 'pet store', 'dog groomer', 'pet grooming'],
    words: ['pet', 'pets', 'dog', 'dogs', 'cat', 'cats', 'grooming', 'paws', 'animal', 'aquarium'],
  },
  {
    slug: 'tattoo-studios',
    name: 'Tattoo studios',
    singular: 'tattoo studio',
    tags: ['shop=tattoo'],
    keywords: ['tattoo studio', 'tattoo shop', 'tattoo parlor'],
    words: ['tattoo', 'tattoos', 'ink', 'studio', 'piercing'],
  },
  {
    slug: 'coworking-spaces',
    name: 'Coworking spaces',
    singular: 'coworking space',
    tags: ['amenity=coworking_space', 'office=coworking'],
    keywords: ['coworking', 'coworking space', 'shared office'],
    words: ['coworking', 'cowork', 'work', 'works', 'workspace', 'space', 'spaces', 'hub', 'office', 'offices', 'lab'],
  },
];

const BY_SLUG = new Map(TRADES.map((t) => [t.slug, t]));
const BY_TAG = new Map(TRADES.flatMap((t) => t.tags.map((tag) => [tag, t] as const)));

export function tradeBySlug(slug: string): Trade | undefined {
  return BY_SLUG.get(slug);
}

/** The trade for an OpenStreetMap category, `amenity=dentist`. */
export function tradeForCategory(category: string | null | undefined): Trade | undefined {
  if (!category) return undefined;
  return BY_TAG.get(category.trim().toLowerCase());
}

const KEYWORDS = TRADES.flatMap((t) => t.keywords.map((k) => ({ k, t })))
  // Longest first, so "dental clinic" wins over "clinic".
  .sort((a, b) => b.k.length - a.k.length);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KEYWORD_RES = KEYWORDS.map(({ k, t }) => ({ re: new RegExp(`(^|[^a-z])${escape(k)}(s|es)?($|[^a-z])`), t }));

/** The trade a local search's niche names, "dentists" or "emergency dentist". */
export function tradeForNiche(niche: string | null | undefined): Trade | undefined {
  if (!niche) return undefined;
  const n = niche.trim().toLowerCase();
  return KEYWORD_RES.find(({ re }) => re.test(n))?.t;
}
