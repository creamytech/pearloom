// What each kind of event needs to say. One entry per occasion; the ids
// are the same ones the rest of Pearloom (and every published URL) uses.

export type Tone = 'joyful' | 'gentle';

export interface Occasion {
  id: string;
  label: string;
  /** Follows "…for your": lower-case, reads mid-sentence. */
  noun: string;
  group: 'Weddings' | 'Around the wedding' | 'Birthdays & milestones' | 'Family & home' | 'Faith & tradition' | 'Remembering & reuniting';
  headline: string;
  /** Line above the names on the site itself. */
  kicker: string;
  /** The same line once the day is over. */
  past?: string;
  look: string;
  tone: Tone;
  schedule: [time: string, name: string][];
  budget: [name: string, share: number][];
  tasks: [weeksBefore: number, title: string][];
}

const party: Occasion['budget'] = [['Food and drink', 42], ['Place', 22], ['Decor', 12], ['Music', 10], ['Photos', 8], ['Everything else', 6]];
const partyTasks: Occasion['tasks'] = [
  [10, 'Pick a date and a place'], [9, 'Write the guest list'], [8, 'Publish your site'], [7, 'Send invitations'],
  [5, 'Choose food and drink'], [4, 'Plan the music'], [2, 'Follow up with anyone who hasn’t replied'], [1, 'Confirm numbers and arrival times'],
];
const quiet: Occasion['tasks'] = [
  [3, 'Choose a date and a place'], [3, 'Publish the site and share the link'], [2, 'Ask people to bring a memory or a photo'],
  [2, 'Choose readings and music'], [1, 'Arrange food for afterwards'], [1, 'Confirm who is speaking'],
];
const quietBudget: Occasion['budget'] = [['Place', 30], ['Food and drink', 34], ['Flowers', 16], ['Printing', 8], ['Everything else', 12]];

type Row = Omit<Occasion, 'tone' | 'budget' | 'tasks'> & Partial<Pick<Occasion, 'tone' | 'budget' | 'tasks'>>;
const make = (r: Row): Occasion => ({
  tone: 'joyful',
  budget: r.tone === 'gentle' ? quietBudget : party,
  tasks: r.tone === 'gentle' ? quiet : partyTasks,
  ...r,
});

