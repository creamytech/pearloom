// Deleting means deleting: the event, its people, its plan, its photos.
import { db, eq, inList, DbError } from './db';
import { dropFolder } from './files';
import { sha256 } from './token';
import type { SiteRow } from './access';

// Everything keyed by an event. Older features wrote some of these tables,
// so they stay on the list for as long as they can hold somebody's data.
const BY_SITE = [
  'activity_votes', 'ai_proposals', 'anniversary_log', 'budget_lines', 'day_of_announcements', 'event_director_sessions', 'event_tasks', 'events', 'expenses', 'gift_pledges',
  'guest_personalization', 'guest_photos', 'guest_push_subscriptions', 'guestbook', 'guestbook_messages', 'memory_prompts', 'notification_log', 'notification_reads', 'participants', 'payments',
  'pear_memories', 'pear_sms_drafts', 'pear_voice_samples', 'pearloom_guests', 'photo_reactions', 'post_event_films', 'preview_tokens', 'print_jobs', 'print_order_intents', 'product_events',
  'registry_item_claims', 'registry_items', 'registry_sources', 'relationship_graph', 'rsvps', 'scheduled_communications', 'scheduled_emails', 'seating_constraints', 'seatmate_intros', 'section_analytics',
  'site_analytics', 'site_invites', 'song_requests', 'time_capsule', 'time_capsules', 'toast_signups', 'tribute_submissions', 'vendor_bookings', 'vendor_clicks', 'vendors', 'site_vendors', 'venues', 'voice_toasts', 'whispers',
];
/** Same, but the column is a uuid and would reject an address. */
const BY_SITE_ID = ['anniversary_email_log', 'cohost_invites', 'cohosts', 'email_opt_outs', 'guests', 'registry_link_claims', 'section_comments', 'site_email_prefs', 'site_messages'];
const BY_PERSON: [table: string, column: string][] = [
  ['ai_spend', 'email'], ['cohosts', 'email'], ['community_mark_hearts', 'user_email'], ['community_marks', 'owner_email'], ['host_push_subscriptions', 'user_email'], ['marketplace_purchases', 'user_email'], ['notification_reads', 'user_email'],
  ['pear_memories', 'user_email'], ['pear_voice_samples', 'user_email'], ['product_events', 'email'], ['render_jobs', 'owner_email'], ['theme_pack_purchases', 'user_email'], ['user_media', 'owner_email'], ['user_notification_prefs', 'user_email'],
  ['welcome_emails', 'email'], ['newsletter_subscribers', 'email'], ['celebrations', 'owner_email'], ['user_plans', 'user_email'], ['user_preferences', 'email'], ['account_credentials', 'email'],
];
const missing = (err: unknown) => err instanceof DbError && (err.status === 404 || ['42P01', '42703', 'PGRST205', 'PGRST204'].includes(err.code));

/** Some tables point at others, so anything that fails gets another go
 *  once the rest is out of the way. What still fails stops the deletion. */
async function sweep(jobs: [table: string, query: Record<string, string>][]) {
  for (let left = jobs, round = 0; left.length; round++) {
    const again: typeof jobs = [];
    let last: unknown;
    for (const job of left) await db.remove(...job).catch((err) => { if (!missing(err)) { again.push(job); last = err; } });
    if (again.length && round === 3) throw last;
    left = again;
  }
}
export async function eraseSites(ids: string[]) {
  if (!ids.length) return;
  const sites = await db.list<SiteRow>('sites', { id: inList(ids), select: 'id,subdomain' });
  const keys = inList(sites.flatMap((s) => [s.id, s.subdomain])), uuids = inList(sites.map((s) => s.id));
  await sweep([...BY_SITE.map((t) => [t, { site_id: keys }] as [string, Record<string, string>]), ...BY_SITE_ID.map((t) => [t, { site_id: uuids }] as [string, Record<string, string>]), ['live_updates', { subdomain: keys }], ['render_jobs', { site_slug: keys }], ['site_redirects', { new_subdomain: keys }]]);
  await Promise.all(sites.map((s) => dropFolder(`sites/${s.id}/`)));
  await db.remove('sites', { id: uuids });
}
export async function eraseAccount(email: string, ip: string) {
  const sites = await db.list<{ id: string }>('sites', { creator_email: eq(email), select: 'id' });
  await eraseSites(sites.map((s) => s.id));
  await sweep(BY_PERSON.map(([t, c]) => [t, { [c]: eq(email) }]));
  // Proof that it was done, without keeping who asked.
  await db.insert('account_deletions', { email_sha256: sha256(email), sites_deleted: sites.length, ip_sha256: sha256(ip) });
}
