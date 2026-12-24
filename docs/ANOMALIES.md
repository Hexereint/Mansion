# The anomalies

Each of the twenty lives in a file of its own in `src/anomalies`. What they share is in `kit.js` (figures, sounds, what the player can see), `spots.js` (where the house has put its furniture) and `index.js`, which the rest of the game talks to:

- `game.anomalies.list`: `{id, n, name, where}` for each, in the order of the roster
- `game.anomalies.trigger(id)`: takes the player to a good spot and starts that one from its beginning
- `game.anomalies.kill(id)`: the player dies and wakes at the last save. Does nothing while `game.debug.safe` is true

All distances and times are in `data/balance.json` under `anomalies`.

## The ones that came later

**18. The Maid** (`the_maid`, `maid.js`). Only in the Central kitchen. She strolls along the lanes between the tables, at the far end of what the player's own torch reaches: never nearer than seven tenths of it, never more than a dark shape. Whoever comes closer finds that she has gone behind a row, or that the dark has her. She starts and leaves only where nobody can see it. She does nothing to anybody. Rare on easy, where the lantern reaches almost through the whole kitchen.

**Falling utensils** (`utensils`, in the same file). Now and then something of steel clatters to the kitchen floor, on every difficulty, with or without her: always behind a row or behind the player, at least three metres away. Sometimes a few pieces are left lying there, twelve at the most, and they are kept in the save.

## Where the figures come from

The bodies in `public/a` are made by `tools/bake/anomfig.py` from the base mesh and shape targets of MakeHuman (github.com/makehumancommunity/makehuman), which are released as CC0. Their clothes, hair, faces, poses and materials are made by that script. The sounds are listed in `ANOMALY_SOUNDS.md`.

## Tests

`npx vite build`, then `node tests/anom-<name>.mjs`. With `pics` at the end it also saves pictures in `tests/shots`.
