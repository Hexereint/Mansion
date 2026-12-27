// The lift is an open cage since 27 December: no room with a door in front of it on floors 3, 5 and 6 (code index 2, 4, 5), and on every
// floor a wide opening in the front of its shaft. Run it after tools/lounge-layout.mjs; running it twice changes nothing.
// Rooms keep their place in the list, because the game counts by it: what is gone leaves an empty entry behind.
import fs from 'node:fs';
const file = new URL('../data/layout.json', import.meta.url), L = JSON.parse(fs.readFileSync(file, 'utf8')), F = L.floors;
if (L.cage) { console.log('the cage is already in'); process.exit(0); } L.cage = 1;
for (const [f, z] of [[2, -5.825], [4, -5.5], [5, -6.575]]) { F[f].rooms.find(r => r.name === 'Landing').gone = true; const i = F[f].doors.findIndex(d => d.axis === 'x' && Math.abs(d.at - z) < .01 && Math.abs(d.a + 3.29) < .01); if (i < 0) throw Error('no landing door on ' + f); F[f].doors.splice(i, 1); }
for (const q of F) { const d = q.doors.find(d => d.axis === 'x' && Math.abs(d.at + 8.425) < .01 && Math.abs(d.a + 3.37) < .01); if (!d) throw Error('no lift on ' + q.id); Object.assign(d, { a: -4.02, b: -1.52, lift: true }); }
fs.writeFileSync(file, JSON.stringify(L)); console.log('done');
