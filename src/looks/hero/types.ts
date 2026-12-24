import type { Site } from '../../lib/site';
import type { Occasion } from '../../lib/occasions';
export interface HeroProps { s: Site; o: Occasion; e: (path: string, hint?: string) => Record<string, string> }
/** Longest unbroken word in either name: what the type has to fit. */
export const longest = (s: Site) => Math.max(3, ...[s.a, s.b].flatMap((x) => x.split(/\s+/)).map((w) => [...w].length));
export const len = (x: string) => Math.max(3, [...x].length);
