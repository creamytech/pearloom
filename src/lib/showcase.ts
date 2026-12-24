/** Every kind of event, as Pearloom shows it. The photos are stand-ins from public/photos. */
import { occasion } from './occasions';
import { blankSite, type Site } from './site';

/** One of each kind of event, for its own page: what they said, who they are, where it is, the photo it opens on (and the point in it to keep), and the rest of the album. */
export const EVENTS: Record<string, [say: string, a: string, b: string, venue: string, city: string, colorway: string, cover: string, album: string]> = {
  wedding: ['a vineyard in Sonoma in September, long tables under the oaks', 'June', 'Marcus', 'Alder Vineyard', 'Healdsburg, California', 'olive', 'vest|50 30', 'hands lawn feast tent roses flowergirl'],
  engagement: ['a rooftop in Brooklyn at dusk', 'Priya', 'Sam', 'The Water Tower', 'Brooklyn, New York', 'blue', 'pride|46 40', 'cliff roses plate beach'],
  'bachelorette-party': ['a cottage on the beach, van and surfboards', 'Lucía', '', 'The pink house', 'Folly Beach, South Carolina', 'bubble', 'beach|56 40', 'cliff cake roses plate'],
  'bachelor-party': ['a cabin on Lake Tahoe, camp fire, canoe', 'Theo', '', 'Cabin nine', 'Tahoe City, California', 'sky', 'mountains|50 60', 'harbor cliff feast tent'],
  'bridal-shower': ['a glasshouse in May, blush, cake', 'Nora', '', 'The Orchid House', 'Hudson, New York', 'wisteria', 'roses|56 50', 'cake setting centerpiece vine'],
  'bridal-luncheon': ['a garden in Charleston, dogwoods, white', 'Camille', '', 'Aunt Bea’s garden', 'Charleston, South Carolina', 'garden', 'setting|50 50', 'roses vine plate magnolia'],
  'rehearsal-dinner': ['a villa in Santa Barbara at dusk, long tables', 'Elena', 'Jack', 'Casa Lumbre', 'Santa Barbara, California', 'midnight', 'feast|50 50', 'kiss balcony plate roses'],
  'welcome-party': ['a lodge in the mountains at dusk, camp fire, open bar', 'Freya', 'Tomas', 'The Trailhead', 'Telluride, Colorado', 'wheat', 'tent|50 50', 'feast beach balcony mountains'],
  brunch: ['our house in the morning, yellow, a picnic', 'Hana', 'Will', 'The parents’ place', 'Evanston, Illinois', 'peach', 'vine|50 50', 'setting plate roses sofa'],
  'vow-renewal': ['a chapel by the sea in Maine', 'Grace', 'Leon', 'Harbor Chapel', 'Camden, Maine', 'coast', 'rocks|56 40', 'shore dance smile roses'],
  anniversary: ['a cottage on the coast of Maine, a rowboat, old books', 'Ingrid', 'Matthias', 'The Boathouse', 'Camden, Maine', 'oxblood', 'smile|42 40', 'park sofa bench stroll harbor'],
  birthday: ['our house in summer, balloons, dancing, coral', 'Marisol', '', 'Our back yard', 'Austin, Texas', 'party', 'confetti|56 40', 'cake beach feast grandma'],
  'milestone-birthday': ['our house in spring, cherry blossoms, piano and cake', 'Rose', '', 'The back garden', 'Chicago, Illinois', 'rose', 'grandma|66 40', 'confetti cake-figs magnolia dad'],
  'first-birthday': ['our house, yellow, balloons, picnic and a dog', 'Otis', '', 'Our back garden', 'Austin, Texas', 'sunny', 'three|52 45', 'cake-figs newborn parents bed'],
  'sweet-sixteen': ['a tent in the garden at dusk, hot pink, dancing', 'Zoe', '', 'The big tent', 'Scottsdale, Arizona', 'lilac', 'cake|50 30', 'confetti roses balcony beach'],
  graduation: ['a library with oaks, navy, balloons', 'Kwame', '', 'The East Lawn', 'Ann Arbor, Michigan', 'kite', 'leap|52 40', 'caps confetti beach grandma'],
  retirement: ['a cottage by the lake, a rowboat and a dog', 'Walt', '', 'Birch Point', 'Door County, Wisconsin', 'garden', 'harbor|60 40', 'stroll park mountains feast'],
  'baby-shower': ['our house in spring, sage, balloons and a picnic', 'Maya', '', 'Our house', 'Portland, Maine', 'mint', 'magnolia|50 40', 'cake-figs parents newborn roses'],
  'gender-reveal': ['our garden, balloons, lavender, cake', 'Dani', 'Chris', 'Our garden', 'Raleigh, North Carolina', 'meadow', 'cake-figs|50 40', 'parents confetti roses three'],
  'sip-and-see': ['a cottage in the garden, dusty blue, a cat', 'Baby Iris', '', 'Our front porch', 'Savannah, Georgia', 'coast', 'newborn|52 40', 'parents three bed magnolia'],
  housewarming: ['our brownstone in the city, a bicycle, two cats', 'Bea', 'Jonah', 'Number 41', 'Brooklyn, New York', 'party', 'sofa|40 40', 'feast cake dad bed'],
  quinceanera: ['a mansion in San Antonio, hot pink, dancing', 'Sofía', '', 'Casa Real', 'San Antonio, Texas', 'ruby', 'centerpiece|50 40', 'cake roses balcony kids'],
  'bar-mitzvah': ['a synagogue in Brooklyn, navy, dancing', 'Eli', '', 'Beth Shalom', 'Brooklyn, New York', 'navy', 'window|50 60', 'feast cake-figs grandma dad'],
  'bat-mitzvah': ['a glasshouse in the garden, lavender, dancing', 'Talia', '', 'The Conservatory', 'Pittsburgh, Pennsylvania', 'blue', 'balcony|56 50', 'centerpiece cake roses confetti'],
  baptism: ['a small white church with birches, white', 'Baby Theodore', '', 'St. Brigid’s', 'Galena, Illinois', 'celadon', 'parents|60 40', 'newborn three roses bed'],
  'first-communion': ['a church with cherry blossoms, white', 'Lucy', '', 'Holy Family', 'Hoboken, New Jersey', 'bone', 'flowergirl|50 40', 'kids roses vine cake'],
  confirmation: ['a church in the hills with oaks', 'Gabriel', '', 'St. Mark’s', 'Asheville, North Carolina', 'bottle', 'chapel|50 60', 'feast grandma dad vine'],
  reunion: ['a lodge on the lake, camp fire, canoe, dog', 'The Okafor family', '', 'Camp Birchwood', 'Lake George, New York', 'sky', 'bed|56 40', 'park grandma dad mountains feast'],
  memorial: ['a quiet field with an oak and a bench', 'Walter Ames', '', 'Under his oak', 'Northfield, Vermont', 'garden', 'magnolia|50 40', 'course peony bench harbor'],
  funeral: ['a chapel with oaks, white', 'Ruth Adler', '', 'Chapel of the Pines', 'Lenox, Massachusetts', 'black', 'peony|50 45', 'course magnolia chapel'],
};export const photo = (name: string, small = false) => `/photos/${name}${small ? '-s' : ''}.webp`;
/** The photo an event opens on, and where to hold it. */
export const coverOf = (id: string) => { const [pic, at] = (EVENTS[id] ?? EVENTS.wedding)[6].split('|'); return { pic, at, css: at.split(' ').map((n) => `${n}%`).join(' ') }; };
/** The site such an event might have. */
export function eventSite(id: string): Site {
  const [say, a, b, venue, city, colorway, , album] = EVENTS[id] ?? EVENTS.wedding, { pic, at } = coverOf(id);
  return { ...blankSite(id, a, b), say, venue, city, look: occasion(id).look, colorway, cover: photo(pic), focus: at, gallery: album.split(' ').map((n) => photo(n)) };
}
