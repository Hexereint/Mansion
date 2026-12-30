import * as THREE from 'three';
import { House } from '../world/house.js';
import balance from '../../data/balance.json';
import dialogue from '../../data/dialogue.json';
import { buildTextureArray } from '../gfx/textures.js';
import { initMaterials, U } from '../gfx/material.js';
import { initSurfaces, SURF } from '../gfx/surface.js';
import { G } from '../gfx/light.js';
import { guess, cardOf } from '../gfx/guess.js';
import { Pipeline, QUALITY } from '../gfx/pipeline.js';
import { Lamps } from '../gfx/lights.js';
import { Outdoors } from '../world/outdoors.js';
import { pathAt, roadY, GAP, PATHLINE, WAYLINE, CLIMB } from '../world/ground.js';
import { buildCar } from '../world/car.js';
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { UI } from './ui.js';
import { Bag } from './bag.js';
import { Drive } from './drive.js';
import { Body } from './body.js';
import { Gear } from './gear.js';
import { Debug } from './debug.js';
import { Player } from './player.js';
import { Anomalies } from '../anomalies/index.js';
import { heightAt } from '../world/ground.js';
import { LV, HALL, sid, floorOf } from '../world/plan.js';
import { Lift } from '../world/lift.js';
import { KEYS, keyId } from '../world/keys.js';
import { ROOM } from '../world/power.js';
import { newSeed } from './deal.js';
import { clamp, damp, lerp, smooth, noise } from '../core/util.js';
// getting out facing the gap, with the light over the trees in view
const P0 = g => { const P = g.player; P.yaw = Math.atan2(P.p.x - 19.5, P.p.z - 14); P.pitch = .02; };
// where the way up comes out on each floor: x, z, which way one looks
const ARRIVE = [[0, 16.4, 0], [13.4, 13.4, 1.57], [13.4, 13.4, 1.57], [-13.2, 14.08, -1.57], [-2.8, -4.7, 3.14], [-17.9, 13.4, -1.57]];
const KEY = 'hdm.save.v2', SET = 'hdm.settings.v2';
const mem = () => { try { return JSON.parse(window.name) || {}; } catch { return {}; } }, keep = (k, v) => { const m = mem(); if (v === undefined) delete m[k]; else m[k] = v; try { window.name = JSON.stringify(m); } catch { } };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return mem()[k] ?? null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { keep(k, v); } }, del(k) { try { localStorage.removeItem(k); } catch { keep(k); } } };
const V = new THREE.Vector3(), LIGHTS_HINT = 'Scroll, or 1 to 4: choose a light';
export class Game {
  constructor(app) {
    this.app = app; this.bal = balance; this.dlg = dialogue; this.canvas = app.querySelector('#view'); this.set = { quality: 'high', vhs: false, fps: false, soft: matchMedia('(prefers-reduced-motion:reduce)').matches, sens: 1, vol: .8, bob: true, bright: 1, fov: 93, ...(this.had = store.get(SET) || {}) }; if (!QUALITY[this.set.quality]) this.set.quality = 'high';
    const r = this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); r.setPixelRatio(1); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    if (!this.had.quality) { this.set.quality = guess(cardOf(r.getContext()), navigator.hardwareConcurrency, navigator.deviceMemory); this.set.auto = 1; } // nobody has chosen yet
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(balance.look.fov, 1, .05, 460); this.camera.rotation.order = 'YXZ'; this.scene.fog = new THREE.FogExp2(0x050608, .01); this.pipe = new Pipeline(r, QUALITY[this.set.quality]); this.post = { u: { glitch: this.pipe.u.uGlitch, sat: { value: 1 } }, render: (dt, o) => this.pipe.render(this.scene, this.camera, o, dt) }; this.flash = 0; this.boltIn = 5; this.fps = app.querySelector('#rate'); this.input = new Input(this.canvas); this.audio = new Audio(); this.audio.vol = this.set.vol; this.ui = new UI(app.querySelector('#ui')); this.bag = new Bag(this); this.debug = new Debug(this);
    this.time = 0; this.mode = 'boot'; this.trail = PATHLINE; this.wayline = WAYLINE; this.things = []; this.shakeV = 0; this.fade = 1; this.fadeT = 1; this.gust = 0; this.tremble = 0; this.eyeOffset = 0; this.said = {}; this.titleBeam = 1; this.dark = 0; this.env = { night: 0, fog: .01, hemi: 1 };
    this.input.onlock = l => { if (!l && ['foot', 'drive'].includes(this.mode) && !this.paused && !this.input.noLock) this.pause(); }; addEventListener('resize', () => this.resize()); this.canvas.addEventListener('webglcontextrestored', () => location.reload());
  }
  resize() { const w = this.app.clientWidth || innerWidth, h = this.app.clientHeight || innerHeight; const s = Math.min(devicePixelRatio || 1, (this.pipe.q.screen ?? 1440) / h, 2560 / w); this.r.setSize(Math.round(w * s), Math.round(h * s), false); this.camera.aspect = w / h; { const T = d => Math.tan(d * Math.PI / 360), was = this.fov0 = w / h < 1 ? 80 : this.bal.look.fov, k = this.zoom = clamp(T(clamp(this.set.fov, 60, 120)) / T(93), .5, 2); this.camera.fov = Math.atan(T(was) * k) * 360 / Math.PI; } this.camera.updateProjectionMatrix(); this.pipe.size(Math.round(w * s), Math.round(h * s)); this.vw = w; this.vh = h; }
  async boot() {
    const L = document.querySelector('.load'), b = L.querySelector('b'), bar = L.querySelector('s'); let n = 0; const roomWeight = 10, total = 20 + roomWeight; const step = async (t, f) => { b.textContent = t; bar.style.width = (n++ / total * 100) + '%'; await new Promise(r => setTimeout(r, 20)); return f(); };
    const q = QUALITY[this.set.quality]; await step('Mixing paint', () => initSurfaces(this.r, { samples: q.samples, half: q.tex < 1 })); initMaterials(await step('Mixing paint', () => buildTextureArray()));
    const S = this.scene; this.hemi = new THREE.HemisphereLight(0x8090b0, 0x30281c, 1); S.add(this.hemi);
    this.lamps = new Lamps(S); this.out = new Outdoors(S); await this.out.build(step); this.car = await step('Fuelling the car', () => buildCar()); S.add(this.car.group); this.hazard = this.lamps.add({ x: 0, y: 0, z: 0, color: 0xff8420, power: 9, range: 13, space: 0, on: false, prio: 2 });
    this.dashL = this.lamps.add({ x: 0, y: -99, z: 0, color: 0xffa860, power: .22, range: 2.2, space: 0, on: false, prio: 40, }); this.titleL = this.lamps.add({ x: 12.1, y: 0, z: 184.0, color: 0xcfdcec, power: 19, range: 11, haze: 0, space: 0, on: false, prio: 31, shadow: true }); this.titleR = this.lamps.add({ x: 8.7, y: 0, z: 177.0, color: 0xff8a3c, power: 34, range: 9, haze: 0, space: 0, on: false, prio: 30, shadow: true }); this.grid = new Map(); for (const k of this.out.colliders) this.collide(k);
    this.player = new Player(this); this.C = this.bal.characters.rationalist; this.gear = new Gear(this); this.body = new Body(this); this.drive = new Drive(this, this.car); this.rainInit(); this.S = this.fresh('rationalist');
    this.house = new House(this); await this.house.build(step); this.anomalies = new Anomalies(this);
    this.gear.equip('rationalist'); this.pipe.enrol(S); this.pipe.crowd = this.out.crowd; this.pipe.mirrors = this.house.mirrors; this.pipe.walls = () => this.house.walls();
    // Respect the small bounce cache. Start both while rooms are built.
    const lighting = Promise.all([0, 1].map(f => this.pipe.bounce.load(f)));
    const kinds = SURF.kinds();
    await step('Furnishing the mansion', () => this.preloadHouse((label, fraction) => {
      b.textContent = label;
      bar.style.width = ((n - 1 + roomWeight * fraction) / total * 100) + '%';
    }));
    n += roomWeight - 1;
    await step('Hanging the pictures', () => this.house.upload(kinds));
    await step('Polishing the brass', () => this.envMap());
    await step('Lighting the lamps', async () => {
      let timer;
      try {
        await Promise.race([lighting, new Promise(resolve => { timer = setTimeout(resolve, 5000); })]);
      } finally { clearTimeout(timer); }
    });
    this.resize();
    await step('Compiling shaders', async () => {
      const target = this.r.getRenderTarget();
      try {
        this.r.setRenderTarget(this.pipe.main);
        await this.r.compileAsync(S, this.camera);
      } finally { this.r.setRenderTarget(target); }
    });
    await step('Preparing the first frame', () => {
      this.title();
      this.frame(.016);
    });
    bar.style.width = '100%';
    let last = performance.now();
    const tick = t => { requestAnimationFrame(tick); if (this.manual) return; const dt = Math.min(.05, (t - last) / 1000); last = t; this.pace(dt); this.frame(dt); };
    requestAnimationFrame(tick); L.classList.add('off'); this.ready = true;
  }
  async preloadHouse(progress) {
    const H = this.house, count = H.sp.size;
    let waitingSince = null;
    while (!H.done || SURF.pending || SURF.fresh.length) {
      // prepare limits uploads to one per call. Batch them but let the browser
      // paint progress and run image decoders between slices.
      const end = performance.now() + 14;
      do {
        if (H.done) {
          if (!SURF.fresh.length) break;
          this.r.initTexture(SURF.fresh.shift());
        } else {
          H.prepare(Math.max(1, end - performance.now()));
        }
        if (!H.todo?.length && !SURF.fresh.length && SURF.pending) break;
      } while (performance.now() < end);
      const left = H.todo?.length ?? 0;
      const waiting = !left && !SURF.fresh.length && SURF.pending > 0;
      if (waiting) {
        waitingSince ??= performance.now();
        // A stalled download must not lock the player out of the menu.
        if (performance.now() - waitingSince >= 20000) break;
      } else waitingSince = null;
      if (left) progress('Furnishing rooms · ' + (count - left) + ' / ' + count, .85 * (1 - left / count));
      else if (waiting) progress('Loading pictures · ' + SURF.pending + ' left', .85);
      else progress('Uploading the mansion · ' + (H.raw?.length ?? 0) + ' left', .95);
      await new Promise(resolve => setTimeout(resolve, waiting ? 15 : 0));
    }
    this.lamps.dirty();
  }
  // Finish late downloads if the startup wait expired.
  behind(dt) {
    if (this.house?.done && SURF.fresh.length) this.r.initTexture(SURF.fresh.shift());
    const H = this.house, m = this.mode, P = this.player; if (!H || H.done) return; const still = P.speed < .2, ms = this.fade > .98 ? 24 : m === 'title' || m === 'drive' ? clamp(dt * 300, 4, 10) : m === 'foot' ? (still ? 5 : P.space ? 2 : 3) : 0; if (ms) H.prepare(ms);
  }
  // measure speed; lower the picture size in steps if the machine cannot hold about 50 a second, raise it again when it can
  pace(dt) { if (document.hidden || dt > .5 || this.paused || !['foot', 'drive'].includes(this.mode)) { this.pn = this.ps = 0; return; } this.pn = (this.pn || 0) + 1; this.ps = (this.ps || 0) + dt; if (this.ps < 1) return; const f = this.pn / this.ps; this.pn = this.ps = 0; const P = this.pipe, max = P.most, least = P.q.least ?? .42; if (this.fps) this.fps.textContent = this.set.fps ? `${Math.round(f)} frames a second · ${P.main.width} × ${P.main.height}` : ''; let s = P.scale; if (f < 47) { this.good = 0; if ((this.bad = (this.bad || 0) + 1) >= 2) { s *= f < 28 ? .75 : .88; this.bad = 0; this.cap = Math.max(least, s); } } else { this.bad = 0; if (f > 57 && s < max && (this.good = (this.good || 0) + 1) > 12 && s * 1.1 <= (this.cap ?? max) * 1.16) { s = Math.min(max, s * 1.1); this.good = 0; } } s = clamp(s, least, max); if (Math.abs(s - P.scale) > .01) { P.scale = s; P.size(P.w, P.h); } }
  collide(c) { const k = Math.floor(c.x / 4) + ',' + Math.floor(c.z / 4); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(c); }
  near(x, z) { const o = [], a = Math.floor(x / 4), b = Math.floor(z / 4); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = this.grid.get((a + i) + ',' + (b + j)); if (q) o.push(...q); } return o; }
  // a small picture of the kitchen all round, used for what metal and glaze reflect
  envMap() { const e = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(.1, 40, e), H = this.house; c.position.set(-8.2, 1.35, 8.6); const s = H.sp.get(1 + 61), vm = this.gear.vm.visible, o = [this.out.g.visible, H.grounds.g.visible]; this.gear.vm.visible = this.out.g.visible = H.grounds.g.visible = false; s.g.visible = true; SURF.dbg.value = 2; G.uAOn.value = 0; c.update(this.r, this.scene); SURF.dbg.value = 0; G.uAOn.value = 1; s.g.visible = false; this.gear.vm.visible = vm; [this.out.g.visible, H.grounds.g.visible] = o; SURF.env.value = e.texture; this.r.setRenderTarget(null); }
  fresh(id) { const T = this.bal.characters[id]; return { id, seed: newSeed(), charge: 1, spares: T.torch.spares || 0, matches: this.bal.match.perBox, sticks: [], candles: 0, stubs: [], holders: 0, letters: 0, glow: 0, L: null, R: { k: 'torch' }, have: { torch: 0, phone: T.phone ? 1 : 0 }, out: [], back: 0, torchOn: false, lantern: false, keys: [], notes: [], flags: {}, taken: {}, photos: [], pos: null, obj: 'drive', t: 0 }; }
  // ---------------------------------------------------------------- menus
  title() {
    this.mode = 'title'; this.paused = false; this.climb = null; this.ui.clear(); this.ui.objective(''); this.app.classList.remove('play'); this.ui.big([]); this.drive.parked(); this.car.lamps.emissiveIntensity = .3; this.car.gauges.emissiveIntensity = 0; this.house?.leave?.(); this.audio.musicStop?.(); this.fade = 1; this.fadeT = 0; this.lie = 0; this.player.lift = 0; document.exitPointerLock?.();
    const D = this.dlg.characters, has = store.get(KEY); const m = this.ui.menu; m.className = 'menu on'; m.innerHTML = `<div class="in"><h1>${this.dlg.cards.title}</h1><p class="s">${this.dlg.cards.sub}</p>${has ? `<button data-a="cont"><b>Continue</b><em>${D[has.id].name}</em></button>` : ''}${Object.keys(D).map(k => `<button data-c="${k}"><b>${D[k].name}</b><em>${this.bal.characters[k].difficulty}</em><small>${D[k].blurb} ${D[k].kit}</small></button>`).join('')}<div class="row"><button data-a="set"><b>Settings</b></button></div><p class="note credits">Car: “Executive Sedan” by vinish.dev (vinish.dev/free-3d-models), CC BY 4.0, changed for the game.</p></div>`;
    m.querySelectorAll('[data-c]').forEach(b => { const f = () => { this.sel = b.dataset.c; m.querySelectorAll('[data-c]').forEach(q => q.classList.toggle('sel', q === b)); }; b.onmouseenter = f; b.onfocus = f; b.onclick = () => this.begin(b.dataset.c); }); m.querySelector('[data-a=cont]')?.addEventListener('click', () => this.resume(has)); m.querySelector('[data-a=set]').onclick = () => this.settings(() => this.title());
  }
  settings(back) {
    const s = this.set, m = this.ui.menu; m.classList.add('on'); const tick = (id, t) => `<label>${t}<input type="checkbox" id="${id}" ${s[id] ? 'checked' : ''}></label>`, bar = (id, t, a, b, c) => `<label>${t}<input type="range" id="${id}" min="${a}" max="${b}" step="${c}" value="${s[id]}"></label>`; m.innerHTML = `<div class="in"><h2>Settings</h2><label>Quality<select id="quality">${Object.keys(QUALITY).map(v => `<option value="${v}" ${v === s.quality ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></label><p class="note">${s.auto ? 'Picked to suit this computer. ' : ''}A new quality starts the game again from your last autosave.</p>${bar('bright', 'Brightness', .5, 2, .05)}${bar('fov', `Field of view <output>${s.fov}°</output>`, 60, 120, 1)}${bar('sens', 'Look speed', .2, 3, .05)}${bar('vol', 'Volume', 0, 1, .02)}${tick('vhs', 'Lo-fi static filter')}${tick('soft', 'Softer lightning')}${tick('bob', 'Head bob')}${tick('fps', 'Show frame rate')}<button data-a="back"><b>Back</b></button></div>`;
    for (const k of ['vhs', 'bob', 'soft', 'fps']) m.querySelector('#' + k).onchange = e => { s[k] = e.target.checked; if (k === 'fps' && this.fps) this.fps.textContent = ''; store.set(SET, s); }; for (const k of ['sens', 'vol', 'bright', 'fov']) m.querySelector('#' + k).oninput = e => { s[k] = +e.target.value; if (k === 'vol') this.audio.volume(s.vol); if (k === 'fov') { m.querySelector('output').textContent = s.fov + '°'; this.resize(); } store.set(SET, s); }; m.querySelector('#quality').onchange = e => { s.quality = e.target.value; delete s.auto; store.set(SET, s); location.reload(); }; m.querySelector('[data-a=back]').onclick = back;
  }
  keysHelp() {
    const i = this.S.id, L = [['W A S D', 'Walk'], ['Shift', 'Run'], ['C', 'Crouch, or stand up'], ['E', 'Use, take'], ['Scroll, or 1 2 3 4', 'Right hand: torch, candle, glow stick, match'], ['Left click', 'Light it, or put it out'], [i === 'stranger' ? 'Right click (hold)' : 'Right click', { rationalist: 'Torch: beam or lantern', stranger: 'Wind the torch', coward: 'Smack the torch' }[i]], ...(i === 'stranger' ? [] : [['R', 'Change the batteries']]), ['Q', i === 'rationalist' ? 'Left hand: phone up, or away' : 'Left hand: the last note you found'], ...(i === 'rationalist' ? [['With the phone', 'Click and swipe. In the camera, click takes a photo and right click goes back']] : []), ['G', 'Drop what you hold'], ['Tab', 'What you carry'], ['Esc', 'Pause']];
    return `<dl>${L.map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl>`;
  }
  pause() { if (this.paused) return; this.bag.show(false); this.paused = true; const m = this.ui.menu; m.className = 'menu pause on'; m.innerHTML = `<div class="in"><h2>Paused</h2>${this.goal ? `<p class="goal">${this.goal}</p>` : ''}<button data-a="go"><b>Resume</b></button><button data-a="set"><b>Settings</b></button>${this.debug.known ? '<button data-a="debug"><b>Debug mode</b></button>' : ''}<button data-a="quit"><b>Leave to title</b></button>${this.keysHelp()}</div>`; m.querySelector('[data-a=go]').onclick = () => this.unpause(); m.querySelector('[data-a=set]').onclick = () => this.settings(() => { this.paused = false; this.pause(); }); m.querySelector('[data-a=debug]')?.addEventListener('click', () => this.debug.menu(() => { this.paused = false; this.pause(); })); m.querySelector('[data-a=quit]').onclick = () => { this.audio.mute(); this.title(); }; document.exitPointerLock?.(); this.audio.ctx?.suspend(); }
  unpause() { this.paused = false; this.ui.menu.classList.remove('on'); this.audio.ctx?.resume(); this.input.lock(); this.canvas.focus(); }
  // ---------------------------------------------------------------- session
  begin(id) { this.audio.start(); this.audio.volume(this.set.vol); this.S = this.fresh(id); this.setChar(id); this.fadeT = 1; this.ui.menu.className = 'menu'; this.input.lock(); this.mode = 'black'; this.after(1.2, () => { this.house?.reset?.(this.S); this.anomalies.reset(); this.startDrive(); }); }
  setChar(id) { this.car?.dress({ id, low: (this.bal.characters[id].eye - 1.62) * .5 }); this.C = this.bal.characters[id]; this.L = this.dlg.characters[id].lines; this.gear.equip(id); this.body.set(id); this.audio.sex(id === 'coward' ? 'f' : 'm'); this.audio.cast(id, Object.values(this.L).flat().map(e => e.a).filter(Boolean)); this.ui.hush = () => this.audio.hush(); this.said = {}; this.lowSaid = false; this.eyeOffset = (this.C.eye - 1.62) * .5; }
  startDrive() { this.mode = 'drive'; this.leaving = 0; this.wet = 0; this.player.yaw = this.player.pitch = 0; this.drive.reset(); this.setObj('drive'); this.fade = 1; this.fadeT = 0; this.app.classList.remove('play'); this.after(1.5, () => this.mode === 'drive' && !this.leaving && this.ui.help('Space: skip', 5)); this.after(4, () => this.mode === 'drive' && this.say('drive_start')); }
  resume(s) { this.audio.start(); this.audio.volume(this.set.vol); this.input.lock(); this.ui.menu.className = 'menu'; this.S = this.older({ ...this.fresh(s.id), ...s, photos: [] }, s); this.setChar(s.id); this.snap = structuredClone({ ...this.S, photos: [] }); this.snapPhotos = []; this.fadeT = 1; this.mode = 'black'; this.after(1.1, () => this.restore(false)); }
  // saves from before there were candle holders, or while there was a gate on Stair C, still work
  older(S, was = S) { if (!was.have) { S.have = { torch: 0, phone: this.bal.characters[S.id].phone ? 1 : 0 }; S.out = []; S.L = was.L ?? null; S.R = was.R ?? null; if (!S.R) S.R = { k: 'torch' }; else S.have.torch = 1; S.sticks = was.stick > 0 ? [was.stick] : []; delete S.stick; } if (S.candleT > 0) S.stubs = [Math.min(1, S.candleT / 150) * this.bal.candle.burn]; delete S.candleT; if (['key', 'gate'].includes(S.obj)) S.obj = 'up'; if (!was.seed) this.beforeRoute(S); Lift.older(S); { const p = S.pos; /* the China room and the Coat room are behind the locked door of the electrical room now */ if (p && !S.flags['open:' + ROOM] && p.x > 15.2 && p.x < 19.2 && p.z > 2.5 && p.z < 13 && floorOf(p.y) === 1) S.pos = { x: 14.7, y: LV[1], z: 8.2, yaw: 0, space: sid(1, HALL) }; } { const p = S.pos; /* before the front door jammed: whoever has been further in has it shut behind them */ if (was.flags?.inside && !S.flags.jammed && (S.flags.floor1 || S.flags['save:lounge0'] || p && p.space && (p.z < this.bal.ambient.slamFrom || p.y > 1)) && !(p && !p.space && p.z > 19)) S.flags.jammed = 1; } return S; }
  // A save from before the house had its route. What has been reached stays reached: the keys that lead there are in the pocket, and
  // whoever was in the house stands at the stairs of the same floor, because some of the walls are elsewhere now
  beforeRoute(S) {
    const K = this.bal.pickups.keys, give = n => { S.taken[keyId(n)] = 1; if (!this.gear.hasKey.call({ g: { S } }, n) && !S.out.some(e => e.name === n)) S.keys.push(n); }; S.keys = S.keys.filter(k => k !== 'Key to Stair C'); for (let f = 2; f < 6; f++) if ([2, 3, 4, 5].some(q => q >= f && S.flags['floor' + q])) give(K[f - 2].name);
    for (const q of this.bal.pickups.supply) if (S.keys.includes(q.name) || S.L?.name === q.name || S.R?.name === q.name || S.out.some(e => e.name === q.name)) S.taken[keyId(q.name)] = 1; const p = S.pos; if (!p || Math.abs(p.x) > 19.1 || Math.abs(p.z) > 19.1) return; const f = floorOf(p.y), [x, z, yaw] = ARRIVE[f]; S.pos = { x, y: LV[f], z, yaw, space: sid(f, HALL) };
  }
  save(quiet) { const P = this.player, S = this.S; this.house?.loose?.writeAll(); S.pos = { x: P.p.x, y: P.p.y, z: P.p.z, yaw: P.yaw, space: P.space }; const { photos, ...rest } = S; this.snap = structuredClone(rest); this.snapPhotos = photos.slice(); store.set(KEY, rest); if (!quiet) this.saves = (this.saves || 0) + 1; }
  // keys and what they have opened outlast a death: nobody has to find one twice, or is left without one that is needed
  keepKeys(old, S) { if (old.notes) S.notes = old.notes.slice(); for (const k in old.flags) if (k.startsWith('open:') || /^(save:)?power$/.test(k)) S.flags[k] = 1; if (old.flags.tripped) S.flags.tripped = 1; else delete S.flags.tripped; /* what the lift has put out stays out, and what was put right stays right */ if (old.lights) S.lights = { ...old.lights }; for (const { name } of KEYS) if (old.taken[keyId(name)]) { S.taken[keyId(name)] = 1; if (old.keys.includes(name) || old.L?.name === name || old.R?.name === name) S.out = (S.out || []).filter(e => e.name !== name); if (!S.keys.includes(name) && S.L?.name !== name && S.R?.name !== name && !S.out?.some(e => e.name === name)) S.keys.push(name); } }
  // a note that has been taken stays with whoever took it: it goes into the save there is at once
  keepNotes() { const N = this.S.notes, s = this.snap; if (!N?.length || !s) return; s.notes = N.slice(); s.read = { ...s.read, ...this.S.read }; const e = store.get(KEY); if (e) store.set(KEY, { ...e, notes: s.notes }); }
  restore(died) { // latest autosave: place, inventory, charge, matches, progress. Nothing in the house remembers.
    if (died) { this.keepKeys(this.S, this.snap); store.set(KEY, this.snap); } const s = structuredClone(this.snap); this.S = { ...s, photos: this.snapPhotos.slice() }; this.gear.sort(); this.gear.out(); this.bag.show(false); this.drive.parked(); this.house?.reset?.(this.S); this.anomalies.reset(); this.climb = null; const p = s.pos; this.player.put(p.x, p.z, p.y, p.yaw); this.player.space = p.space || 0; this.house?.enter?.(this.player); this.mode = 'foot'; this.app.classList.add('play'); if (died) this.ui.clear(); this.post.u.glitch.value = 0; this.fallV = 0; this.player.roll = 0; this.lowSaid = false; this.obj(); this.fade = 1; this.fadeT = 1; this.lie = died ? 1 : 0; this.audio.mute([], .05);
    if (died) { this.after(.9, () => { this.audio.play('wake', null, this.S.id === 'coward' ? 1 : .55); this.fadeT = 0; }); this.after(1.5, () => { this.say('wake', { silent: true }); }); } else this.after(.2, () => { this.fadeT = 0; });
  }
  after(t, f) { (this.timers ??= []).push({ t, f, m: null }); }
  setObj(k) { this.S.obj = k; this.obj(); } obj() { this.ui.objective(this.goal); }
  // there are three goals and no more: shelter, until the house is near; help, until its door has slammed shut; and from then on the way out.
  // S.obj counts finer than that, because the story does
  get goal() { const S = this.S, o = this.dlg.objectives; return ['drive', 'stop'].includes(S.obj) ? '' : S.flags.jammed ? o.out : ['path', 'light'].includes(S.obj) ? o.shelter : o.help; }
  // how something is done, said once in a game, when it is first of use. The whole list is on the Esc screen
  hint(k, text, dur = 5) { const F = this.S.flags; if (F['hint:' + k] || this.mode !== 'foot') return; F['hint:' + k] = 1; this.ui.help(text, dur); }
  clock() { const m = 18 * 60 + 47 + Math.floor((this.S.t || 0) / 60); return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`; }
  say(ev, o = {}) {
    const l = this.L?.[ev]; if (!l) return false; const s = this.said[ev] ??= { n: 0, t: -99 }; if (o.once && this.S.flags['said:' + ev]) return false; if (this.time - s.t < (o.gap ?? 1.5)) return false; if (o.quiet && this.ui.talking) return false; this.S.flags['said:' + ev] = 1; s.t = this.time; const e = o.random ? l[Math.floor(Math.random() * l.length)] : l[Math.min(s.n, l.length - 1)]; s.n++; const A = this.audio; if (e.now) this.ui.clear();
    if (A.has(e.a)) this.ui.say(e.t, Math.max(e.t ? 1.7 + e.t.length * .055 : 0, e.d + .3), () => A.voice(e.a)); else { if (e.t) this.ui.say(e.t); if (e.v && !o.silent) A.play(e.v, null, e.v === 'whisper' ? .7 : .9); } return true;
  }
  shake(v) { this.shakeV = Math.max(this.shakeV, v); }
  event(n) {
    if (n === 'breakdown_start') { this.after(.9, () => this.say('breakdown')); this.wet = 0; this.after(2.2, () => this.audio.play('cough', null, .7)); }
    if (n === 'stopped') { this.hazard.on = true; }
  }
  getOut() { const D = this.drive, c = this.car.group; this.fadeT = 1; this.audio.play('carOpen', null, .9); this.ui.help('', 0); this.mode = 'black'; this.app.classList.add('play'); this.after(.75, () => { const y = c.rotation.y; this.car.driver.visible = false; V.set(-1.75, 0, .1).applyAxisAngle(THREE.Object3D.DEFAULT_UP, y).add(c.position); this.mode = 'foot'; if (!D.stopped || D.x > this.bal.drive.stopX + .5) { D.parked(); V.set(-1.75, 0, .1).applyAxisAngle(THREE.Object3D.DEFAULT_UP, c.rotation.y).add(c.position); } this.car.gauges.emissiveIntensity = .1; this.wet = this.bal.storm.drizzle; this.player.put(V.x, V.z, null, y - .55); this.player.space = 0; this.S.carLeft = this.S.t; D.head = 0; this.car.lamps.emissiveIntensity = .05; P0(this); this.fadeT = 0; this.setObj('path'); this.save(); this.after(.3, () => this.audio.play('carDoor', null, .9)); this.after(4.5, () => this.hint('torch', 'Left click: torch')); if (this.C.phone) this.after(26, () => this.hint('phone', 'Q: phone')); }); }
  tryCar() {
    const S = this.S, B = this.bal.car; if (this.starting) return; const deja = this.anomalies?.by.dejavu; deja?.mark('try');
    // whoever has got out of there once has done enough: it starts at the first try
    if (S.flags.over) { this.starting = true; this.audio.play('starter', this.car.group.position, 1); return this.after(1.2, () => { this.starting = false; this.driveOff(); }); } if (S.t - (S.carLeft || 0) < B.coolSeconds) { this.audio.play('starter', this.car.group.position, .7); this.say('car_hot', { gap: 4 }); return; } S.tries = (S.tries || 0) + 1; this.starting = true; this.audio.play('starter', this.car.group.position, 1);
    this.after(1.2, () => { this.starting = false; if (S.tries < B.triesToStart) { deja?.mark('fail'); this.audio.play('cough', this.car.group.position, .8); this.say('car_fail', { gap: 1 }); } else this.driveOff(); });
  }
  // the other way out: the car starts after all. It takes a few seconds, and a key press ends it sooner
  driveOff() {
    const A = this.audio; A.play('catch', this.car.group.position, 1); A.bed('idle', .30, .8); A.engine(.25, .2); this.car.lamps.emissiveIntensity = 7; this.hazard.on = false; this.ui.clear(); this.ui.marker(null); this.ui.help('', 0); this.say('car_start'); this.mode = 'black'; this.fadeT = 1; this.setObj('after'); this.ending = {};
    const at = (t, f) => { const e = this.ending; this.after(t, () => { if (this.ending === e) f(); }); }; at(.9, () => { A.play('carDoor', null, .8); A.engine(.7, .8); A.bed('idle', 0, 1.2); A.bed('engine', .30, 1.2); A.speed('tyres', .9); A.bed('tyres', .32, 2); }); at(1.3, () => { this.ui.big(this.dlg.endings.leave); this.ui.help('Space: skip', 4); }); at(5.8, () => { A.mute([], 1.2); this.ui.big([]); }); at(7, () => this.endNow());
  }
  endNow() { if (!this.ending) return; this.ending = null; this.audio.mute([], .3); this.ui.big([]); this.ui.help('', 0); this.ui.clear(); store.del(KEY); this.title(); }
  // ---------------------------------------------------------------- frame
  frame(dt) {
    this.time += dt; U.uTime.value = this.time; const I = this.input, P = this.player, m = this.mode; if (I.pressed('Escape') && this.house?.notes?.open) { this.house.notes.close(); I.hit.delete('Escape'); } if (I.pressed('Escape') && ['foot', 'drive'].includes(m) && !this.paused) this.pause(); this.debug.update();
    if (m !== 'foot') { this.bag.show(false); this.house?.notes?.close(true); } if (m !== 'foot' && this.ui.ml != null) { this.ui.marker(null); this.ui.ml = null; } if (this.ending && I.pressed('Space', 'Enter', 'KeyE', 'Escape', 'Mouse0')) this.endNow();
    if (!this.paused) {
      if (this.timers?.length) { const due = []; this.timers = this.timers.filter(t => (t.t -= dt) > 0 || (due.push(t), false)); for (const t of due) t.f(); }
      this.gust = noise(this.time * .23, 4) * .8 + noise(this.time * 1.1, 8) * .3; U.uWind.value = .35 + this.gust * .9;
      if (m === 'drive') this.driveFrame(dt); else if (m === 'foot') this.footFrame(dt); else if (m === 'fall') this.house.fallFrame(dt); else if (m === 'title') this.titleFrame(dt);
      this.anomalies.update(dt);
      if (m !== 'foot') this.gear.update(dt, I, P); this.shakeV = damp(this.shakeV, 0, 5, dt);
    }
    this.behind(dt);
    this.atmosphere(dt); this.ui.update(dt); this.fade = damp(this.fade, this.fadeT, this.fadeK || 4.5, dt); if (Math.abs(this.fade - this.fadeT) < .004) this.fade = this.fadeT; this.pipe.u.uFade.value = this.fade; this.pipe.u.uTape.value = damp(this.pipe.u.uTape.value, this.set.vhs ? 1 : 0, 14, dt);
    this.camera.updateMatrixWorld(); if (this.audio.on) { this.camera.getWorldDirection(V); this.audio.listener(this.camera.position, V); } this.pipe.u.uE.value = this.bal.look.exposure * this.set.bright; this.lamps.update(dt, this.camera.position, this.house?.active ? s => this.house.sees(s) : null); this.out.update(this.camera.position, dt, this.far ?? 1); this.draw(dt); this.gear.phoneDraw(dt, this.canvas); I.end();
  }
  titleFrame() { U.uLod.value = this.pipe.q.near ?? 1; const c = this.camera, t = this.time; c.position.set(22.8, roadY(20) + 1.62 + Math.sin(t * .5) * .008, 131.6); c.lookAt(V.set(16.4, roadY(12) + 1.75, 112)); c.rotation.z += (noise(t * .4, 3) - .5) * .006; }
  driveFrame(dt) {
    const I = this.input, D = this.drive, H = this.house; U.uLod.value = 1.25 * Math.max(.85, this.pipe.q.near ?? 1); D.update(dt); this.car.group.updateMatrixWorld(true); D.camera(this.camera, dt); this.camera.updateMatrixWorld(); { const c = V.set(-.38, .99, -.24).applyMatrix4(this.car.group.matrixWorld); Object.assign(this.dashL, { x: c.x, y: c.y, z: c.z, on: true, power: .05 + .16 * Math.min(1, this.car.gauges.emissiveIntensity) }); }
    if (D.x < 340 && !D.dead) this.say('drive_mid', { once: true }); if (D.x < 145 && !D.dead) this.say('drive_straight', { once: true }); if (D.still > this.bal.drive.stay && (H.floorDone >= 1 || D.still > this.bal.drive.stay + 7) && !this.leaving || I.pressed('Space', 'Enter', 'KeyE') && !this.leaving) { this.leaving = 1; if (!D.stopped) { this.ui.clear(); this.hazard.on = true; } this.getOut(); }
  }
  footFrame(dt) { U.uLod.value = .72 * (this.pipe.q.near ?? 1);
    const I = this.input, P = this.player, S = this.S; S.t += dt; this.house?.notes?.update(I); this.bag.update(I, dt); this.house?.lift?.first(dt, P); const slow = this.gear.update(dt, I, P); if (this.climb) { this.climbFrame(dt); this.house?.update?.(dt, P); return this.body.update(dt, P); } if (this.lie > 0) { this.lie = Math.max(0, this.lie - dt * .55); const k = smooth(0, 1, this.lie); P.lift = k * (this.C.eye - .32); P.roll = k * .5; } else { P.lift = 0; P.roll = 0; } P.update(dt, I, slow * (1 - .7 * this.lie)); this.house?.update?.(dt, P); this.body.update(dt, P); this.use(I); this.fear(dt); this.story(dt);
  }
  // what the player is looking at and could put a hand to, or nothing
  aim() {
    const c = this.camera, P = this.player, H = this.house, inside = H?.active, dir = c.getWorldDirection(new THREE.Vector3()), it = inside ? H.things() : [...this.things], L = []; if (!P.space) it.push(this.carDoor(), this.trunk(), this.rail());
    for (const t of it) { if (t.on && !t.on()) continue; V.copy(t.p).sub(c.position); const d = V.length(); if (d > (t.r ?? 2)) continue; const a = V.dot(dir) / d; if (a < (t.a ?? .8)) continue; if (!P.crouch && t.low?.()) { this.hint('low', 'C: crouch'); continue; } L.push([a * 14 - d * .25, t]); }
    L.sort((a, b) => b[0] - a[0]); for (const [, t] of L) if (!inside || t.car || H.reach(c.position, t)) return t; return null;
  }
  use(I) {
    if (this.bag.open || this.house?.notes?.open || this.gear.phoneUp) return this.ui.marker(null); const c = this.camera, best = this.aim();
    if (best) { V.copy(best.p).project(c); this.ui.marker({ x: (V.x * .5 + .5) * this.vw, y: (-V.y * .5 + .5) * this.vh }, typeof best.label === 'function' ? best.label() : best.label); this.hint('use', 'E: use, or take'); if (I.pressed('KeyE')) best.act(); } else this.ui.marker(null);
  }
  // the road barrier can be climbed in one place, and only on the way out
  rail() { return this._rl ??= { car: 1, p: new THREE.Vector3(CLIMB.x, heightAt(CLIMB.x, 123.05) + .72, 123.0), r: 2.1, a: .55, label: 'Climb over', on: () => !this.climb && this.player.p.z < CLIMB.z + .6 && Math.abs(this.player.p.x - CLIMB.x) < 1.6, act: () => { const P = this.player; this.climb = { t: 0, x: P.p.x, y: P.p.y, z: P.p.z }; P.crouch = false; P.vel.set(0, 0, 0); this.S.flags.over = 1; if (this.S.obj !== 'car') this.S.obj = 'after'; this.obj(); this.ui.marker(null); this.anomalies.kit.play('climb', this._rl.p, .8); if (!this.anomalies.by.dejavu.s.done) this.anomalies.by.dejavu.ready(); } }; }
  // hands on the rail, a leg over it, and down on the other side. The head looks at what the feet do, and comes up towards the car
  climbFrame(dt) {
    const C = this.climb, P = this.player; C.t = Math.min(1, C.t + dt / 2.5); const k = C.t, go = smooth(.26, .76, k), y1 = heightAt(CLIMB.x, CLIMB.to), up = smooth(.14, .42, k) * (1 - smooth(.62, .84, k)), c = this.car.group.position; P.p.set(lerp(C.x, CLIMB.x, smooth(0, .3, k)), lerp(C.y, y1, go), lerp(C.z, CLIMB.to, go)); P.vel.set(0, 0, 0); P.speed = 0; P.space = 0; P.eyeY = P.p.y; P.cr = damp(P.cr || 0, 0, 8, dt);
    P.lift = -.40 * up + .13 * Math.sin(Math.PI * smooth(0, .2, k)) + .16 * Math.sin(Math.PI * smooth(.78, 1, k)); P.roll = .11 * Math.sin(Math.PI * smooth(.2, .8, k)); const to = k < .55 ? Math.PI : Math.atan2(P.p.x - c.x, P.p.z - c.z); let d = (to - P.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; P.yaw += d * (1 - Math.exp(-(k < .55 ? 5 : 4) * dt)); P.pitch = damp(P.pitch, k < .62 ? -.72 : -.05, 4.5, dt); P.camera(dt);
    if (k > .8 && !C.down) { C.down = 1; this.audio.step('asphalt', 1.1); this.shake(.12); } if (k >= 1) { this.climb = null; P.lift = P.roll = 0; P.put(P.p.x, P.p.z, y1, P.yaw); P.pitch = -.05; if (this.anomalies.by.dejavu.s.done) this.setObj('car'); this.save(true); }
  }
  // two glow sticks lie in the boot, for whoever has it easy
  trunk() { const c = this.car.group; if (this._bt) this._bt.p.set(0, .95, 2.35).applyMatrix4(c.matrixWorld); return this._bt ??= { car: 1, p: new THREE.Vector3(0, .95, 2.35).applyMatrix4(c.matrixWorld), r: 2.2, a: .7, label: 'Take the glow sticks from the boot', on: () => !!this.C.glowSticks && !this.S.taken.glow && !this.starting, act: () => { this.anomalies.by.dejavu.mark('boot'); this.S.taken.glow = 1; this.S.glow += this.bal.glow.sticks; this.audio.play('carOpen', this._bt.p, .7); this.after(.9, () => this.audio.play('carDoor', this._bt.p, .7)); this.hint('lights', LIGHTS_HINT); this.save(true); } }; }
  carDoor() { const c = this.car.group; if (this._cd) { const P = this.player.p, q = this._cd; V.set(P.x, P.y, P.z); c.worldToLocal(V); q.p.set(V.x < 0 ? -.95 : .95, 1.0, .1).applyMatrix4(c.matrixWorld); } return this._cd ??= { car: 1, p: new THREE.Vector3(-.95, 1.0, .1).applyMatrix4(c.matrixWorld), r: 2.4, a: .7, label: 'Start the car', on: () => this.S.t - (this.S.carLeft || 0) > 8 && !this.starting && !this.anomalies.by.dejavu.on, act: () => this.tryCar() }; }
  lightLevel() { const P = this.player, g = this.gear; let e = this.lamps.level(this.camera.position, P.space) * .06; if (g.k > .3) e += .2 * this.S.charge + .1; if (g.match) e += .3; else if (g.L?.k === 'glow' || g.R?.k === 'glow') e += .15; if (!P.space) e += .12 + this.env.night * .04; return e + this.flash * .6; }
  fear(dt) {
    const A = this.C, F = this.bal.fear; if (!A.tremble) { this.tremble = 0; return; } const l = this.lightLevel(); this.dark = l < F.lightThreshold ? this.dark + dt : Math.max(0, this.dark - dt * 3); const t = clamp(this.dark / F.darkSeconds); this.tremble = damp(this.tremble, F.shiver[0] * (this.house?.calm ? 0 : 1) + t * F.shiver[1], 1.2, dt); this.audio.bed('breath', F.breath[0] + t * F.breath[1], 1.5); if (this.dark > F.darkSeconds && (this.wh = (this.wh ?? 0) - dt) < 0) { this.wh = lerp(...F.whisperEvery, Math.random()); this.say('dark', { random: true, quiet: true, gap: 5 }); }
  }
  story(dt) {
    const P = this.player, S = this.S, { x, z } = P.p; if (P.space || this.mode !== 'foot') return; const A = this.audio; const p = pathAt(x, z);
    if (Math.hypot(x - GAP.x, z - 124) < 6) this.say('barrier', { once: true }); if (z > 50 && p.d < 4 && p.t > .15 && p.t < .5 && S.obj === 'path') { this.setObj('light'); this.say('leave_car', { once: true }); } if (p.d < 8 && p.t > .38 && z < 104) this.say('path_deep', { once: true }); if (z < 70 && Math.abs(x) < 26) { if (this.say('house_seen', { once: true }) || !S.flags.house) { S.flags.house = 1; this.setObj('house'); this.save(); } }
    if (z < 25 && Math.abs(x) < 5) this.say('front_door', { once: true }); if (this.S.id === 'rationalist' && (this.tk = (this.tk ?? 40) - dt) < 0) { this.tk = lerp(...this.bal.ambient.talkEvery, Math.random()); this.say('idle', { random: true, quiet: true }); }
    if ((this.owl = (this.owl ?? 14) - dt) < 0) { this.owl = 18 + Math.random() * 40; A.play(Math.random() < (this.wet < .6 ? .45 : 0) ? 'crow' : 'owl', { x: x + (Math.random() - .5) * 60, y: P.p.y + 9, z: z + (Math.random() - .5) * 60 }, 3); }
  }
  rainInit() { const n = 1500, p = new Float32Array(n * 6), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); a[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(a, 1)); this.rainM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Vector3() }, uTime: U.uTime, k: { value: 0 }, sp: { value: new THREE.Vector3() }, sd: { value: new THREE.Vector3(0, 0, -1) }, si: { value: 0 }, sc: { value: .9 }, fl: { value: 0 } }, vertexShader: `attribute float e; uniform vec3 c,sp,sd; uniform float uTime,k,si,sc,fl; varying float a; void main(){ vec3 s=vec3(16.,11.,16.); vec3 p=position*s; p.y-=uTime*13.; p.x+=uTime*1.2; p=mod(p-c,s)-s*.5+c; p.y+=e*.34; p.x-=e*.03; vec3 l=p-sp; float d=length(l); float t=smoothstep(sc-.02,sc+.05,dot(l/d,sd))*si/(1.+d*d*.12); a=(.4+.6*k)*(.030+t*.20+fl*.10)*step(fract(position.x*91.),k); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(.62,.70,.80),a); }' }); this.rain = new THREE.LineSegments(g, this.rainM); this.rain.frustumCulled = false; this.rain.renderOrder = 7; this.scene.add(this.rain); }
  // ---- weather
  // rain falls from the moment the car dies; once somebody has been in the house it is a thunderstorm
  storm(dt, inside) {
    const B = this.bal.storm, S = this.S, live = ['foot', 'fall'].includes(this.mode) && S.flags.storm && !(inside && (this.house.ownsSound || this.house.meadow.on)); if (this.mode === 'foot' && this.player.space && !S.flags.storm) { S.flags.storm = 1; this.boltIn = 4.5; }
    if (live && !this.paused && (this.boltIn -= dt) < 0) this.strike(); let e = 0; const b = this.bolt; if (b) { b.t += dt; for (const [t, k, d] of b.p) if (b.t > t) e = Math.max(e, k * Math.exp(-(b.t - t) / d) * Math.min(1, (b.t - t) * 60 + .4)); if (!b.said && b.t > b.wait) { b.said = 1; this.audio.thunder(b.near, inside); if (b.near > .75) this.shake(.18); } if (b.t > 1.6 && b.said) this.bolt = null; } if (!live) e = 0; this.flash = this.set.soft ? damp(this.flash, e * .45, 5, dt) : e; if (this.flash < .004) this.flash = 0;
    // indoors it comes in by the windows and by nothing else: the bolt throws their light and the shadow of their bars, and the rest of
    // the room stays dark but for what those patches throw back. Where no window is in sight there is only the thunder
    if (!inside) this.sky = 1; else if (this.flash) { if (this.fresh1 || (this.skyT = (this.skyT || 0) - dt) <= 0) { this.skyT = .1; const c = this.camera.position; this.sky = this.house.skyAt(c.x, c.z, this.player.p.y); } }
  }
  strike(dir) {
    const B = this.bal.storm, R = Math.random, near = R() ** 1.4; this.boltIn = lerp(...B.every, R()); this.fresh1 = 1; this.lamps.tick = 0; const p = [[0, .55 + .45 * near, .07]]; let t = .07 + R() * .07; for (let i = 0; i < 1 + R() * 2.6; i++) { p.push([t, .5 + R() * .5, .06 + R() * .05]); t += .06 + R() * .13; } p.push([t, .8 + .2 * near, .22 + R() * .16]);
    // indoors the sky lights up on a side that has a window in view: one of the room itself, if it has any
    let d = dir; if (!d) { const H = this.house, a = R() * 6.283; d = new THREE.Vector3(Math.cos(a), .62, Math.sin(a)); if (this.player.space) { const c = this.camera.position, W = []; for (const id of H.vis) for (const q of H.S(id)?.wins || []) { const x = q.ax === 'x' ? (q.a + q.b) / 2 : q.at, z = q.ax === 'x' ? q.at : (q.a + q.b) / 2; if (H.sight(c.x, c.z, q, this.player.p.y)) W.push([Math.hypot(x - c.x, z - c.z) * (id === this.player.space ? .4 : 1), q, id === this.player.space]); } W.sort((a, b) => a[0] - b[0]); const own = W.filter(e => e[2]), L = own.length ? own : W, q = L[Math.floor(R() * R() * Math.min(5, L.length))]?.[1]; if (q) { const u = (R() - .5) * 1.1; q.ax === 'x' ? d.set(u, .42 + R() * .22, -q.side) : d.set(-q.side, .42 + R() * .22, u); } } }
    this.bolt = { t: 0, p, near, dir: d.normalize(), wait: lerp(...this.bal.storm.thunder, 1 - near), said: 0 };
  }
  // ---- one picture
  draw(dt) {
    const m = this.mode, inside = this.inside, H = this.house, P0 = this.player, foot = m === 'foot'; const o = { inside, torch: this.gear.lit && m !== 'fall' && m !== 'black' || m === 'drive', far: false, bounce: inside && H.f >= 0, quick: this.cut };
    if (inside) { const b = this.bolt; if (this.flash > 0 && b && this.sky > 0) { if (this.fresh1 || this.lamps.stale) { this.pipe.sun(b.dir, b.at || this.camera.position, b.r || (H.S(P0.space)?.hall ? 22 : 13)); o.far = true; o.wide = on => { if (on) { this.hid = [...H.sp.values()].filter(s => !s.g.visible && s.g.children.length && Math.abs(s.f - H.f) < 2); } for (const s of this.hid) s.g.visible = on; }; } G.uDC.value.setRGB(.74, .86, 1).multiplyScalar(this.flash * this.sky * this.bal.storm.indoors); } else G.uDC.value.setRGB(0, 0, 0); this.fresh1 = 0; this.lamps.stale = 0; }
    else if (this.cut || (this.fr3 = (this.fr3 || 0) + 1) % (this.pipe.q.far ?? 3) === 0 || this.fresh1) { const b = this.bolt, c = V.copy(this.camera.position); c.addScaledVector(this.camera.getWorldDirection(this._d ??= new THREE.Vector3()), 12); this.pipe.sun(this.flash > .02 && b ? b.dir : this.sunD, c, 26); o.far = true; this.fresh1 = 0; }
    G.uGiK.value = this.bal.look.bounce; G.uDOut.value = inside ? this.bal.storm.outdoors / this.bal.storm.indoors : 1; if (o.bounce) { this.pipe.bounce.floor(H.f); const st = H.S(this.player.space); if (st?.stair && !st.lift && this.pipe.bounce.sets.size < 6) for (const f of [H.f - 1, H.f + 1]) if (f >= 0 && f < 6) this.pipe.bounce.load(f); } this.pipe.dens.value = foot && !inside ? this.bal.look.air * (1 + this.wet) : 0; void foot; this.post.render(dt, o); this.cut = 0;
  }
  atmosphere(dt) {
    this.dashL.on = this.mode === 'drive' && this.dashL.on; this.titleL.on = this.titleR.on = false;
    const E = this.env, B = this.bal.look, m = this.mode, P = this.player, H = this.house; let night = E.night, cam = this.camera.position; const inside = this.inside = !!(H?.active && P.space) && m !== 'title' && m !== 'drive'; this.far = inside ? .45 : 1; const D = this.drive;
    if (m === 'title') night = .52; else if (m === 'drive') night = lerp(.24, .47, D.far); else if (!P.space) { const p = pathAt(P.p.x, P.p.z); const far = P.p.z < 60 || this.S.flags.storm ? 1 : p.d < 30 ? p.t : 0; if (m === 'foot') this.S.along = Math.max(this.S.along ?? 0, far); /* how far they have ever got: it does not get lighter, or the mist thicker, on the way back */ night = lerp(.47, 1, smooth(0, .75, m === 'foot' ? this.S.along : far)); } else night = 1;
    E.night = m === 'title' || this.fade > .97 || this.cut ? night : damp(E.night, night, .5, dt); const n = E.night; this.out.skyU.night.value = n; const f = this.scene.fog; E.ins = this.fade > .97 ? +inside : damp(E.ins ?? 0, inside ? 1 : 0, 3, dt); const q = E.ins; this.storm(dt, inside); const fl = this.flash; this.out.skyU.flash.value = fl; this.out.skyU.cover.value = smooth(0, .4, this.wet || 0); if (this.bolt) this.out.skyU.fdir.value.copy(this.bolt.dir);
    // mist gathers on the last part of the drive. On foot most of it stays behind on the road, and it thins out along the path
    const mist = m === 'drive' ? smooth(B.roadFogFrom, .97, D.far) : m === 'foot' && !inside ? B.footFog * (1 - smooth(.05, .5, this.S.along ?? 0)) : 0; E.mist = this.fade > .97 || this.cut ? mist : damp(E.mist ?? 0, mist, .6, dt);
    f.density = lerp(lerp(lerp(B.duskFog, B.nightFog, smooth(.25, 1, n)), B.roadFog, E.mist), B.indoorFog, q); U.uFar.value = this.mode === 'foot' ? clamp(1.55 / (f.density * 150), .48, 1) : 1; /* trees end where the haze has swallowed them */ const c = f.color; c.setRGB(lerp(.058, .0070, n) + fl * .05, lerp(.054, .0074, n) + fl * .058, lerp(.072, .0080, n) + fl * .075); c.multiplyScalar(1 + E.mist * .8); G.uFogC.value.copy(c); this.out.skyU.fogc.value.copy(c); G.uFogD.value = inside ? 0 : f.density;
    const hi = lerp(3.4, B.moonAmbient, smooth(0, 1, n)) + fl * 2.6; this.hemi.color.setRGB(lerp(.64, .44, n), lerp(.62, .47, n), lerp(.80, .52, n)); this.hemi.groundColor.setRGB(lerp(.24, .07, n), lerp(.18, .07, n), lerp(.16, .07, n)); this.hemi.intensity = hi; G.uHemS.value.copy(this.hemi.color).multiplyScalar(hi); G.uHemG.value.copy(this.hemi.groundColor).multiplyScalar(hi);
    this.sunD = (this.sunD ??= new THREE.Vector3()).set(-.86, .30, .42).normalize().lerp(this.out.skyU.moon.value, smooth(.3, .5, n)).normalize(); if (!inside) { const mid = 1 - Math.exp(-Math.pow((n - .4) * 9, 2)) * .85, k = lerp(1.7, B.moonlight, n) * mid * (1 - this.wet * .5), S = this.bal.storm; if (fl > .02) G.uDC.value.setRGB(.74, .86, 1).multiplyScalar(fl * S.outdoors); else G.uDC.value.setRGB(lerp(1, .78, smooth(.1, .5, n)) * k, lerp(.50, .84, smooth(.1, .5, n)) * k, lerp(.30, .92, smooth(.1, .5, n)) * k); }
    { const a = B.ambient, b = B.ambientDark, d = this.gear.dark ?? 0, e = H?.ease || 0, day = H?.meadow?.on && P.space === H.meadow.id ? e : 0; { const lit = H?.allOn && !day ? this.bal.debug.fill : 0; G.uAmb.value.setRGB(lerp(a[0], b[0], d) + day * .50 + lit, lerp(a[1], b[1], d) + day * .47 + lit * .94, lerp(a[2], b[2], d) + day * .40 + lit * .84); }; this.pipe.u.uOld.value = damp(this.pipe.u.uOld.value, H?.meadow?.on && m === 'foot' ? day : 0, 2.5, dt); if (this.pipe.u.uOld.value < .003) this.pipe.u.uOld.value = 0; this.pipe.u.uOldE.value = 1.3 * this.set.bright; }
    const W = this.bal.storm, S = this.S, wet = m === 'drive' ? (D.dead > 1 ? W.drizzle : 0) : m === 'title' ? W.drizzle : S.flags.storm ? 1 : W.drizzle; this.wet = damp(this.wet || 0, wet, m === 'drive' ? .35 : .5, dt); U.uWet.value = SURF.wet.value = this.wet; const R = this.rainM.uniforms; R.k.value = inside || H?.dry && m !== 'fall' ? 0 : this.wet; this.rain.visible = R.k.value > .02; R.c.value.copy(cam); const g0 = this.gear; R.sp.value.copy(g0.pos); R.sd.value.copy(g0.dir); R.si.value = g0.lit ? (m === 'drive' ? .5 : Math.min(3, G.uTC.value.g * .012)) : 0; R.sc.value = Math.cos(m === 'foot' ? Math.min(3.14, G.uTMax.value * .5) : .5); R.fl.value = fl;
    const cp = this.car.group.position; if (this.hazard.on || m === 'title') { const b = Math.sin(this.time * 5.2) > 0; this.hazard.on = true; this.hazard.power = b && (m !== 'drive' || D.stopped) ? 6 : 0; this.hazard.x = cp.x + 2.6; this.hazard.y = cp.y + .7; this.hazard.z = cp.z + .9; if (b !== this.hz && b && (m === 'foot' && Math.hypot(cp.x - cam.x, cp.z - cam.z) < 22 || m === 'drive' && D.stopped)) this.audio.play('tick', m === 'drive' ? null : cp, .8); this.hz = b; }
    if (this.audio.on && !this.paused && m !== 'fall' && !(H?.ownsSound)) { const A = this.audio, g = this.gust, o = 1 - q; const dr = m === 'drive', ft = m === 'foot' || m === 'title', st = S.flags.storm ? 1 : 0; A.bed('howl', (o * .8 + q * .30) * st * clamp(g + .3), 1.4); A.bed('rainCar', dr ? this.wet * .9 : 0, .8); A.bed('wind', (dr ? .10 : lerp(.16, .32, n) * (.5 + g + st * .5)) * o + q * (.05 + st * .10) * (.4 + g), .8); A.bed('leaves', ft ? .55 * (.3 + g) * o : 0, .8); A.bed('crickets', dr ? 0 : (1 - Math.min(1, this.wet * 1.7)) * .6 * o, 1); A.bed('rain', dr ? 0 : this.wet * this.wet * .62 * o + this.wet * .10 * o, 1); A.bed('rainIn', this.wet * .55 * q * (H?.rainNear ?? 1), 1); A.bed('room', q * .5, 1); A.reverb(lerp(.05, H?.verb ?? .28, q)); if (!dr && this.mode !== 'black') { A.bed('engine', 0, .4); A.bed('idle', 0, .4); A.bed('tyres', 0, .4); } if (this.mode === 'title') A.mute(['rain'], .3); }
  }
}
