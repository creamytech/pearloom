/**
 * Reads what someone says about their event and works out the place: what stands
 * there, what grows there, what light it is in, and which style suits it. Runs
 * in the browser as they type, so nothing leaves it. What it doesn't recognize
 * it leaves alone, and every choice can be changed by hand afterwards.
 */
import { SCENE, type Building, type Extra, type Hour, type Scene, type Season, type Setting, type Style, type Tree, type Moment } from './scene';
import { occasion } from './occasions';

type Bit = Partial<Omit<Scene, 'seed' | 'extras'>> & { south?: boolean };
const W = '(?:^|[^\\p{L}])(?:', E = ')(?![\\p{L}])', re = (s: string) => new RegExp(W + s + E, 'iu');
const p = (setting: Setting, building: Building, trees: Tree[], wall?: string, roof?: string, more: Bit = {}): Bit => ({ setting, building, trees, ...(wall ? { wall } : {}), ...(roof ? { roof } : {}), ...more });

const WHITE = '#fbf8f2', TERRA = '#bd7352', SLATE = '#66707b', SHINGLE = '#a9a297', BRICK = '#b5735a';
/** Named places. The first that matches wins, so towns come before the countries they are in. */
const PLACES: [RegExp, Bit][] = [
  [re('tusc\\w+|florence|siena|chianti|umbria\\w*|val d.orcia|ital(?:y|ian)|rome|puglia|sicily'), p('vineyard', 'villa', ['cypress', 'olive'], '#eadbc0', TERRA)],
  [re('lake como|como|bellagio|lake garda'), p('lake', 'villa', ['cypress'], '#efe0c4', TERRA)],
  [re('amalfi|positano|ravello|capri|cinque terre'), p('beach', 'villa', ['cypress', 'olive'], '#f2d9bd', TERRA)],
  [re('provence|avignon|aix|c[oô]te d.azur|french riviera'), p('garden', 'villa', ['cypress', 'olive'], '#ead9b9', '#c08a68')],
  [re('bordeaux|burgundy|champagne|loire|french ch[aâ]teau|ch[aâ]teau'), p('vineyard', 'manor', ['oak'], '#eee4d1', '#5c6773')],
  [re('paris|france|french'), p('city', 'city', ['birch'], '#efe6d6', '#6b7580')],
  [re('santorini|mykonos|greece|greek|paros|crete|athens'), p('beach', 'chapel', ['olive', 'cypress'], '#fdfcf9', '#3f74ad', { accent: '#2f66a3' })],
  [re('spain|spanish|mallorca|majorca|ibiza|seville|barcelona|andalusia|portugal|algarve|lisbon|sintra'), p('garden', 'villa', ['olive', 'palm'], WHITE, '#c17a55')],
  [re('scot(?:land|tish)|highlands|edinburgh|isle of skye'), p('mountain', 'manor', ['pine', 'birch'], '#b9b2a6', '#545d66')],
  [re('ireland|irish|dublin|galway|kerry'), p('garden', 'manor', ['oak'], '#cfc6b6', '#59626a')],
  [re('cotswolds?|england|english|sussex|surrey|yorkshire|cornwall|kent|oxford\\w*'), p('garden', 'manor', ['oak', 'birch'], '#e2cfa9', '#8b8172')],
  [re('london'), p('city', 'city', ['birch'], '#e9dfcf', '#5f6a75')],
  [re('switzerland|swiss|austria\\w*|bavaria|alps|dolomites|zermatt'), p('mountain', 'lodge', ['pine'], '#a37d58', '#5a5148')],
  [re('norway|sweden|swedish|iceland|finland|copenhagen|denmark'), p('mountain', 'cottage', ['pine', 'birch'], '#a5463b', '#4f565e')],
  [re('jaipur|udaipur|rajasthan|jodhpur|agra|delhi|india\\w*|mumbai|goa'), p('garden', 'palace', ['palm'], '#f3dcc3', '#c98a5b', { ceremony: 'mandap', flowers: ['#f2a03d', '#e8622c', '#fbe6c8'], accent: '#b3263e' })],
  [re('morocc\\w+|marrakech|marrakesh|fez'), p('desert', 'palace', ['palm', 'olive'], '#dda07a', '#5c8f86')],
  [re('dubai|abu dhabi|istanbul|turk(?:ey|ish)'), p('garden', 'palace', ['palm', 'cypress'], '#f4ece0', '#6f97a6')],
  [re('japan\\w*|kyoto|tokyo|nara'), p('garden', 'lodge', ['blossom', 'birch'], '#e8ddca', '#535a5e')],
  [re('bali|ubud|thailand|phuket|maldives|fiji|seychelles|tahiti|bora bora'), p('beach', 'lodge', ['palm'], '#c9a477', '#8a7355')],
  [re('hawai.?i\\w*|maui|oahu|kauai|honolulu|big island'), p('beach', 'lodge', ['palm'], '#d8bd95', '#6f7f6b', { flowers: ['#f7b3a1', '#fff5ec', '#ef7f6d'] })],
  [re('tulum|cancun|cabo|los cabos|mexico|mexican|oaxaca|san miguel(?: de allende)?|puerto vallarta|sayulita'), p('garden', 'villa', ['palm', 'cactus'], '#efc9a2', '#c4683f', { flowers: ['#ef6f8e', '#ffb35c', '#fff3df'], accent: '#c2375a' })],
  [re('caribbean|jamaica|bahamas|barbados|aruba|turks and caicos|st\\.? lucia|puerto rico|dominican|punta cana|key west|florida keys'), p('beach', 'cottage', ['palm'], '#f6e6cf', '#7fa6a9')],
  [re('miami|florida|naples|palm beach|tampa|sarasota'), p('beach', 'villa', ['palm'], '#fbeee0', '#cf8f6c')],
  [re('sonoma|napa|healdsburg|paso robles|temecula|santa ynez|willamette|walla walla|finger lakes|mendoza|barossa|yarra|hunter valley|stellenbosch|franschhoek'), p('vineyard', 'barn', ['olive', 'oak'], '#e9dfce', '#7c848b')],
  [re('santa barbara|san diego|los angeles|l\\.?a\\.?|malibu|ojai|palos verdes|orange county|california'), p('garden', 'villa', ['palm', 'olive'], '#f8efe2', TERRA)],
  [re('big sur|carmel|monterey|mendocino|half moon bay'), p('beach', 'lodge', ['pine'], '#9b8266', '#5d625e')],
  [re('palm springs|joshua tree|scottsdale|phoenix|sedona|tucson|arizona|marfa|santa fe|new mexico|taos|moab|utah|las vegas|vegas|nevada'), p('desert', 'villa', ['cactus', 'palm'], '#e9cda9', '#c47c56')],
  [re('texas|austin|hill country|fredericksburg|dripping springs|san antonio|houston|dallas'), p('farm', 'barn', ['oak'], '#eae0cf', '#8c9196')],
  [re('aspen|vail|telluride|breckenridge|colorado|denver|montana|bozeman|big sky|wyoming|jackson hole|idaho|sun valley|park city|banff|whistler|canadian rockies|rockies'), p('mountain', 'lodge', ['pine', 'birch'], '#9a7450', '#4f555a')],
  [re('lake tahoe|tahoe|lake placid|adirondacks?|lake george|lake michigan|door county|minnesota|wisconsin|finger lake|lake'), p('lake', 'lodge', ['pine', 'birch'], '#a07b58', '#56605f')],
  [re('seattle|portland, or\\w*|oregon|washington state|vancouver|olympic peninsula|san juan islands|pacific northwest'), p('forest', 'lodge', ['pine'], '#94765a', '#4d5654')],
  [re('nantucket|martha.?s vineyard|cape cod|hamptons|montauk|newport|rhode island|block island'), p('beach', 'cottage', ['pine'], SHINGLE, '#7d7a74', { flowers: ['#a9bfe0', '#ffffff', '#7f9fd1'], accent: '#33507a' })],
  [re('maine|bar harbor|portland, maine|new hampshire|vermont|stowe|new england|connecticut|litchfield|berkshires?|massachusetts'), p('farm', 'barn', ['oak', 'birch'], '#f3eee4', '#6a6f73')],
  [re('hudson(?: valley)?|catskills?|rhinebeck|beacon|woodstock|upstate'), p('farm', 'barn', ['oak', 'birch'], '#a55b48', '#636a6f')],
  [re('brooklyn|manhattan|new york(?: city)?|nyc|queens|boston|philadelphia|philly|chicago|san francisco|washington,? d\\.?c\\.?|toronto|montreal|baltimore|pittsburgh|detroit|minneapolis'), p('city', 'city', ['birch'], '#c9876c', '#59636d')],
  [re('charleston|savannah|new orleans|louisiana|south carolina|georgia|atlanta|nashville|tennessee|kentucky|louisville|virginia|charlottesville|north carolina|asheville|alabama|mississippi'), p('garden', 'manor', ['oak'], WHITE, '#5e6872')],
  [re('sydney|byron bay|melbourne|australia|gold coast|perth'), p('beach', 'cottage', ['palm'], '#f7f0e4', '#8b979c', { south: true })],
  [re('new zealand|queenstown|wanaka'), p('mountain', 'lodge', ['pine'], '#a48a68', '#565d60', { south: true })],
  [re('cape town|south africa'), p('vineyard', 'manor', ['oak', 'olive'], WHITE, '#6e6a60', { south: true })],
  [re('buenos aires|argentina|chile|patagonia|brazil|rio'), p('garden', 'villa', ['palm'], '#f6e9d4', '#bd7a59', { south: true })],
];
/** Kinds of place. These win over the town they are in: a barn in Tuscany is a barn. */
const KINDS: [RegExp, Bit & { open?: boolean }][] = [
  [re('villa|hacienda|finca|palazzo|masseria|casa'), { building: 'villa' }],
  [re('vineyard|winery|vines|wine country'), { setting: 'vineyard' }],
  [re('barn|farm\\w*|ranch|orchard|stables?|silo'), { building: 'barn', setting: 'farm' }],
  [re('greenhouse|glass ?house|conservatory|botanic\\w*(?: gardens?)?|orangery'), { building: 'glasshouse', setting: 'garden' }],
  [re('church|chapel|cathedral|parish|abbey|basilica'), { building: 'chapel' }],
  // No steeple here: a stone front with columns.
  [re('synagogue|shul|(?:temple )?beth \\w+|temple (?:israel|emanu-?el|sinai|shalom|judea)'), { building: 'manor' }],
  [re('palace|mahal|haveli|temple|mandir|gurdwara|mosque'), { building: 'palace' }],
  [re('mansion|manor|estate|plantation|castle|country house|museum|library|city hall|courthouse|country club|golf club|historic home'), { building: 'manor' }],
  [re('tents?|marquee'), { building: 'tent' }], [re('field|meadow'), { building: 'tent', open: true }],
  [re('cabins?|lodge|a-?frame|chalet|camp(?:ground|site|ing)?|summer camp|treehouse'), { building: 'lodge' }],
  [re('back ?(?:yard|garden)|our (?:house|home|place|garden|yard)|(?:mom|dad|mum|grandma|parents|their)\\w*.? (?:house|home|place|yard|garden)|cottage|at home|front yard|house'), { building: 'cottage', setting: 'garden' }],
  [re('rooftop|loft|warehouse|downtown|brownstone|townhouse|city|restaurant|bistro|caf[eé]|brewery|bar|hotel'), { building: 'city', setting: 'city' }],
  [re('ballroom|banquet hall|hall|community center|vfw|indoors?|theat(?:er|re)|studio|gallery|church basement|living room|apartment'), { setting: 'room', building: 'none' }],
  [re('beach\\w*|ocean\\w*|seaside|sea|coast\\w*|shore|island|sand'), { setting: 'beach' }],
  [re('lake\\w*|pond|river\\w*|waterfront|boathouse|dock'), { setting: 'lake' }],
  [re('mountains?|mountaintop|ski|alpine|summit|ridge'), { setting: 'mountain' }],
  [re('forest|woods?|woodland|redwoods?|national park'), { setting: 'forest' }],
  [re('desert|dunes?|canyon|mesa'), { setting: 'desert' }],
  [re('garden|park|lawn|arboretum'), { setting: 'garden' }],
];
const GROWS: [RegExp, Tree][] = [[re('cypress\\w*'), 'cypress'], [re('olive trees?|olive grove|olives'), 'olive'], [re('oaks?|maples?|elms?|live oak'), 'oak'], [re('pines?|firs?|evergreens?|redwoods?|christmas'), 'pine'], [re('palms?|palm trees?|tropical'), 'palm'], [re('birch\\w*|aspens?'), 'birch'], [re('cherry blossoms?|blossoms?|magnolias?|dogwoods?|sakura'), 'blossom'], [re('cact(?:us|i)|saguaros?'), 'cactus']];
const THINGS: [RegExp, Extra][] = [
  [re('dogs?|golden retriever|pup(?:py|pies)?|corgi|labs?|labrador|retriever|golden|poodle|doodle|goldendoodle|beagle|dachshund|pug|bulldog|terrier|husky|spaniel|rescue|mutt|shepherd'), 'dog'], [re('cats?|kitt(?:y|en)s?|tabby'), 'cat'],
  [re('vintage car|classic car|old car|convertible|mustang|porsche|cars?'), 'car'], [re('camper ?van|vw|van life|vans?|rv|road ?trips?'), 'van'], [re('bik(?:e|es|ing)|bicycles?|cycl\\w+|tandem'), 'bicycle'],
  [re('sail\\w*|yacht|regatta'), 'sailboat'], [re('row(?:boat|ing)|cano\\w+|kayak\\w*|crew team'), 'rowboat'], [re('pianos?|pianist|jazz|music(?:ian)?s?|singer'), 'piano'], [re('bonfire|camp ?fire|s.?mores|camping'), 'campfire'],
  [re('picnics?'), 'picnic'], [re('stars|stargaz\\w+|telescope|astronom\\w+|space|planets?'), 'telescope'], [re('surf\\w*'), 'surfboards'], [re('hot.?air balloons?|ballooning'), 'hotairballoon'], [re('balloons?'), 'balloons'], [re('cake|dessert'), 'cake'],
  [re('open bar|cocktails?|bartender|margaritas?|whiske?y'), 'bar'], [re('danc\\w+|dj|disco'), 'dancefloor'], [re('band|concert|stage|karaoke|play'), 'stage'], [re('parasols?|umbrellas?'), 'umbrella'],
];
const FUR: [RegExp, string][] = [[re('black (?:lab|dog|cat|poodle)|black'), '#33302e'], [re('golden|yellow lab|goldendoodle|corgi|orange (?:cat|tabby)|ginger'), '#d29a55'], [re('chocolate|brown|dachshund'), '#7a4f35'], [re('white (?:dog|cat|poodle)|samoyed|maltese|bichon'), '#f3eee5'], [re('husky|gr[ae]y|tabby'), '#8e8f93']];
/** Color words, each a set of three flowers and one accent. */
const HUES: [RegExp, [string, string, string], string][] = [
  [re('sage|eucalyptus|greenery|green|olive green|emerald'), ['#dfe6cf', '#ffffff', '#a9bf93'], '#4f6a4d'], [re('dusty blue|powder blue|light blue|french blue|blue'), ['#b9cbe4', '#ffffff', '#8fabd3'], '#3d5f8f'], [re('navy|midnight blue'), ['#ffffff', '#dfe6f0', '#9fb3d1'], '#22355a'],
  [re('blush|dusty rose|pink|rose|ballet'), ['#f5cfd0', '#fff7f4', '#e59aa5'], '#b0526a'], [re('hot pink|fuchsia|magenta'), ['#f0669b', '#ffd3e3', '#d9307a'], '#b01c60'], [re('burgundy|wine|maroon|oxblood|merlot|cranberry'), ['#8f2c3f', '#f0d3cd', '#b95160'], '#6e1f30'],
  [re('red|crimson|scarlet'), ['#cc3a35', '#fff3ec', '#e9756a'], '#a3231f'], [re('terracotta|rust|burnt orange|copper|clay'), ['#d58a5f', '#fbe9d9', '#b9603f'], '#9a4a2c'], [re('orange|marigold|apricot|peach|coral'), ['#f7b27a', '#fff1e0', '#ef8a5c'], '#b85529'],
  [re('yellow|mustard|sunflowers?|gold(?:en(?! retriever| hour| doodle| lab))?|lemon'), ['#f4cf6a', '#fff8e1', '#e2a93c'], '#9a6d17'], [re('lavender|lilac|purple|violet|plum|mauve'), ['#cdbbe3', '#fbf6ff', '#a58bcb'], '#684b92'], [re('teal|turquoise|aqua|seafoam|mint'), ['#bfe3dc', '#ffffff', '#83c4bb'], '#256a68'],
  [re('white|ivory|cream|all white|champagne'), ['#fffdf8', '#f7efe2', '#efe2cc'], '#8a744f'], [re('black and white|black tie|monochrome'), ['#ffffff', '#f3f1ed', '#dcd8d1'], '#26282c'],
];
/** What a building can be made of or painted. “A red barn” is a red barn, even in Vermont where most of ours are white. */
const PAINT: [string, string][] = [
  ['brick', BRICK], ['red|crimson|burgundy', '#a5453a'], ['white', '#fbf9f4'], ['cream|ivory', '#f3e8d2'], ['yellow|golden', '#efd189'], ['navy', '#40516d'], ['blue', '#93adc6'], ['sage|green', '#93a78c'], ['pink|coral', '#efc0b6'],
  ['black|charcoal', '#3d3e42'], ['gr[ae]y|silver', '#a9abaa'], ['purple|lavender|lilac', '#b3a3cb'], ['terracotta|adobe|orange', '#d49a73'], ['stone|limestone|fieldstone|cobblestone', '#cfc5b1'], ['brown|cedar|log|wood(?:en)?|timber|shingled?', '#94704f'],
];
const PAINTED = re(`(${PAINT.map(([w]) => w).join('|')})(?:[\\s-]+(?:brick|stone|wood(?:en)?|clapboard|shingled?|painted|old|little|small|big|tiny|historic|rustic|restored|family|country|dairy|horse))*[\\s-]+(?:barn|farm ?house|farm|house|home|cottage|church|chapel|cathedral|villa|manor|mansion|estate|castle|palace|temple|synagogue|lodge|cabin|chalet|a-?frame|brownstone|townhouse|warehouse)s?`);
const MOOD: [RegExp, Style][] = [
  [re('gatsby|art deco|glam\\w*|black.?tie|gala|opulent|jewel tones?|maharaja|royal|luxur\\w+'), 'gilded'], [re('candle\\w*|moody|romantic night|midnight|new year\\w*|by candlelight'), 'candlelit'],
  [re('watercolou?r|painterly|whimsical|storybook|wildflowers?|cottagecore|boho|bohemian'), 'watercolor'], [re('literary|vintage|old.?world|antique|engraved|letterpress|heritage|academia|bookish|books?'), 'ink'],
  [re('minimal\\w*|modern|clean|simple|sleek|all white|scandinavian|contemporary'), 'porcelain'], [re('kids?|playful|toy|claymation|cartoon|circus|carnival'), 'clay'], [re('paper|origami|pop.?up|craft\\w*|handmade'), 'papercut'],
];
const MONTH: [RegExp, number][] = ['jan(?:uary)?', 'feb(?:ruary)?', 'mar(?:ch)?', 'apr(?:il)?', 'may', 'june?', 'july?', 'aug(?:ust)?', 'sept?(?:ember)?', 'oct(?:ober)?', 'nov(?:ember)?', 'dec(?:ember)?'].map((m, i) => [re(m), i]);
const SEASON: Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];

