// Every page of the old dashboard now lives in the planner.
import type { APIRoute } from 'astro';
export const prerender = false;
export const GET: APIRoute = ({ redirect }) => redirect('/plan', 301);
