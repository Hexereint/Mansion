// 21. The Meadow. The place itself, the walk to the tree and the fall are src/world/meadow.js. It is always there behind the last door and
// goes by rules of its own: it takes no turn with the others, and none of them waits for it. Here it only gets its place in the roster.
import { Anomaly } from './anomaly.js';
export class MeadowDream extends Anomaly {
  id = 'meadow'; n = 21; name = 'The Meadow'; where = 'Broken chamber, floor 6';
  get v() { return this.g.bal.meadow; }
  // inside the room, before the hole in the wall, with everything out there as if nobody had been
  trigger() { const H = this.H, M = H.meadow, r = this.room('Broken chamber', 5); if (!M.enabled) return false; H.furnish(H.S(M.id)); M.reset(); for (const k of ['meadow_seen', 'meadow_walk']) { delete this.g.S.flags['said:' + k]; delete this.g.said[k]; } this.go(r.x0 + 1.7, 10.55, 5, -Math.PI / 2); return true; }
}
