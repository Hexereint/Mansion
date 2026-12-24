import { seen } from './world/props.js'; import { SPOTS } from './anomalies/spots.js';
import { HOLD } from './gfx/hold.js';
import * as THREE from 'three';
import { Game } from './game/game.js';
import './style.css';
const game = new Game(document.getElementById('app'));
game.pictures = { seen, spots: SPOTS }; window.__game = game; window.__three = THREE; // handles for the headless tests and for tinkering in the console
game.boot().catch(e => { console.error(e); document.querySelector('.load b').textContent = 'Could not start: ' + e.message; window.__err = e.stack; });
import { DEF, TINY } from './gfx/surface.js';
import { spaceAt } from './world/plan.js';
import { ITEM } from './world/props.js';
window.__bake = { DEF, TINY, spaceAt, HOLD, ITEM }; // for tools/bake
