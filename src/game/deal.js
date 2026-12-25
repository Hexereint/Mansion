// What lies where in this game. Everything here follows from one number, S.seed, which a new game draws and a save keeps:
// in which room each key to a supply room lies, and which of the places for a candle or a candle holder have one.
import { rng, hash } from '../core/util.js';
import { FL } from '../world/plan.js';
import balance from '../../data/balance.json';
const P = balance.pickups, F = id => FL.findIndex(f => f.id === id), has = (l, r, k) => l.includes(r) || l.includes(k);
const pick = (R, l, n) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[l[i], l[j]] = [l[j], l[i]]; } return l.slice(0, n); };
// a key may lie in any room but these: halls and stairs, supply rooms, rooms with something of their own on a stool, rooms that can kill
const taken = (name, key) => P.keys.some(q => q.in === key) || P.supply.some(q => q.opens === key) || has(P.never, name, key) || ['batteryRooms', 'matchRooms', 'letterRooms'].some(l => has(P[l], name, key)) || [...P.candleRooms, ...P.holderRooms, ...P.lightRooms].includes(key);
export const roomsFor = q => q.from.flatMap(id => FL[F(id)].rooms.filter(r => !r.stair && !r.gone && !/^(Store|Landing)$/.test(r.name) && FL[F(id)].rooms.filter(o => o.name === r.name).length === 1 && !taken(r.name, id + ':' + r.name)).map(r => id + ':' + r.name));
let last = null;
// The Lady's chamber always holds something: one of the two keys to the supply rooms on the floor below, and then that is where it
// lies this time, or else two batteries. Whoever winds the torch by hand has no use for batteries: always the key for them.
export const CHAMBER = '5:Lady\'s chamber';
export function deal(seed, crank = false) {
  if (last?.seed === seed && last.crank === crank) return last; const R = rng('deal' + seed), out = { seed, crank, lady: null, keys: {}, candle: null, holder: null }, used = new Set();
  for (const q of P.supply) { const l = roomsFor(q).filter(r => !used.has(r)), r = l[R() * l.length | 0]; used.add(r); out.keys[q.name] = r; }
  const L = rng('lady' + seed); if (crank || L.chance(P.chamberKey)) out.keys[out.lady = L.pick(P.supply.filter(q => q.opens.startsWith('4:'))).name] = CHAMBER;
  out.candle = new Set(pick(R, P.candleRooms, P.candles)); out.holder = new Set(pick(R, P.holderRooms, P.holders)); return last = out;
}
// a drawer, a wardrobe, the floor under a bed: c, h: the odds of a candle and of a holder
export const chance = (seed, id, c = 0, h = 0) => { const v = hash(seed + '/' + id + '#') / 4294967296, w = (v * 7919) % 1; return w < c ? 'candle' : w < c + h ? 'holder' : null; };
export const newSeed = () => 1 + Math.floor(Math.random() * 2147483646);
