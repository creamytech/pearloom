// Looks up the real places the example sites are set in, and keeps what the map
// said, so building the site never has to ask.
//   npm start      then      node scripts/grounds.mjs
import { writeFileSync } from 'node:fs';
const base = process.env.BASE ?? 'http://127.0.0.1:4321', out = {};
// By the names the map has for them.
const PLACES = {
  natural: { venue: 'Villa Cimbrone', address: '', city: 'Ravello' },
  ink: { venue: 'Inn at Shelburne Farms', address: '', city: 'Shelburne, Vermont' },
  candlelit: { venue: 'Audubon Center', address: '', city: 'Brooklyn, New York' },
  home: { venue: 'Biltmore House', address: '1 Lodge Street', city: 'Asheville' },
};
for (const [look, where] of Object.entries(PLACES)) {
  const res = await fetch(`${base}/api/ground`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(where) }), x = await res.json();
  if (!res.ok) throw new Error(`${look}: ${x.error}`);
  out[look] = { name: x.name, lat: x.lat, data: x.data }; console.log(look, x.name, x.lat, x.lng, x.built, `${Math.round(x.data.length / 1024)} KB`);
}
writeFileSync('src/looks/grounds.json', `${JSON.stringify(out)}\n`);
