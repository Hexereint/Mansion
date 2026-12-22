import * as THREE from 'three';
import { Game } from './game/game.js';
import './style.css';
const game = new Game(document.getElementById('app'));
window.__game = game; window.__three = THREE; // handles for the headless tests and for tinkering in the console
game.boot().catch(e => { console.error(e); document.querySelector('.load b').textContent = 'Could not start: ' + e.message; window.__err = e.stack; });
