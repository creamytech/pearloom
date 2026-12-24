// "Write it for me." The host gives a few facts; Claude gives three
// versions back; the host keeps one, edits it, or throws all three away.
import Anthropic from '@anthropic-ai/sdk';
import { fmt } from '../lib/dates';
import { isPair, occasion } from '../lib/occasions';
import { title, type Site } from '../lib/site';
import { env } from './env';
import { Fail } from './http';

export const JOBS = {
  tagline: 'One line that sits under the names at the top of the page. At most 14 words.',
  story: 'One moment for the story section. Two to four short sentences, told by the hosts in the first person plural (or, for a memorial, about the person).',
  travel: 'Practical directions for guests travelling in: how to get there, where to park. Two or three sentences. Only use details you were given.',
  gifts: 'A short, graceful note about gifts. One or two sentences.',
  answer: 'An answer to the guest question you were given. One or two sentences.',
  letter: 'The middle of an email to guests, two or three sentences, no greeting and no sign-off.',
} as const;
export type Job = keyof typeof JOBS;

const RULES = `You write copy for the website of a real event. The hosts will read three versions and pick one.

Write like the hosts talking to people they love: plain, warm, specific. Use the facts you are given and nothing else. Never invent a place, a date, a name, a memory or a detail; if the facts are thin, write something short and true instead. Avoid stock wedding phrases such as "happily ever after", "special day", "love story", "tie the knot", "journey", "join us as we celebrate". No emoji, no exclamation marks, no em dashes, no hashtags.

Make the three versions really different from each other: one plain, one funny in a dry way, one tender. When the event remembers someone who has died, make all three gentle and leave the humor out.`;

const facts = (s: Site) => [
  `Event: ${occasion(s.occasion).label}`,
  `Who: ${title(s)}${isPair(s.occasion) ? ' (the couple or hosts)' : ''}`,
  s.date && `Date: ${fmt(s.date)}`,
  s.time && `Starts: ${s.time}`,
  s.venue && `Place: ${[s.venue, s.city].filter(Boolean).join(', ')}`,
  s.dress && `What to wear: ${s.dress}`,
  s.events.length > 0 && `Schedule: ${s.events.map((e) => `${e.time} ${e.name}`).join('; ')}`,
  s.story.length > 0 && `Already in the story: ${s.story.map((x) => [x.title, x.body].filter(Boolean).join(': ')).join(' / ').slice(0, 1500)}`,
].filter(Boolean).join('\n');

const FORMAT = {
  type: 'json_schema' as const,
  schema: { type: 'object', properties: { versions: { type: 'array', items: { type: 'string' } } }, required: ['versions'], additionalProperties: false },
};
const again = () => new Fail(422, 'That one didn’t come out right. Say it another way and try again.');

export async function draft(job: Job, site: Site, words: string): Promise<string[]> {
  if (!env('ANTHROPIC_API_KEY')) throw new Fail(503, 'Writing help isn’t switched on here yet.');
  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), timeout: 45_000, maxRetries: 1 });
  try {
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-6',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: RULES,
      output_config: { effort: 'low', format: FORMAT },
      messages: [{ role: 'user', content: `<facts>\n${facts(site)}\n</facts>\n\n<from_the_hosts>\n${words || '(nothing extra)'}\n</from_the_hosts>\n\nWrite: ${JOBS[job]}` }],
    });
    if (res.stop_reason !== 'end_turn') throw again();
    const out = JSON.parse(res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as { versions?: unknown };
    const versions = (Array.isArray(out.versions) ? out.versions : []).filter((v): v is string => typeof v === 'string' && !!v.trim()).map((v) => v.trim()).slice(0, 3);
    if (!versions.length) throw again();
    return versions;
  } catch (err) {
    if (err instanceof Fail) throw err;
    if (err instanceof Anthropic.RateLimitError) throw new Fail(429, 'A lot of people are writing right now. Try again in a minute.');
    if (err instanceof Anthropic.APIError) console.error('[write]', err.status, err.message);
    else console.error('[write]', err);
    throw new Fail(502, 'The draft didn’t arrive. Try again in a moment.');
  }
}
