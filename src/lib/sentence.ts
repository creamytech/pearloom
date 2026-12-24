// "Noor and Teddy are getting married on June 12 at the Glasshouse in
// Hudson, about 120 people, $30k." Read in the browser as it is typed:
// nothing is sent anywhere, and anything not understood is simply asked.
export interface Heard { occasion?: string; a?: string; b?: string; date?: string; time?: string; venue?: string; city?: string; total?: number; people?: number }

const KINDS: [RegExp, string][] = [
  [/\bbachelorette|\bhen (do|party|weekend)/i, 'bachelorette-party'], [/\bbachelor\b|\bstag (do|party|weekend)/i, 'bachelor-party'],
  [/\bbridal shower|\bwedding shower/i, 'bridal-shower'], [/\bbridal lunch/i, 'bridal-luncheon'], [/\brehearsal/i, 'rehearsal-dinner'], [/\bwelcome (party|drinks|dinner)/i, 'welcome-party'],
  [/\bvow renewal|\brenew(ing)? (our|their) vows/i, 'vow-renewal'], [/\banniversary/i, 'anniversary'], [/\bengagement|\bgot engaged|\bjust engaged|\bare engaged/i, 'engagement'],
  [/\bgender reveal/i, 'gender-reveal'], [/\bsip (and|&|n) see/i, 'sip-and-see'], [/\bbaby shower/i, 'baby-shower'], [/\bhouse ?warming|\bnew (home|house|place)\b/i, 'housewarming'],
  [/\bquince/i, 'quinceanera'], [/\bbar mitzvah/i, 'bar-mitzvah'], [/\bbat mitzvah|\bb['’]?not mitzvah/i, 'bat-mitzvah'], [/\bbaptism|\bchristening/i, 'baptism'], [/\bfirst communion|\b1st communion/i, 'first-communion'], [/\bconfirmation\b/i, 'confirmation'],
  [/\bmemorial|\bcelebration of life|\bin memory of|\bpassed away/i, 'memorial'], [/\bfuneral|\bburial/i, 'funeral'], [/\breunion/i, 'reunion'], [/\bgraduat/i, 'graduation'], [/\bretir(ing|ement|es)/i, 'retirement'],
  [/\bsweet (sixteen|16)|\b(turns|turning) (sixteen|16)\b|\b16th birthday/i, 'sweet-sixteen'], [/\bfirst birthday|\b1st birthday|\b(turns|turning) (one|1)\b/i, 'first-birthday'],
  [/\b([3-9]0|100)(th)? birthday|\b(turns|turning) ([3-9]0|100|thirty|forty|fifty|sixty|seventy|eighty|ninety|a hundred)\b|\b(thirtieth|fortieth|fiftieth|sixtieth|seventieth|eightieth|ninetieth|hundredth) birthday/i, 'milestone-birthday'],
  [/\bbirthday|\bb-?day\b|\bturn(s|ing) \d+/i, 'birthday'], [/\bmorning[- ]after|\bpost-wedding brunch|\bfarewell brunch/i, 'brunch'], [/\bwedding|\bmarried|\bmarrying|\bmarry\b|\bget(ting)? hitched|\belop/i, 'wedding'],
];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const pad = (n: number) => String(n).padStart(2, '0');

export function dateIn(s: string, now: Date): [iso: string, match: string] | null {
  const build = (y: number | undefined, m: number, d: number, match: string): [string, string] | null => {
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    let year = y ?? now.getFullYear();
    if (year < 100) year += 2000;
    if (y === undefined && Date.UTC(year, m, d) < today) year++;
    const real = new Date(Date.UTC(year, m, d));
    return real.getUTCMonth() === m && real.getUTCDate() === d && year < 2100 ? [`${year}-${pad(m + 1)}-${pad(d)}`, match] : null;
  };
  const month = (w: string) => MONTHS.findIndex((x) => x.startsWith(w.toLowerCase().slice(0, 3)));
  let m = /\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/.exec(s);
  if (m) return build(+m[1], +m[2] - 1, +m[3], m[0]);
  m = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d\\d))?(?!\\d*,\\d)`, 'i').exec(s);
  if (m) return build(m[3] ? +m[3] : undefined, month(m[1]), +m[2], m[0]);
  m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MONTH}\\b(?:,?\\s+(20\\d\\d))?`, 'i').exec(s);
  if (m) return build(m[3] ? +m[3] : undefined, month(m[2]), +m[1], m[0]);
  m = /\b(\d{1,2})\/(\d{1,2})(?:\/(20\d\d|\d\d))?\b/.exec(s);
  // US order, unless the first number can't be a month.
  if (m) return +m[1] > 12 ? build(m[3] ? +m[3] : undefined, +m[2] - 1, +m[1], m[0]) : build(m[3] ? +m[3] : undefined, +m[1] - 1, +m[2], m[0]);
  return null;
}

