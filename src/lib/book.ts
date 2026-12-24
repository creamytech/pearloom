// An event and everything kept with it: the site, the people, the plan.
// The maker and planner hold one of these; signed out it lives in the
// browser, signed in the same shape comes from the server.
import type { Site } from './site';

export type Status = 'pending' | 'attending' | 'declined';
export interface Guest {
  id: string; name: string; email: string; phone: string; party: string; status: Status;
  plusOk: boolean; plusName: string; meal: string; diet: string; song: string; message: string; notes: string; table: string;
  /** Read-only from here down: the server writes these. */
  token?: string; invitedAt?: string | null; repliedAt?: string | null; openedAt?: string | null;
}
export interface Task { id: string; title: string; note: string; due: string; done: boolean; who: string; sort: number }
export interface Cost { id: string; group: string; label: string; planned: number; agreed: number; paid: number; sort: number }
export interface Vendor {
  id: string; name: string; kind: string; contact: string; email: string; phone: string; website: string;
  cost: number | null; deposit: number | null; depositDue: string; balanceDue: string; depositPaid: boolean; balancePaid: boolean;
  status: 'considering' | 'booked' | 'paid'; arrives: string; notes: string;
}
export interface Table { id: string; name: string; seats: number }
export interface Rows { guests: Guest; tasks: Task; costs: Cost; vendors: Vendor }
export type Kind = keyof Rows;

export type Visibility = 'draft' | 'link' | 'public' | 'password';
export interface Book {
  /** Empty until the event is saved to an account. */
  id: string; slug: string; role: 'owner' | 'editor' | 'guest-manager' | 'viewer';
  site: Site; tables: Table[]; total: number;
  guests: Guest[]; tasks: Task[]; costs: Cost[]; vendors: Vendor[];
  visibility: Visibility; password: string; unpublished: boolean; updatedAt: string;
}
export const uid = () => crypto.randomUUID();
export const newGuest = (g: Partial<Guest> = {}): Guest => ({ id: uid(), name: '', email: '', phone: '', party: '', status: 'pending', plusOk: false, plusName: '', meal: '', diet: '', song: '', message: '', notes: '', table: '', ...g });
export const newTask = (t: Partial<Task> = {}): Task => ({ id: uid(), title: '', note: '', due: '', done: false, who: '', sort: 0, ...t });
export const newCost = (c: Partial<Cost> = {}): Cost => ({ id: uid(), group: '', label: '', planned: 0, agreed: 0, paid: 0, sort: 0, ...c });
export const newVendor = (v: Partial<Vendor> = {}): Vendor => ({ id: uid(), name: '', kind: '', contact: '', email: '', phone: '', website: '', cost: null, deposit: null, depositDue: '', balanceDue: '', depositPaid: false, balancePaid: false, status: 'considering', arrives: '', notes: '', ...v });

/** Everyone who will need a chair: a guest, plus whoever they bring. */
export const heads = (guests: Guest[]) => guests.filter((g) => g.status === 'attending').reduce((n, g) => n + 1 + (g.plusName ? 1 : 0), 0);