export const OCCASIONS: Occasion[] = [
  make({
    id: 'wedding', label: 'Wedding', noun: 'wedding', group: 'Weddings', look: 'natural',
    headline: 'A wedding website that grows from your two names', kicker: 'are getting married', past: 'got married',
    schedule: [['16:00', 'Ceremony'], ['17:00', 'Drinks outside'], ['18:30', 'Dinner'], ['20:30', 'Dancing']],
    budget: [['Place and catering', 45], ['Photos and film', 12], ['Clothes and rings', 10], ['Flowers and decor', 10], ['Music', 8], ['Invitations', 3], ['Travel', 4], ['Everything else', 8]],
    tasks: [
      [52, 'Agree on a budget'], [50, 'Write the first guest list'], [48, 'Book the place'], [44, 'Publish your site'], [42, 'Send save the dates'],
      [40, 'Book a photographer'], [36, 'Book catering'], [32, 'Find your outfits'], [28, 'Book music'], [24, 'Reserve hotel rooms for guests'],
      [20, 'Choose flowers'], [16, 'Order the rings'], [12, 'Send invitations'], [8, 'Taste the menu'], [6, 'Write your vows'],
      [5, 'Follow up with anyone who hasn’t replied'], [4, 'Sort out the marriage license'], [3, 'Make the seating chart'], [2, 'Give the caterer your final number'], [1, 'Pack an emergency kit'],
    ],
  }),
  make({ id: 'engagement', label: 'Engagement party', noun: 'engagement party', group: 'Around the wedding', look: 'porcelain', headline: 'Tell everyone at once', kicker: 'said yes', schedule: [['18:00', 'Doors open'], ['19:00', 'A toast'], ['19:30', 'Dinner and dancing']] }),
  make({ id: 'bachelorette-party', label: 'Bachelorette party', noun: 'bachelorette weekend', group: 'Around the wedding', look: 'clay', headline: 'One link for the whole weekend', kicker: 'one last weekend with', schedule: [['Fri 17:00', 'Everyone arrives'], ['Sat 11:00', 'Pool'], ['Sat 20:00', 'The big night'], ['Sun 11:00', 'Slow brunch']] }),
  make({ id: 'bachelor-party', label: 'Bachelor party', noun: 'bachelor weekend', group: 'Around the wedding', look: 'natural', headline: 'Get the group chat to agree', kicker: 'one last weekend with', schedule: [['Fri 17:00', 'Everyone arrives'], ['Sat 10:00', 'Out on the water'], ['Sat 20:00', 'Dinner'], ['Sun 11:00', 'Breakfast and home']] }),
  make({ id: 'bridal-shower', label: 'Bridal shower', noun: 'bridal shower', group: 'Around the wedding', look: 'watercolor', headline: 'Shower them properly', kicker: 'an afternoon for', schedule: [['13:00', 'Lunch'], ['14:00', 'Gifts and games'], ['16:00', 'Cake']] }),
  make({ id: 'bridal-luncheon', label: 'Bridal luncheon', noun: 'bridal luncheon', group: 'Around the wedding', look: 'watercolor', headline: 'A long lunch with your favorite people', kicker: 'lunch with', schedule: [['12:30', 'Arrive'], ['13:00', 'Lunch']] }),
  make({ id: 'rehearsal-dinner', label: 'Rehearsal dinner', noun: 'rehearsal dinner', group: 'Around the wedding', look: 'candlelit', headline: 'The calm evening before', kicker: 'the night before', schedule: [['18:30', 'Drinks'], ['19:30', 'Dinner'], ['21:00', 'Toasts']] }),
  make({ id: 'welcome-party', label: 'Welcome party', noun: 'welcome party', group: 'Around the wedding', look: 'natural', headline: 'Say hello before the big day', kicker: 'say hello with', schedule: [['18:00', 'Come as you are'], ['19:00', 'Food']] }),
  make({ id: 'brunch', label: 'Morning-after brunch', noun: 'brunch', group: 'Around the wedding', look: 'watercolor', headline: 'One more meal together', kicker: 'one more meal with', schedule: [['10:00', 'Coffee'], ['10:30', 'Brunch']] }),
  make({ id: 'vow-renewal', label: 'Vow renewal', noun: 'vow renewal', group: 'Weddings', look: 'watercolor', headline: 'Say it again, and mean it more', kicker: 'are saying it again', past: 'said it again', schedule: [['17:00', 'Vows'], ['18:00', 'Dinner']] }),
  make({ id: 'anniversary', label: 'Anniversary', noun: 'anniversary', group: 'Weddings', look: 'ink', headline: 'All those years on one page', kicker: 'still, after all this time', schedule: [['18:00', 'Drinks'], ['19:00', 'Dinner'], ['20:30', 'Stories']] }),
  make({ id: 'birthday', label: 'Birthday', noun: 'birthday', group: 'Birthdays & milestones', look: 'papercut', headline: 'A birthday page as loud as you like', kicker: 'happy birthday', schedule: [['19:00', 'Doors'], ['20:00', 'Food'], ['21:30', 'Cake']] }),
  make({ id: 'milestone-birthday', label: 'Milestone birthday', noun: 'big birthday', group: 'Birthdays & milestones', look: 'natural', headline: 'Make the big one big', kicker: 'the big one for', schedule: [['19:00', 'Doors'], ['20:00', 'Dinner'], ['21:00', 'Toasts'], ['22:00', 'Dancing']] }),
  make({ id: 'first-birthday', label: 'First birthday', noun: 'first birthday', group: 'Birthdays & milestones', look: 'clay', headline: 'One whole year of them', kicker: 'look who’s one', schedule: [['11:00', 'Play'], ['12:00', 'Lunch'], ['13:00', 'Cake']] }),
  make({ id: 'sweet-sixteen', label: 'Sweet sixteen', noun: 'sweet sixteen', group: 'Birthdays & milestones', look: 'papercut', headline: 'Sixteen, on their terms', kicker: 'sixteen at last', schedule: [['19:00', 'Doors'], ['20:00', 'Dinner'], ['21:00', 'Dance floor opens']] }),
  make({ id: 'graduation', label: 'Graduation', noun: 'graduation party', group: 'Birthdays & milestones', look: 'papercut', headline: 'They did it. Say so.', kicker: 'did it', schedule: [['14:00', 'Open house'], ['15:00', 'A few words'], ['17:00', 'Food']] }),
  make({ id: 'retirement', label: 'Retirement', noun: 'retirement party', group: 'Birthdays & milestones', look: 'watercolor', headline: 'A good send-off', kicker: 'last day at work for', schedule: [['17:30', 'Drinks'], ['18:30', 'Speeches'], ['19:00', 'Dinner']] }),
  make({ id: 'baby-shower', label: 'Baby shower', noun: 'baby shower', group: 'Family & home', look: 'papercut', headline: 'Everyone in one place before the baby', kicker: 'almost here for', schedule: [['13:00', 'Lunch'], ['14:00', 'Games and gifts'], ['15:30', 'Cake']] }),
  make({ id: 'gender-reveal', label: 'Gender reveal', noun: 'gender reveal', group: 'Family & home', look: 'clay', headline: 'Let them guess first', kicker: 'have news', schedule: [['14:00', 'Place your guesses'], ['15:00', 'The reveal']] }),
  make({ id: 'sip-and-see', label: 'Sip and see', noun: 'sip and see', group: 'Family & home', look: 'watercolor', headline: 'Meet the baby, gently', kicker: 'come and meet', schedule: [['14:00', 'Drop in any time'], ['16:00', 'Nap time']] }),
  make({ id: 'housewarming', label: 'Housewarming', noun: 'housewarming', group: 'Family & home', look: 'papercut', headline: 'New door, open door', kicker: 'new home for', schedule: [['17:00', 'Come on in'], ['18:00', 'Food']] }),
  make({ id: 'quinceanera', label: 'Quinceañera', noun: 'quinceañera', group: 'Faith & tradition', look: 'gilded', headline: 'Fifteen, with the whole family watching', kicker: 'mis quince años', schedule: [['14:00', 'Mass'], ['18:00', 'Reception'], ['19:00', 'The waltz'], ['20:00', 'Dinner and dancing']] }),
  make({ id: 'bar-mitzvah', label: 'Bar Mitzvah', noun: 'Bar Mitzvah', group: 'Faith & tradition', look: 'ink', headline: 'The service, the party, one link', kicker: 'is becoming a Bar Mitzvah', schedule: [['10:00', 'Service'], ['12:30', 'Kiddush'], ['19:00', 'Party']] }),
  make({ id: 'bat-mitzvah', label: 'Bat Mitzvah', noun: 'Bat Mitzvah', group: 'Faith & tradition', look: 'porcelain', headline: 'The service, the party, one link', kicker: 'is becoming a Bat Mitzvah', schedule: [['10:00', 'Service'], ['12:30', 'Kiddush'], ['19:00', 'Party']] }),
  make({ id: 'baptism', label: 'Baptism or christening', noun: 'baptism', group: 'Faith & tradition', look: 'porcelain', headline: 'A small day worth keeping', kicker: 'the baptism of', schedule: [['11:00', 'Service'], ['12:30', 'Lunch']] }),
  make({ id: 'first-communion', label: 'First Communion', noun: 'First Communion', group: 'Faith & tradition', look: 'porcelain', headline: 'Bring the family together', kicker: 'the First Communion of', schedule: [['10:30', 'Mass'], ['12:30', 'Lunch']] }),
  make({ id: 'confirmation', label: 'Confirmation', noun: 'confirmation', group: 'Faith & tradition', look: 'ink', headline: 'Bring the family together', kicker: 'the confirmation of', schedule: [['11:00', 'Service'], ['13:00', 'Lunch']] }),
  make({ id: 'reunion', label: 'Reunion', noun: 'reunion', group: 'Remembering & reuniting', look: 'natural', headline: 'Get everybody back in one room', kicker: 'everyone back together', schedule: [['Fri 18:00', 'Arrivals'], ['Sat 10:00', 'Out and about'], ['Sat 18:00', 'The big dinner'], ['Sun 10:00', 'Goodbyes']] }),
  make({ id: 'memorial', label: 'Memorial', noun: 'memorial', group: 'Remembering & reuniting', look: 'watercolor', tone: 'gentle', headline: 'A quiet place to remember them', kicker: 'in loving memory of', schedule: [['14:00', 'Service'], ['15:00', 'Stories'], ['16:00', 'Food together']] }),
  make({ id: 'funeral', label: 'Funeral', noun: 'funeral', group: 'Remembering & reuniting', look: 'ink', tone: 'gentle', headline: 'Everything people need to know, in one place', kicker: 'in loving memory of', schedule: [['11:00', 'Service'], ['12:00', 'Burial'], ['13:00', 'Food together']] }),
  make({ id: 'story', label: 'Just our story', noun: 'story', group: 'Family & home', look: 'ink', headline: 'A home for your story', kicker: 'the story of', schedule: [] }),
];

const BY_ID = new Map(OCCASIONS.map((o) => [o.id, o]));
export const occasion = (id: string | undefined | null): Occasion => BY_ID.get(id ?? '') ?? OCCASIONS[0];
export const isOccasion = (id: string) => BY_ID.has(id);

/** Days that belong to one person, even when parents or friends host. */
const SOLO = new Set([
  'birthday', 'milestone-birthday', 'first-birthday', 'sweet-sixteen', 'retirement', 'graduation', 'quinceanera', 'bar-mitzvah', 'bat-mitzvah', 'baptism',
  'first-communion', 'confirmation', 'memorial', 'funeral', 'baby-shower', 'sip-and-see', 'bridal-shower', 'bridal-luncheon', 'bachelor-party', 'bachelorette-party',
]);
const GROUP_TITLE = new Set(['reunion', 'housewarming', 'story']);
/** Two names, or one? (A person, or a group like "The Okafor family".) */
export const isPair = (id: string) => !SOLO.has(id) && !GROUP_TITLE.has(id);
export const GROUPS = [...new Set(OCCASIONS.map((o) => o.group))];