/** What suits each kind of event when nobody has said otherwise. */
const EVENT: Record<string, Bit & { extras?: Extra[]; styles?: Style[] }> = {
  wedding: { styles: ['natural', 'watercolor', 'porcelain', 'natural'] }, engagement: { ceremony: 'none', dining: 'round', extras: ['bar'], styles: ['natural', 'porcelain'] }, 'vow-renewal': { styles: ['watercolor', 'natural'] },
  anniversary: { ceremony: 'none', extras: ['cake'], styles: ['natural', 'ink'] }, 'rehearsal-dinner': { ceremony: 'none', hour: 'dusk', styles: ['candlelit', 'natural'] }, 'welcome-party': { ceremony: 'none', dining: 'round', extras: ['bar', 'campfire'], hour: 'dusk', styles: ['natural'] }, brunch: { ceremony: 'none', dining: 'round', hour: 'day', styles: ['watercolor', 'natural'] },
  'bachelorette-party': { ceremony: 'none', dining: 'none', extras: ['van', 'umbrella', 'bar'], setting: 'beach', building: 'cottage', trees: ['palm'], styles: ['clay', 'natural'] }, 'bachelor-party': { ceremony: 'none', dining: 'none', extras: ['campfire', 'van', 'rowboat'], setting: 'lake', building: 'lodge', trees: ['pine'], styles: ['natural', 'clay'] },
  'bridal-shower': { ceremony: 'none', dining: 'round', building: 'glasshouse', extras: ['cake', 'balloons'], hour: 'day', styles: ['watercolor', 'papercut'] }, 'bridal-luncheon': { ceremony: 'none', dining: 'long', building: 'glasshouse', hour: 'day', styles: ['watercolor'] },
  birthday: { ceremony: 'none', dining: 'round', building: 'cottage', extras: ['balloons', 'cake', 'dancefloor'], styles: ['papercut', 'natural'] }, 'first-birthday': { ceremony: 'none', dining: 'round', building: 'cottage', extras: ['balloons', 'cake', 'picnic'], hour: 'day', styles: ['clay', 'papercut'] }, 'sweet-sixteen': { ceremony: 'none', dining: 'round', building: 'tent', extras: ['dancefloor', 'balloons', 'cake'], hour: 'dusk', styles: ['clay', 'papercut'] }, 'milestone-birthday': { ceremony: 'none', extras: ['cake', 'piano', 'balloons'], styles: ['natural', 'ink'] },
  'baby-shower': { ceremony: 'none', dining: 'round', building: 'cottage', extras: ['balloons', 'cake', 'picnic'], season: 'spring', hour: 'day', styles: ['papercut', 'clay'] }, 'gender-reveal': { ceremony: 'none', dining: 'none', building: 'cottage', extras: ['balloons', 'cake', 'picnic'], hour: 'day', styles: ['papercut', 'clay'] }, 'sip-and-see': { ceremony: 'none', dining: 'none', building: 'cottage', extras: ['crib', 'picnic'], hour: 'day', styles: ['watercolor'] }, housewarming: { ceremony: 'none', dining: 'long', building: 'cottage', extras: ['bar'], styles: ['papercut', 'natural'] },
  quinceanera: { ceremony: 'ring', dining: 'round', building: 'manor', extras: ['dancefloor', 'cake'], flowers: ['#f2a7be', '#fff2f5', '#e0708f'], accent: '#a8345f', styles: ['gilded', 'natural'] }, 'bar-mitzvah': { ceremony: 'none', building: 'manor', dining: 'round', extras: ['dancefloor', 'bar'], styles: ['ink', 'natural'] }, 'bat-mitzvah': { ceremony: 'none', building: 'manor', dining: 'round', extras: ['dancefloor', 'cake'], styles: ['porcelain', 'natural'] },
  baptism: { building: 'chapel', ceremony: 'none', dining: 'round', hour: 'day', styles: ['porcelain', 'watercolor'] }, 'first-communion': { building: 'chapel', ceremony: 'none', dining: 'round', hour: 'day', styles: ['porcelain', 'watercolor'] }, confirmation: { building: 'chapel', ceremony: 'none', dining: 'round', hour: 'day', styles: ['ink', 'porcelain'] },
  graduation: { ceremony: 'none', dining: 'round', building: 'manor', extras: ['stage', 'balloons'], hour: 'day', styles: ['natural', 'papercut'] }, retirement: { ceremony: 'none', dining: 'long', building: 'cottage', setting: 'lake', extras: ['rowboat', 'cake'], styles: ['watercolor', 'natural'] }, reunion: { ceremony: 'none', dining: 'long', building: 'lodge', setting: 'lake', trees: ['oak', 'pine'], extras: ['picnic', 'campfire', 'van'], styles: ['natural', 'watercolor'] },
  memorial: { ceremony: 'none', dining: 'none', building: 'none', trees: ['oak', 'birch'], extras: ['bench'], flowers: ['#ffffff', '#eef0ea', '#d8dfd2'], accent: '#4c5b57', styles: ['watercolor', 'ink'] }, funeral: { ceremony: 'none', dining: 'none', building: 'chapel', trees: ['oak'], extras: ['bench'], flowers: ['#ffffff', '#f3f2ec', '#dfe3da'], accent: '#3f4a50', styles: ['ink', 'watercolor'] },
};

