// Puts the gameplay route into data/layout.json: one shaft for the lift (drawn as Stair B) on all six floors, the second long corridor on the fifth floor
// (old number 4), open doorways for Stairs A and C. Run it after tools/extract-plan.mjs; running it twice changes nothing.
// Rooms keep their place in the lists, because the game counts by it. New ones go to the end.
import fs from 'node:fs';
const file = new URL('../data/layout.json', import.meta.url), L = JSON.parse(fs.readFileSync(file, 'utf8')), F = L.floors;
if (L.route) { console.log('the route is already in'); process.exit(0); } L.route = 1;
const R = (f, n) => { const r = F[f].rooms.find(r => r.name === n); if (!r) throw Error(`no ${n} on ${F[f].id}`); return r; }, rect = (r, x0, z0, x1, z1) => Object.assign(r, { x0, z0, x1, z1 });
const add = (f, name, x0, z0, x1, z1) => F[f].rooms.push({ name, note: '', x0, z0, x1, z1, stair: false, boarded: false });
const near = (a, b) => Math.abs(a - b) < .03, at = (f, axis, v, a) => { const d = F[f].doors.find(d => d.axis === axis && near(d.at, v) && near(Math.min(d.a, d.b), a)); if (!d) throw Error(`no door ${f} ${axis} ${v} ${a}`); return d; };
const drop = (f, ...q) => { const d = at(f, ...q); F[f].doors.splice(F[f].doors.indexOf(d), 1); }, door = (f, axis, v, a, b, o = {}) => F[f].doors.push({ axis, at: v, a, b, hinge: 'a', swing: axis === 'x' ? -1 : 1, double: false, outside: false, ...o });
// ---- the lift, where the plan has Stair B: x -4.625..-.95, z -12.825..-8.425 everywhere, with a double door
const X0 = -4.625, X1 = -.95, Z0 = -12.825, Z1 = -8.425, bdoor = f => door(f, 'x', Z1, -3.37, -2.17, { double: true, swing: 1 });
const stairB = r => Object.assign(rect(r, X0, Z0, X1, Z1), { lift: true, name: 'Lift', note: '', stair: true, boarded: false });
for (const f of [0, 1]) { stairB(F[f].rooms[3]); add(f, 'Store', -7.55, Z0, X0, Z1); drop(f, 'x', Z1, -4.775); door(f, 'x', Z1, -6.62, -5.58); bdoor(f); F[f].solid = []; }
stairB(R(2, 'Guest room 2')); add(2, 'Store', -7.05, -14.075, X0, -5.825); add(2, 'Landing', X0, Z1, X1, -5.825); drop(2, 'x', -5.825, -2.993); door(2, 'x', -5.825, -6.37, -5.33); door(2, 'x', -5.825, -3.29, -2.25); bdoor(2); F[2].solid = [[X0, -14.075, X1, Z0], [X1, -14.075, 0, -5.825]];
stairB(R(3, 'Stair B')); add(3, 'Store', -7.55, -14.075, X0, Z1); drop(3, 'x', Z1, -4.775); door(3, 'x', Z1, -6.62, -5.58); bdoor(3); F[3].solid = [[X0, -14.075, X1, Z0]];
rect(R(4, 'Observatory'), 0, -14.075, 4.625, -5.5); stairB(R(4, 'Stair B')); Object.assign(rect(R(4, 'Reliquary'), X0, Z1, X1, -5.5), { name: 'Landing', note: '' }); drop(4, 'z', -4.625, -10.313); drop(4, 'x', -5.5, -2.837); door(4, 'x', -5.5, -3.29, -2.25); bdoor(4); F[4].solid = [[X0, -14.075, X1, Z0], [X1, -14.075, 0, -5.5]];
stairB(R(5, 'Master bath')); add(5, 'Landing', X0, Z1, X1, -6.575); drop(5, 'x', -6.575, -2.938); door(5, 'x', -6.575, -3.29, -2.25); bdoor(5); R(5, 'Master bedchamber').x1 = X0; F[5].solid = [[X0, -14.075, X1, Z0], [X1, -14.075, 0, -6.575]];
// ---- the fifth floor: a corridor along the left outer wall, the rooms beside it moved in and the blocks next to them made narrower
{ const f = 4, W = -16.02, I = -12.7, N = -11.04, M = -8.7; drop(f, 'x', -15.825, -17.212); R(f, 'Scriptorium').x0 = -14.14; R(f, 'Scriptorium').x1 = -9.46; R(f, 'Map annex').x0 = -9.46;
  for (const n of ['Taxidermy', 'Mirror store', 'Prayer cell', 'Locked study', 'Dust room', 'Wax room']) { const r = R(f, n); r.x0 = W; r.x1 = I; } for (const d of F[f].doors) if (d.axis === 'z' && near(d.at, -15.825)) d.at = I;
  for (const n of ['Chapel', 'Vestry', 'Library', 'Map vault', 'Herb store', 'Slide room']) R(f, n).x0 = N; for (const n of ['Herb store', 'Slide room']) R(f, n).x1 = M; for (const n of ['Coil room', 'Plate room']) R(f, n).x0 = M; for (const d of F[f].doors) if (d.axis === 'z' && near(d.at, -14.075)) d.at = N; else if (d.axis === 'x' && near(Math.min(d.a, d.b), -10.75)) { d.a = -9.22; d.b = -8.17; } }
// ---- Stairs A and C have no doors, only openings in front of the strip of floor at the foot of the steps
for (let f = 0; f < 6; f++) for (const d of F[f].doors) if (d.axis === 'x' && near(d.at, 14.625) && Math.abs(Math.abs(d.a + d.b) / 2 - 15.66) < .1) { const l = d.a < 0; [d.a, d.b] = !l ? [12.45, 14.35] : f < 4 ? [-14.35, -12.45] : [-18.9, -16.95]; d.arch = true; }
fs.writeFileSync(file, JSON.stringify(L)); console.log('done', F.map(q => q.rooms.length).join(' '));