const NOT_NAMES = new Set(['i', 'me', 'we', 'us', 'our', 'my', 'the', 'a', 'an', 'it', 'its', 'im', 'am', 'he', 'she', 'they', 'you', 'his', 'her', 'their', 'who', 'and', 'for', 'is', 'are', 'having', 'planning', 'throwing', 'hosting', 'family', 'friends', 'party', 'wedding', 'please', 'help', 'mom', 'dad', 'fiance', 'fiancé', 'fiancée', 'partner', 'husband', 'wife', 'food', 'drinks', 'dinner', 'ceremony', 'reception', 'dancing', 'bride', 'groom', ...MONTHS, 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
const W = "[\\p{L}][\\p{L}'’.-]*", isName = (s: string) => !!s && s.split(/\s+/).every((w) => !NOT_NAMES.has(w.toLowerCase().replace(/['’.]/g, '')));
const cap = (s: string) => s.trim().replace(/['’]s$/, '').split(/\s+/).map((w) => (w === w.toLowerCase() && w !== 'family' ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');

function namesIn(s: string, pairish: boolean): Pick<Heard, 'a' | 'b'> {
  const tries: RegExp[] = [
    // "Noor Haddad and Teddy Quill", with capitals
    new RegExp(`(?<![\\p{L}])(\\p{Lu}[\\p{L}'’-]*(?:\\s\\p{Lu}[\\p{L}'’-]*)?)\\s*(?:\\band\\b|&|\\+)\\s*(\\p{Lu}[\\p{L}'’-]*(?:\\s\\p{Lu}[\\p{L}'’-]*)?)`, 'u'),
    // "noor and teddy are…", typed in a hurry
    new RegExp(`(?<![\\p{L}])(${W})\\s*(?:\\band\\b|&|\\+)\\s*(${W})(?=\\s+(?:are|get|got|will|tie|have|want|said|wedding|['’]))`, 'iu'),
    new RegExp(`^\\s*(${W})\\s*(?:\\band\\b|&|\\+)\\s*(${W})(?=\\s*(?:[,.]|$|\\son\\b|\\sat\\b|\\sin\\b))`, 'iu'),
  ];
  if (pairish) for (const re of tries) { const m = re.exec(s); if (m && isName(m[1]) && isName(cap(m[2]))) return { a: cap(m[1]), b: cap(m[2]) }; }
  if (pairish) {
    const m = new RegExp(`\\b(?:I['’]?m|I am|my name is)\\s+(${W}).*?\\b(?:marrying|engaged to|fianc[ée]+e?|partner)\\s+(${W})`, 'iu').exec(s) ?? new RegExp(`\\b(${W})\\s+is\\s+marrying\\s+(${W})`, 'iu').exec(s);
    if (m && isName(m[1]) && isName(m[2])) return { a: cap(m[1]), b: cap(m[2]) };
    // "Teddy and I": one name is better than none.
    const one = new RegExp(`(?:\\bmarrying\\s+(${W}))|(?:\\b(${W})\\s+and\\s+(?:I|me)\\b)|(?:\\b(?:me|I)\\s+and\\s+(${W}))`, 'iu').exec(s), name = one?.[1] ?? one?.[2] ?? one?.[3];
    return name && isName(name) ? { a: cap(name) } : {};
  }
  const N = `\\p{Lu}[\\p{L}'’-]*`, solo = [
    new RegExp(`\\b(the\\s+(?:${N}\\s+)+family)\\b`, 'iu'),
    new RegExp(`(?<![\\p{L}])((?:${N}\\s+){0,2}\\p{Lu}[\\p{L}-]*)['’]s\\s+(?=[^.]*(?:birthday|b-?day|shower|party|sixteen|16|quince|mitzvah|baptism|christening|communion|confirmation|memorial|funeral|graduation|retirement|life|reveal|housewarming))`, 'u'),
    new RegExp(`\\b(?:for|of|remembering|honou?ring)\\s+(?:our\\s+(?:son|daughter|friend|mom|dad|mother|father|grandmother|grandfather|grandma|grandpa|baby),?\\s+|my\\s+\\p{L}+,?\\s+)?((?:${N})(?:\\s+${N}){0,2})`, 'u'),
    new RegExp(`(?<![\\p{L}])((?:${N}\\s+){0,2}${N})\\s+(?:is\\s+|will\\s+be\\s+)?(?:turning|turns|graduating|graduates|retiring|retires|passed)`, 'u'),
    new RegExp(`(?<![\\p{L}])(${W})['’]s\\s+(?:\\p{L}+\\s+|\\d+\\p{L}*\\s+){0,2}(?:birthday|b-?day|shower|party|quince)`, 'iu'),
    new RegExp(`(?<![\\p{L}])(${W})\\s+(?:is\\s+)?(?:turning|turns|graduating|retiring)`, 'iu'),
  ];
  for (const re of solo) {
    const m = re.exec(s); if (!m) continue;
    const words = m[1].split(/\s+/); while (words.length && NOT_NAMES.has(words[0].toLowerCase()) && !/family$/i.test(m[1])) words.shift();
    const name = words.join(' ');
    if (name && (/family$/i.test(name) || isName(name))) return { a: cap(name) };
  }
  return {};
}

const PAIRISH = new Set(['wedding', 'engagement', 'vow-renewal', 'anniversary', 'rehearsal-dinner', 'welcome-party', 'brunch', 'gender-reveal', 'baby-shower']);
export function hear(text: string, now = new Date()): Heard {
  let s = ` ${text.replace(/\s+/g, ' ').trim()} `; const out: Heard = {};
  const kind = KINDS.find(([re]) => re.test(s)); if (kind) out.occasion = kind[1];
  const cut = (match: string, by = ' ; ') => { s = s.replace(match, by); };

  const day = dateIn(s, now); if (day) { out.date = day[0]; cut(day[1]); }
  s = s.replace(/\b(?:on\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)day\b,?/gi, ' ; ');
  const money = /\bbudget (?:of |is |around |about )?\$?\s?(\d[\d,]*(?:\.\d+)?)\s?(k\b)?/i.exec(s) ?? /\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k\b|thousand|grand)?/i.exec(s) ?? /\b(\d[\d,]*(?:\.\d+)?)\s?(k\b|thousand|grand)?\s?(?:dollars|bucks|usd|budget)\b/i.exec(s) ?? /\b(\d{1,3}(?:\.\d)?)(k)\b/i.exec(s);
  if (money) { const n = parseFloat(money[1].replace(/,/g, '')) * (money[2] ? 1000 : 1); if (n >= 100 && n < 1e7) { out.total = Math.round(n); cut(money[0]); } }
  const people = /\b(\d{1,4})\s?(?:-\s?\d+\s)?(?:guests|people|friends|of us|of our|invit\w*|ppl)\b/i.exec(s); if (people && +people[1] > 1) { out.people = +people[1]; cut(people[0]); }
  const time = /\b(?:at |from |around |starts? at )?(\d{1,2})(?::([0-5]\d))?\s?([ap])\.?m\b\.?/i.exec(s) ?? /\bat (noon)\b/i.exec(s) ?? /\bat ([01]?\d|2[0-3]):([0-5]\d)\b/.exec(s);
  if (time) {
    if (time[1] === 'noon') out.time = '12:00 PM';
    else if (+time[1] <= 23) { const h = +time[1], p = time[3] ? time[3].toUpperCase() : h < 12 ? 'A' : 'P'; out.time = `${h % 12 || 12}:${time[2] ?? '00'} ${p}M`; }
    cut(time[0]);
  }
  Object.assign(out, namesIn(s, !out.occasion || PAIRISH.has(out.occasion)));
  if (!out.a && out.occasion) Object.assign(out, namesIn(s, !PAIRISH.has(out.occasion)));

  const stop = '(?=\\s+(?:in|on|for|with|and|near|by|at|this|next)\\s|\\s*[;,.!]|\\s*$)';
  const at = new RegExp(`\\bat\\s+((?:the\\s+|our\\s+|my\\s+)?[\\p{L}\\d][\\p{L}\\d'’&. -]*?)${stop}`, 'iu').exec(s);
  // “a barn” is a kind of place, not the name of one.
  if (at && !/^(?:(?:home|night|last|least|some|a|our wedding|the end)$|an?\s)/i.test(at[1].trim())) { const v = at[1].trim(); out.venue = /^(the|our|my)\s/i.test(v) ? cap(v.replace(/^my\s/i, 'our ')).replace(/^the/, 'The').replace(/^our/, 'Our') : cap(v); }
  for (const m of s.matchAll(/\bin\s+((?:the\s+)?[\p{L}][\p{L}'’. -]*?(?:,\s*\p{L}[\p{L}. ]*?)?)(?=\s+(?:on|for|with|and|at|this|next|about|around|we|it)\s|\s*[;,.!]|\s*$)/giu)) {
    const c = m[1].trim(), first = c.split(/[\s,]/)[0].toLowerCase();
    if (MONTHS.some((x) => x.startsWith(first.slice(0, 3)) && (first === x || first.length === 3)) || /^(the (summer|spring|fall|autumn|winter|morning|evening|afternoon|garden|park|fall)|spring|summer|fall|autumn|winter|loving|memory|love|a|an|our|my|about|early|late|two|three|six|total|person)\b/i.test(c)) continue;
    out.city = c.split(/,\s*/).map((x) => (x.length === 2 ? x.toUpperCase() : cap(x))).join(', '); break;
  }
  return out;
}