const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 9973; };
export interface About { occasion?: string; date?: string; time?: string; look?: Style; /** How far north, when we know exactly where. */ lat?: number }
/** The scene for a sentence. The same words always give the same place. */
export function readPlace(text: string, about: About = {}): { scene: Scene; heard: string[]; hued: boolean } {
  const o = occasion(about.occasion ?? 'wedding'), ev = EVENT[o.id] ?? { ceremony: 'none' as const, styles: ['natural' as Style] }, heard: string[] = [], seed = 1 + hash(text.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim() || o.id);
  const { extras: evExtras = [], styles = ['natural'], south: _s, ...evBit } = ev as Bit & { extras?: Extra[]; styles?: Style[] };
  const s: Scene = { ...SCENE, extras: [], ...evBit, seed } as Scene; let south = false;
  const hit = (r: RegExp) => { const m = r.exec(text); if (m) heard.push(m[0].replace(/^[^\p{L}\d]+/u, '').trim()); return !!m; };
  const at = PLACES.find(([r]) => hit(r)); if (at) { const { south: q, ...bit } = at[1]; south = !!q; Object.assign(s, bit, o.tone === 'gentle' ? { building: evBit.building, ceremony: 'none' } : {}); }
  const kinds = KINDS.filter(([r]) => hit(r)); let built = false, placed = false;
  const land = kinds.find(([, k]) => k.setting && !k.building)?.[1].setting;
  for (const [, k] of kinds) if (k.building && !built) {
    // A field at a memorial is a field. Anywhere else it is where the tent goes.
    if (k.open && o.tone === 'gentle') { s.building = 'none'; built = true; continue; }
    s.building = k.building; built = true; if (k.building === 'none') s.setting = 'room'; else if (k.setting && !at && !land) { s.setting = k.setting; placed = true; } }
  if (land) { s.setting = land; placed = true; }
  if (placed && !at) { const T: Partial<Record<Setting, Tree[]>> = { beach: ['palm'], lake: ['pine', 'birch'], mountain: ['pine'], forest: ['pine', 'birch'], desert: ['cactus'], city: ['birch'], farm: ['oak'], vineyard: ['olive', 'cypress'] }; s.trees = T[s.setting] ?? s.trees; if (!built) s.building = ({ beach: 'cottage', lake: 'lodge', mountain: 'lodge', forest: 'lodge', desert: 'villa', city: 'city', farm: 'barn', vineyard: 'villa' } as Partial<Record<Setting, Building>>)[s.setting] ?? s.building; }
  if (!at) { const own: Partial<Record<Building, [string, string]>> = { barn: ['#a9604d', '#666d72'], cottage: ['#f3ece0', '#75808a'], chapel: ['#fbf9f4', '#5d6872'], manor: [WHITE, SLATE], lodge: ['#a07b58', '#56605f'], city: [BRICK, '#5d6771'], palace: ['#f3e2cb', '#c98a5b'], tent: ['#fcf9f2', '#fcf9f2'], glasshouse: ['#fbfaf6', '#fbfaf6'] }; const c = own[s.building]; if (c) [s.wall, s.roof] = c; }
  const coat = PAINTED.exec(text)?.[0] ?? ''; if (hit(PAINTED)) s.wall = PAINT.find(([w]) => re(w).test(coat))![1];
  if (s.building === 'city' && s.setting !== 'city') s.setting = 'city'; if (s.building === 'tent' || s.building === 'glasshouse') { s.wall = '#fcf9f2'; s.roof = '#fcf9f2'; }
  if (/mitzvah/.test(o.id) && s.building === 'palace') s.building = 'manor';
  const T = GROWS.filter(([r]) => hit(r)).map(([, t]) => t); if (T.length) s.trees = T.slice(0, 2);
  // When.
  const m = about.date ? Number(about.date.slice(5, 7)) - 1 : MONTH.find(([r]) => hit(r))?.[1], word = (['spring', 'summer', 'winter'] as const).find((x) => hit(re(x))) ?? (hit(re('autumn|fall')) ? 'autumn' : undefined);
  if (about.lat) south = about.lat < 0;
  if (word) s.season = word; else if (m !== undefined && m >= 0) s.season = SEASON[south ? (m + 6) % 12 : m]; if (hit(re('snow\\w*|christmas|ski'))) s.season = 'winter';
  // With nobody saying what grows there, it's whatever would.
  if (!at && !T.length && !placed) { if (about.lat) s.trees = Math.abs(about.lat) < 27 ? ['palm', 'oak'] : Math.abs(about.lat) > 50 ? ['birch', 'oak'] : ['oak']; else if (s.season === 'winter' && s.trees.includes('olive')) s.trees = ['pine', 'birch']; }
  // Winter means snow here, and there's none by the sea, in the desert, or anywhere a palm tree stands.
  if (s.season === 'winter' && (['beach', 'desert', 'city', 'room'].includes(s.setting) || s.trees.some((t) => ['palm', 'cactus', 'olive'].includes(t)) || (about.lat && Math.abs(about.lat) < 34)) && !hit(re('snow\\w*'))) s.season = 'summer';
  if (s.season === 'spring' && s.trees[0] === 'oak' && !T.length) s.trees = ['blossom', 'oak']; if (s.season === 'autumn' && !at && !T.length && s.setting === 'garden') s.trees = ['oak', 'birch'];
  const hour: Hour | undefined = hit(re('sunset|golden hour|late afternoon')) ? 'golden' : hit(re('dusk|twilight|evening')) ? 'dusk' : hit(re('night|midnight|candle\\w*')) ? 'night' : hit(re('morning|noon|brunch|lunch|midday')) ? 'day' : about.time ? (Number(about.time.slice(0, 2)) >= 20 ? 'night' : Number(about.time.slice(0, 2)) >= 18 ? 'dusk' : Number(about.time.slice(0, 2)) >= 15 ? 'golden' : 'day') : undefined;
  if (hour) s.hour = hour;
  // How, and with whom.
  if (hit(re('chupp?ah|jewish|huppah')) && evBit.ceremony !== 'none') s.ceremony = 'canopy'; if (hit(re('mandap|hindu|sikh|sangeet|baraat'))) s.ceremony = 'mandap'; if (hit(re('elop\\w*|just the two of us|courthouse'))) s.dining = 'none'; if (hit(re('round tables?'))) s.dining = 'round'; if (hit(re('long tables?|family.style'))) s.dining = 'long';
  // The color of the barn isn't the color of the flowers.
  const rest = coat ? text.replace(coat, ' ') : text, hues = HUES.filter(([r]) => r.test(rest) && hit(r)); if (hues[0]) { s.flowers = [...hues[0][1]]; s.accent = hues[0][2]; if (hues[1]) { s.flowers[2] = hues[1][1][2]; } }
  const own = THINGS.filter(([r]) => hit(r)).map(([, t]) => t); if (own.includes('hotairballoon')) own.splice(own.indexOf('balloons') >>> 0, own.includes('balloons') ? 1 : 0); s.extras = [...new Set([...own, ...evExtras])].slice(0, 5); if (o.tone === 'gentle') s.extras = s.extras.filter((e) => !['balloons', 'dancefloor', 'cake', 'bar', 'stage'].includes(e));
  if (own.includes('dog') || own.includes('cat')) s.fur = FUR.find(([r]) => r.test(text))?.[1] ?? s.fur;
  const mood = MOOD.find(([r]) => hit(r))?.[1]; s.style = about.look ?? (mood && !(o.tone === 'gentle' && (mood === 'clay' || mood === 'gilded')) ? mood : at?.[1].building === 'palace' && o.tone !== 'gentle' ? 'gilded' : s.hour === 'night' ? 'candlelit' : styles[seed % styles.length]);
  return { scene: s, heard: [...new Set(heard.map((h) => h.toLowerCase()))].filter((h, _, all) => h && !all.some((o) => o !== h && o.split(' ').includes(h))), hued: hues.length > 0 };
}

