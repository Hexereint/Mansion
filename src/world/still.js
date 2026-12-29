// A room's group. While nobody sees the room, working out where every single thing in it stands can wait: it gets its turn every 16th picture.
import * as THREE from 'three';
export const WALK = { n: 0, on: false }; let id = 0;
export class Still extends THREE.Group {
  turn = id++ % 16;
  updateMatrixWorld(force) { if (WALK.on && !this.visible && WALK.n % 16 !== this.turn) return; super.updateMatrixWorld(force); }
}
