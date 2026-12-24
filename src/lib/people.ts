// Guest lists as people really have them: pasted from a note, a group
// chat, an email's To: line, or a spreadsheet.
import { newGuest, type Guest } from './book';

const EMAIL = /[^\s<>,;"]+@[^\s<>,;"]+\.[a-z]{2,}/i;
const HEAD: [RegExp, keyof Guest | 'first' | 'last'][] = [
  [/^(first|first ?name|given ?name)$/i, 'first'], [/^(last|last ?name|surname|family ?name)$/i, 'last'], [/^((full |guest ?)?names?|guests?)$/i, 'name'], [/e-?mail/i, 'email'], [/phone|mobile|cell/i, 'phone'],
  [/party|household|group|family|side/i, 'party'], [/plus.?(one|1)|\+1/i, 'plusOk'], [/rsvp|status|attending|coming/i, 'status'], [/meal|entr[eé]e/i, 'meal'], [/diet|allerg/i, 'diet'], [/table/i, 'table'], [/notes?|comments?/i, 'notes'],
];
export function cells(line: string, sep: string): string[] {
  if (sep === '\t') return line.split('\t').map((c) => c.trim());
  const out: string[] = []; let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) { const c = line[i]; if (quoted) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') quoted = false; else cur += c; } else if (c === '"') quoted = true; else if (c === sep) { out.push(cur.trim()); cur = ''; } else cur += c; }
  return [...out, cur.trim()];
}
const yes = (s: string) => /^(y|yes|true|1|x|✓|attending|accepted|coming|going)$/i.test(s.trim()), no = (s: string) => /^(n|no|declined|not (coming|attending|going)|false|0)$/i.test(s.trim());

export function readPeople(text: string): Guest[] {
  const raw = text.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').split('\n').filter((l) => l.trim());
  if (!raw.length) return [];
  const sep = raw.some((l) => l.includes('\t')) ? '\t' : raw[0].includes(';') && !raw[0].includes(',') ? ';' : ',';
  const head = cells(raw[0], sep).map((c) => HEAD.find(([re]) => re.test(c))?.[1]);
  if (head.some((h) => h === 'name' || h === 'first') && !EMAIL.test(raw[0])) {
    return raw.slice(1).map((l) => {
      const c = cells(l, sep), at = (k: string) => c[head.indexOf(k as 'first')]?.trim() ?? '', name = at('name') || [at('first'), at('last')].filter(Boolean).join(' '), st = at('status');
      return newGuest({ name, email: EMAIL.exec(at('email'))?.[0].toLowerCase() ?? '', phone: at('phone'), party: at('party'), plusOk: yes(at('plusOk')), status: yes(st) ? 'attending' : no(st) ? 'declined' : 'pending', meal: at('meal'), diet: at('diet'), table: at('table'), notes: at('notes') });
    }).filter((g) => g.name);
  }
  // One line full of commas is a To: field; otherwise one guest per line.
  const lines = raw.length === 1 && (raw[0].match(/[,;]/g)?.length ?? 0) > 1 ? raw[0].split(/[,;]/) : raw;
  return lines.map((l) => {
    let s = l.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim();
    const email = EMAIL.exec(s)?.[0].toLowerCase() ?? ''; s = s.replace(EMAIL, ' ').replace(/[<>"]/g, ' ');
    const phone = /(?:\+|\()?\d[\d\s().-]{7,}\d/.exec(s)?.[0].trim() ?? ''; if (phone) s = s.replace(phone, ' ');
    const plusOk = /(\+\s?1|\bplus[- ]one\b|\band guest\b|&\s?guest\b)/i.test(s); s = s.replace(/\(?(\+\s?1|\bplus[- ]one\b|\band guest\b|&\s?guest\b)\)?/gi, ' ');
    const name = s.split(/[\t,;]/).map((x) => x.trim()).filter(Boolean)[0]?.replace(/\s+/g, ' ') ?? '';
    return newGuest({ name: name || (email ? email.split('@')[0].split(/[._]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : ''), email, phone, plusOk });
  }).filter((g) => g.name && /\p{L}/u.test(g.name));
}
const cell = (v: string) => { const s = /^[=+\-@\t]/.test(v) ? `'${v}` : v; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const peopleCsv = (guests: Guest[]) => [['Name', 'Email', 'Phone', 'Party', 'Status', 'Plus one', 'Meal', 'Dietary needs', 'Song', 'Table', 'Notes'], ...guests.map((g) => [g.name, g.email, g.phone, g.party, { attending: 'Coming', declined: 'Not coming', pending: 'Waiting' }[g.status], g.plusName || (g.plusOk ? 'Allowed' : ''), g.meal, g.diet, g.song, g.table, g.notes])].map((r) => r.map(cell).join(',')).join('\r\n');
