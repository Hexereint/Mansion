# The anomalies

Each of the twenty lives in a file of its own in `src/anomalies`. What they share is in `kit.js` (figures, sounds, what the player can see), `spots.js` (where the house has put its furniture) and `index.js`, which the rest of the game talks to:

- `game.anomalies.list`: `{id, n, name, where}` for each, in the order of the roster
- `game.anomalies.trigger(id)`: takes the player to a good spot and starts that one from its beginning
- `game.anomalies.kill(id)`: the player dies and wakes at the last save. Does nothing while `game.debug.safe` is true

All distances and times are in `data/balance.json` under `anomalies`.

## The ones that came later

**18. The Maid** (`the_maid`, `maid.js`). Only in the Central kitchen. She strolls along the lanes between the tables, at the far end of what the player's own torch reaches: never nearer than seven tenths of it, never more than a dark shape. Whoever comes closer finds that she has gone behind a row, or that the dark has her. She starts and leaves only where nobody can see it. She does nothing to anybody. Rare on easy, where the lantern reaches almost through the whole kitchen.

**Falling utensils** (`utensils`, in the same file). Now and then something of steel clatters to the kitchen floor, on every difficulty, with or without her: always behind a row or behind the player, at least three metres away. Sometimes a few pieces are left lying there, twelve at the most, and they are kept in the save.

## The ones that were changed

**1. Sleeping Beauty** (`sleeper.js`). She lies in the Lady's chamber on floor 6, her face turned from the door. By her bed, on the far side, there is always either one of the two supply keys of floor 5 or two batteries; for a torch that is wound it is always the key. Only what the player does can wake her: a thing dropped, thrown or knocked over, a door slammed at a run, running, winding the torch. Each adds to how light her sleep is; the first loud one makes her stir, a second before she has settled wakes her. Walking, creeping, light, gentle doors and drawers, thunder, voices, the Coward's trip, other anomalies and anything outside her closed door never do.

**15. The Silhouette** (`silhouette.js`). No figure at all: ordinary things that look like somebody from where the player comes in. A coat and hat past a corner, clothes heaped on a chair, things at different depths that line up from one spot, and gaps between lit things that have the outline of a head and shoulders.

**16. Paranoia Peripheral** (`peripheral.js`). A black shadow one can see through, in the weak outer light of the player's own torch, always darker than the wall behind it. Gone as soon as the beam itself touches it.

**The pictures** (`tools/bake/family.py`, `HUNG` in `src/world/props.js`). Nobody in a picture has a face any more: hollowed out, blackened with a brush, scribbled over with a pencil, or torn off. What hangs across from a door is four times in five a portrait of one person. The Horrific Frame takes over these pictures too and gives them back.

## The way out and The Deja Vu (19)

- Both sides of the front courtyard are grown shut. `thicket()` in `src/world/ground.js` says where; `shut()` in `src/world/outdoors.js` plants bushes, brambles, fallen limbs and trees exactly there. The drive, the fountain and the front steps stay clear.
- The front door of the right glasshouse opens on a narrow path of its own (`WAY`), through a fallen piece of the garden wall and up to the road, 9.9 m behind the middle of the car and 7.5 m behind its bumper. The barrier is whole there. It can be climbed in that one place, from the inside only.
- `src/anomalies/dejavu.js` writes down what the player does from leaving the car until the trees: five times a second, the last 30 seconds, kept in the save. On the road after the climb their own figure (`src/game/ghost.js`, the model of the mirrors) does the last 23 seconds of it again and walks off down the path. Without a record it stands at the car, looks at it, and goes.
- The feet are held for that long and never longer than `limit` in balance.json. The hold runs out by itself a quarter of a second after nothing renews it.
- Nothing it touches is real: it reaches for the doors and the boot of the real car, which stay shut, and holds a glow stick of its own.
- Afterwards the car starts at the first try, and the game ends. Before the escape it still takes six.

## Where the figures come from

The bodies in `public/a` are made by `tools/bake/anomfig.py` from the base mesh and shape targets of MakeHuman (github.com/makehumancommunity/makehuman), which are released as CC0. `beauty.py` makes the sleeping woman from the same base, with her nightdress, bedding, lashes and hair, and `family.py` paints the people in the picture frames from it. Their clothes, hair, faces, poses and materials are made by that script. The sounds are listed in `ANOMALY_SOUNDS.md`.

## Tests

`node tests/wayout.mjs [character] [pics]` walks the way out and plays The Deja Vu.

`npx vite build`, then `node tests/anom-<name>.mjs`. With `pics` at the end it also saves pictures in `tests/shots`.
