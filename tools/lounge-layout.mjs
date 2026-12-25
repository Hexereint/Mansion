// The third floor (code index 2) as on the map of 24 December: the six rooms between Stair A and Stair C are gone and the lounge has
// their space, up to the front wall. Five of them moved to the back row. Run it after tools/route-layout.mjs; twice changes nothing.
// Rooms keep their place in the list, because the game counts by it: what is gone leaves an empty entry behind.
import fs from 'node:fs';
const file = new URL('../data/layout.json', import.meta.url), L = JSON.parse(fs.readFileSync(file, 'utf8')), F = L.floors[2];
if (L.route >= 2) { console.log('the lounge is already in'); process.exit(0); } L.route = 2;
const gone = ['Linen store', 'Trunk room', 'Attendant', 'Ironing room', 'Bath 3', 'Prayer nook'];
for (const r of F.rooms) if (gone.includes(r.name)) Object.assign(r, { name: '', note: '', x0: 0, z0: 0, x1: 0, z1: 0, gone: true });
F.doors = F.doors.filter(d => !(d.axis === 'x' && Math.abs(d.at - 15.825) < .01));
[['Guest room 8', 'Linen store'], ['Guest room 9', 'Trunk room'], ['Guest room 10', 'Ironing room'], ['Guest room 11', 'Attendant'], ['Guest room 12', 'Prayer nook']].forEach(([a, b]) => { F.rooms.find(r => r.name === a).name = b; });
Object.assign(L.lounge, { x0: -10.5, z0: 10.5, x1: 10.35, z1: 19.075 });
fs.writeFileSync(file, JSON.stringify(L)); console.log('done', F.rooms.filter(r => !r.gone).length);
