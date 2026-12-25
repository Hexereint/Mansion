// Plays the whole game with the keyboard in a headless browser: drive, path, the route up with its five keys,
// the meadow, a death, the route down, then back to the car.
// node tests/playtest.mjs [rationalist|stranger|coward ...]     (default: all three, side by side)
import { open } from './lib.mjs'; import fs from 'node:fs'; import { spawn } from 'node:child_process';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['rationalist', 'stranger', 'coward'];
if (ids.length > 1) { const r = await Promise.all(ids.map((id, i) => new Promise(res => { const c = spawn(process.execPath, [process.argv[1], id], { env: { ...process.env, PORT: 4180 + i }, stdio: 'inherit' }); c.on('exit', res); }))); process.exit(r.some(Boolean) ? 1 : 0); }
const id = ids[0], t = await open({ w: 640, h: 360, port: +(process.env.PORT || 4173) }), log = [], J = (f, a) => t.page.evaluate(f, a); let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; log.push(`${ok ? 'ok  ' : 'FAIL'} ${id}: ${n}${info !== '' ? '  (' + info + ')' : ''}`); };
const leg = async (n, f, a) => { try { check(n, true, JSON.stringify(await J(f, a))); } catch (e) { check(n, false, e.message.split('\n')[0]); throw e; } };
try {
  await t.page.addScriptTag({ content: fs.readFileSync('tests/walker.js', 'utf8') });
  await J(id => { __game.begin(id); T.furnish(); T.wait(2); }, id); check('drive begins', await J(() => __game.mode === 'drive' && !__game.drive.stopped && __game.drive.far < .2));
  await leg('the drive plays by itself and gets them out', () => { let s = 0; while (__game.mode !== 'foot' && s < 90) { T.wait(1); s++; } if (__game.mode !== 'foot') throw Error('still ' + __game.mode); return s; });
  await J(() => T.wait(2)); check('drizzle, no storm yet', await J(() => __game.wet > .2 && __game.wet < .6 && !__game.S.flags.storm)); if (process.env.SHOTS) await t.shot(`play-${id}-car`);
  await leg('walks the path to the house', () => T.walk(__game.trail.concat([[-3.6, 32], [-2, 25]])));
  await leg('front door to foyer', () => T.go(0, 15, 0)); await J(() => T.wait(6)); check('the storm has started', await J(() => __game.S.flags.storm === 1 && __game.wet > .8)); check('door blows shut', await J(() => { const d = __game.house.doors.find(d => d.double && d.outside); return !d.t && d.k === 0; }));
  await leg('tries the telephone', () => { T.use('Telephone'); T.wait(2); return __game.S.obj; });
  const take = async (n, k) => leg(n, k => { T.use('Take the ' + k, 90); if (!__game.S.keys.some(q => q.toLowerCase() === k)) throw Error('no key'); return __game.S.keys.length; }, k);
  const shut = async (n, id) => check(n, await J(id => { const e = __game.house.locks.by(id), k = e ? !e.t : __game.house.doors.filter(d => d.lock === id).every(d => d.locked); return k; }, id));
  // up: stair C, across floor 3, stair A, the long corridor, stair B, the other long corridor, stair A
  await leg('grand stairs', () => T.go(0, 3, 3.4)); await shut('the grille on stair C is shut', 'grille:C2'); await take('1st key, cloak room', 'black iron key'); await leg('opens the grille on stair C', () => T.gate('grille:C2')); await leg('stair C to floor 3', () => T.go(13.4, 13.4, 6.5));
  await take('2nd key, nursery', 'red tin key'); await leg('opens the grille on stair A', () => T.gate('grille:A3')); await leg('stair A to floor 4', () => T.go(-13.4, 13.4, 9.6));
  await take('3rd key, key room', 'old iron key'); await leg('unlocks stair B', () => T.unlock('B:3')); await leg('stair B to floor 5', () => T.go(-2.8, -7, 12.7));
  await take('4th key, vestry', 'brass key with a cross'); await leg('the second long corridor', () => T.go(-17.5, 0, 12.7)); await leg('opens the grille at its end', () => T.gate('grille:A5')); await leg('stair A to floor 6', () => T.go(-17.9, 13.4, 15.8));
  await leg('5th key, music parlour', () => { T.use('Take the silver key with a lyre', 90); return __game.S.keys.length; }); await J(() => { T.wait(1); __game.save(); });
  await leg('door of the broken chamber', () => T.go(14.9, 10.55, 15.8)); await leg('into the meadow', () => T.walk([[15.6, 10.55], [15.9, 10.55], [17, 10.55], [22, 10.5], [28, 10.5]])); if (process.env.SHOTS) await t.shot(`play-${id}-meadow`);
  check('meadow is safe near the room', await J(() => __game.mode) === 'foot'); await leg('and back', () => T.walk([[22, 10.5], [17.5, 10.55]])); check('can turn back', await J(() => __game.player.p.y > 15.7));
  await leg('too far', () => { T.walk([[22, 10.5], [33.6, 10.5]]); T.hold('KeyW', 4.2); if (__game.mode !== 'fall') throw Error('did not fall: ' + T.where()); return 1; }); await J(() => T.wait(8));
  check('wakes at the last autosave', await J(() => __game.mode === 'foot' && Math.abs(__game.player.p.y - 15.8) < .1 && __game.S.keys.length === 5), await J(() => T.where())); check('charge restored', await J(c => Math.abs(__game.S.charge - c) < .03 || c < 0, await J(() => __game.snap.charge))); check('doors are shut again', await J(() => __game.house.doors.every(d => d.arch || d.t === 0 || d.spaces.includes(__game.player.space))));
  // down: stair B all the way, the kitchen's back door, the maze, the glasshouse on the right
  await leg('stair B, floor 6 to 5, and its gate', () => { T.gate('gate:B5'); return T.go(-2.8, -7, 12.7); }); await leg('past floor 4, and that gate', () => T.gate('gate:B4')); await leg('all the way down', () => T.go(-2.8, -9.2, 0)); await leg('out on floor 1', () => T.unlock('B:1'));
  await leg('the back door', () => T.unlock('back')); await leg('into the maze', () => T.go(0, -21, null)); await leg('the glasshouse on the right', () => T.gate('glass:Rback')); await leg('through it', () => T.gate('glass:Rfront')); await leg('out at the front', () => T.go(20.9, 22, null)); if (process.env.SHOTS) await t.shot(`play-${id}-out`);
  await leg('along the wall to the road', () => T.walk(__game.wayline.map(q => q.slice(0, 2)))); await J(() => __game.anomalies.by.dejavu.fetch()); await t.page.waitForFunction(() => __game.anomalies.by.dejavu.ghost, null, { timeout: 60000, polling: 500 });
  await leg('over the barrier', () => { const P = __game.player; P.yaw = Math.PI; P.pitch = -.4; T.wait(.2); T.hold('KeyE', .05); T.wait(4); if (!__game.S.flags.over || P.p.z < 124) throw Error('not over it, at ' + T.where()); return T.where(); });
  await leg('The Deja Vu comes and goes', () => { const D = __game.anomalies.by.dejavu; if (!D.on) throw Error('it is not there'); let s = 0; while (D.on && s < 45) { T.wait(1); s++; } if (D.on || !D.s.done) throw Error('it stays'); return [s, D.s.kind]; });
  await leg('back to the car', () => T.walk([[26, 126], [20.6, 127.6]]));
  await leg('restarts it', () => { const g = __game, P = g.player; const c = g.car.group.position; const go = () => { const L = T.path(c.x - 1.7, c.z + .3) || T.path(c.x + .3, c.z - 1.7) || T.path(c.x, c.z + 1.8); if (L) T.walk(L); }; go(); for (let i = 0; i < 9 && g.mode === 'foot'; i++) { T.aim(g.carDoor().p); T.wait(.05); T.aim(g.carDoor().p); T.hold('KeyE', .05); T.wait(3); } if (g.mode === 'foot') throw Error('car did not start from ' + T.where() + ' tries ' + g.S.tries); return g.S.tries; }); await J(() => T.wait(14)); check('ends at the title', await J(() => __game.mode) === 'title');
} catch (e) { if (!bad) check('ran to the end', false, e.message.slice(0, 200)); }
check('no page errors', !t.errors.length, t.errors.slice(0, 2).join(' | ').slice(0, 400)); console.log(log.join('\n')); await t.close(); process.exit(bad ? 1 : 0);
