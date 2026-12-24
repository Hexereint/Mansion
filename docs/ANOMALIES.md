# The anomalies

Each of the seventeen lives in a file of its own in `src/anomalies`. What they share is in `kit.js` (figures, sounds, what the player can see), `spots.js` (where the house has put its furniture) and `index.js`, which the rest of the game talks to:

- `game.anomalies.list`: `{id, n, name, where}` for each, in the order of the roster
- `game.anomalies.trigger(id)`: takes the player to a good spot and starts that one from its beginning
- `game.anomalies.kill(id)`: the player dies and wakes at the last save. Does nothing while `game.debug.noDeath` is true

All distances and times are in `data/balance.json` under `anomalies`.

## Where the figures come from

The bodies in `public/a` are made by `tools/bake/anomfig.py` from the base mesh and shape targets of MakeHuman (github.com/makehumancommunity/makehuman), which are released as CC0. Their clothes, hair, faces, poses and materials are made by that script. The sounds are listed in `ANOMALY_SOUNDS.md`.

## Tests

`npx vite build`, then `node tests/anom-<name>.mjs`. With `pics` at the end it also saves pictures in `tests/shots`.