/** Which small scene can stand in for a photo of this story. */
const TOLD: [RegExp, Moment][] = [
  [re('caf[eé]s?|coffee|tea ?(?:room|shop)|bar|pub|drinks?|date'), 'cafe'], [re('kitchen|cook\\w*|rice|pasta|bak(?:e|ed|ing|ery)|pancakes?|breakfast|recipe'), 'kitchen'], [re('drove|driv\\w+|road|hours|car|miles|highway|moved|van'), 'road'],
  [re('book\\w*|librar\\w+|school|college|university|class|study\\w*|teacher|read'), 'books'], [re('concerts?|band|play(?:ed)?|theat\\w+|stage|song|sang|sing\\w*|karaoke'), 'stage'], [re('baby|born|crib|nursery|pregnan\\w+|little one'), 'crib'],
  [re('camp\\w*|tents?|hik(?:e|ed|ing)|trail'), 'tentcamp'], [re('beach|surf\\w*|sand|island|ocean|sea'), 'beach'], [re('sail\\w*|boats?|ferry|harbor'), 'sail'], [re('mountains?|summit|ski\\w*|climb\\w*|snow'), 'mountain'],
  [re('stars?|night sky|telescope|planetarium|midnight'), 'stars'], [re('picnics?|park|blanket|meadow'), 'picnic'], [re('bik(?:e|es|ed|ing)|bicycles?|cycl\\w+'), 'bicycle'], [re('ballo+ns?'), 'balloon'],
  [re('church|chapel|wedding|married|vows'), 'chapel'], [re('city|subway|train|apartments?|flat|roommates?|office|work'), 'city'], [re('tables?|dinner|supper|chairs?|lunch|restaurant'), 'table'], [re('house|home|garden|porch|keys|moved in'), 'home'], [re('bench|walk\\w*|waited|bus stop'), 'bench'],
];
const SPARE: Moment[] = ['cafe', 'road', 'home', 'bench', 'table', 'city', 'picnic', 'stars'];
export function readMoments(told: { title: string; body: string }[], seed = 1): Moment[] {
  const used = new Set<Moment>();
  return told.map((x, i) => {
    const hits = (s: string) => TOLD.filter(([r]) => r.test(s)).map(([, m]) => m), all = [...hits(x.title), ...hits(x.body)];
    const m = all.find((k) => !used.has(k)) ?? SPARE.find((_, n) => !used.has(SPARE[(n + seed + i) % SPARE.length])) ?? SPARE[(seed + i) % SPARE.length]; used.add(m); return m;
  });
}
