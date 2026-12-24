// What hosts can send, and the words we start them off with.
import { occasion } from '../lib/occasions';
import { title, type Site } from '../lib/site';
import { factsOf, hostLetter, type Mail } from './mail';

export const LETTERS = ['save', 'invite', 'reminder', 'update', 'thanks'] as const;
export type LetterKind = (typeof LETTERS)[number];

export function letter(kind: LetterKind, s: Site, guest: { name: string; email: string }, note: string, link: string, stop: string, replyTo?: string): Mail {
  const o = occasion(s.occasion), gentle = o.tone === 'gentle', who = title(s), first = guest.name.split(/\s+/)[0].slice(0, 40), hi = `Hi ${first},`;
  const kinds: Record<LetterKind, { subject: string; kicker?: string; head: string; words: string; facts?: boolean; button: string }> = {
    save: { subject: `Save the date: ${who}`, kicker: 'Save the date', head: who, words: `${hi}\n\n${note || 'Keep this one free. The full invitation is on its way.'}`, facts: true, button: 'See the site' },
    invite: { subject: gentle ? `${who}: the details` : `You’re invited: ${who}`, kicker: gentle ? o.kicker : 'You’re invited', head: who, words: `${hi}\n\n${note || (gentle ? 'We would be glad to have you with us. The page below has everything you need.' : 'We would love to have you there. This link is yours, so your reply only takes a moment.')}`, facts: true, button: gentle ? 'See the details' : 'Open your invitation' },
    reminder: { subject: `Can you make it? ${who}`, head: 'Can you make it?', words: `${hi}\n\n${note || `We’re counting chairs for ${who} and haven’t heard from you yet. A yes or a no both help.`}`, facts: true, button: 'Reply now' },
    update: { subject: `News about ${who}`, head: who, words: `${hi}\n\n${note}`, button: 'See the site' },
    thanks: { subject: `Thank you from ${who}`, head: 'Thank you', words: `${hi}\n\n${note || 'Thank you for being there. It meant more than we managed to say on the day.'}`, button: 'See the photos' },
  };
  const k = kinds[kind];
  return hostLetter(s, guest.email, k.subject, { kicker: k.kicker, head: k.head, words: k.words, facts: k.facts ? factsOf(s) : undefined, button: [k.button, link], unsubscribe: stop }, replyTo);
}
