# The anomalies

Each of the twenty lives in a file of its own in `src/anomalies`. What they share is in `kit.js` (figures, sounds, what the player can see), `spots.js` (where the house has put its furniture) and `index.js`, which the rest of the game talks to:

- `game.anomalies.list`: `{id, n, name, where}` for each, in the order of the roster
- `game.anomalies.trigger(id)`: takes the player to a good spot and starts that one from its beginning
- `game.anomalies.kill(id)`: the player dies and wakes at the last save. Does nothing while `game.debug.safe` is true

All distances and times are in `data/balance.json` under `anomalies`.

## The ones that came later

**18. The Maid** (`the_maid`, `maid.js`). Only in the Central kitchen. She strolls along the lanes between the tables, at the far end of what the player's own torch reaches: never nearer than seven tenths of it, never more than a dark shape. Whoever comes closer finds that she has gone behind a row, or that the dark has her. She starts and leaves only where nobody can see it. She does nothing to anybody. Rare on easy, where the lantern reaches almost through the whole kitchen. When somebody comes near, or the bright middle of the torch (`core`) rests on her for `rest` seconds within `near` of its reach, she walks on and fades away over `fade` seconds; once begun it is never taken back.

**Falling utensils** (`utensils`, in the same file). Now and then something of steel clatters to the kitchen floor, on every difficulty, with or without her: always behind a row or behind the player, at least three metres away. Sometimes a few pieces are left lying there, twelve at the most, and they are kept in the save.

## The ones that were changed

**1. Sleeping Beauty** (`sleeper.js`). She lies in the Lady's chamber on floor 6, her face turned from the door. By her bed, on the far side, there is always either one of the two supply keys of floor 5 or two batteries; for a torch that is wound it is always the key. Only what the player does can wake her: a thing dropped, thrown or knocked over, a door slammed at a run, running, winding the torch. Each adds to how light her sleep is; the first loud one makes her stir, a second before she has settled wakes her. Walking, creeping, light, gentle doors and drawers, thunder, voices, the Coward's trip, other anomalies and anything outside her closed door never do.

**2. The Red Girl** (`redgirl.js`). She turns to go where the torch would begin to show her features, 15 m off for the Rationalist, 11.5 for the Stranger, 8.5 for the Coward (`shy`, `shyLeast`, `shyMost`), keeps ahead of anybody running, and is taken away only when a corner hides all of her.

**3. The One Behind** (`behind.js`). In mirrors on floors 3 to 6 only (`from`). A smoky shadow in five thin skins; the room shows through her.

**5. The Black Oil** (`oil.js`). The Gallery has one way in; its other door is nailed shut with planks on both sides. With the door open the oil runs out over the sill in a thick slope as high as it stands inside. Black wet patches on the ceiling are where it drips. The hands only make the steps heavy for a moment (`slows`); standing still in their grip still kills.

**17. Rude Door** (`rudedoor.js`). One opened door in twelve (`oneIn`), and it is loud.

**15. The Silhouette** (`silhouette.js`). No figure at all: ordinary things that look like somebody from where the player comes in. A coat and hat past a corner, clothes heaped on a chair, things at different depths that line up from one spot, and gaps between lit things that have the outline of a head and shoulders. They are coloured things: a navy coat with lapels and buttons, a glazed vase, wine red curtains.

**16. Paranoia Peripheral** (`peripheral.js`). A black shadow one can see through, in the weak outer light of the player's own torch, always darker than the wall behind it. Gone as soon as the beam itself touches it.

**The pictures** (`tools/bake/family.py`, `HUNG` in `src/world/props.js`). Nobody in a picture has a face any more: hollowed out, blackened with a brush, scribbled over with a pencil, or torn off. What hangs across from a door is four times in five a portrait of one person. The Horrific Frame takes over these pictures too and gives them back.

## The way out and The Deja Vu (19)

- Both sides of the front courtyard are grown shut. `thicket()` in `src/world/ground.js` says where; `shut()` in `src/world/outdoors.js` plants bushes, brambles, fallen limbs and trees exactly there. The drive, the fountain and the front steps stay clear.
- The front door of the right glasshouse opens on a narrow path of its own (`WAY`), through a fallen piece of the garden wall and up to the road, 25 m behind the middle of the car (`BEHIND` in `src/world/ground.js`: change that number to move it, and the path follows). The barrier is whole there. It can be climbed in that one place, from the inside only.
- `src/anomalies/dejavu.js` writes down what the player does from leaving the car until the trees: five times a second, the last 30 seconds, kept in the save. On the road after the climb their own figure (`src/game/ghost.js`, the model of the mirrors) does the last 23 seconds of it again and walks off down the path. Without a record it stands at the car, looks at it, and goes round the back of it. The torch does not reach that far, so a soft light of its own (`light`) shows the figure.
- The feet are held for that long and never longer than `limit` in balance.json. The hold runs out by itself a quarter of a second after nothing renews it.
- Nothing it touches is real: it reaches for the doors and the boot of the real car, which stay shut, and holds a glow stick of its own.
- Afterwards the car starts at the first try, and the game ends. Before the escape it still takes six.

## Hand Outside (20)

- `src/anomalies/outside.js`. Now and then, at a window somebody comes to face, stones as big as walnuts crack against the outside of the glass (`loud`); right at the glass a wet hand slaps it, once, and the rain washes the print away in about 8 seconds. Nothing else is ever seen.
- Up to three times a game, never twice at one window, at least 7 minutes apart; likelier on floors 3 to 6. Never in the broken chamber, in the rooms of other anomalies, on the glasshouse sides, or while another anomaly is about.
- The print is a height map from `tools/bake/handprint.py`; the shader lets it run, thin and break up.
- `VIEW` in `src/world/house.js` names the rooms whose window is kept clear of furniture, so that every floor has some to walk up to.

## The Meadow (21)

- `src/world/meadow.js` is the place, `src/anomalies/meadow.js` its entry in the roster. It keeps rules of its own and takes no turn with the others.
- Past the broken wall any key walks straight to the tree, or, for whoever has turned round, straight back into the house (`way()`). Looking about is free.

## Elevator Presence (22)

- `src/anomalies/presence.js`. On the first ride from floor 6 down to 1 in every game the lamp of the car fails again and again (`burn`, `dark`: seconds between and of each failure). On floor 3 a shadow with red eyes stands a couple of steps from the gate (`away`) and watches the player go by; its head follows them. It has no surface: `src/anomalies/smoke.js` hangs a black fog round the bones of the figure, which streams up, is torn in strips and changes its shape many times a second, with an edge of static (`wild`: how far it strays, `grain`: how much static). Only the eyes keep still. It does nothing else, and nobody is there for whoever goes back.
- No other ride has it. A ride that a death breaks off does not count, and it plays on the next one.
- From the debug menu the player stands in the car on 6 with the way down awake; press 1.
- The Silhouette keeps 5.5 m away from the lift, so that the two are never taken for each other.

## The notes, the writing beside the lift and the floor plans

- `data/notes.json` holds their words, places and torn outlines; `tools/bake/notes.py` writes them by hand (both hands are drawn stroke by stroke, no font). Run it after changing the words. `src/world/notes.js` lays them out and shows them.
- They lie in the same places in every game; three are stuck in the grilles (`gate` in the file), on the side one is locked out on. Whoever takes one keeps it, through a death and a reload, and reads it again out of the inventory. Reading stops nothing. E, Escape, a click, two steps, or anything happening to the player puts the paper away.
- What is written on the wall beside the lift on floors 4 and 6 is under `scrawls` in the same file; the same script turns it into strokes (`data/scrawls.json`). `src/world/scrawl.js` draws them.
- An old floor plan is bolted to the wall at every way into a stairwell (`src/world/plans.js`), with a brass pin where one stands. It can be looked at from close by and not taken, and is in no save. `tools/bake/plans.py` draws them out of `data/layout.json`: run it after a change to the layout. The names of the rooms that always hold a key, of the supply rooms, the Electrical room and the Broken chamber are worn away.
- `src/world/kev.js` makes the jacket over the key in the Cloak room and the cross over the key in the Vestry.
- The other letters in the house have no words: they are only counted in the inventory.

## The same rooms every time

Rooms are furnished by sorting with chance. Newer browsers sort in another way once the code has run for a while, so a room could come out differently from one visit to the next. `src/core/sort.js` always asks in the same order. Use `sorted()` wherever a comparison is random.

## Where the figures come from

The bodies in `public/a` are made by `tools/bake/anomfig.py` from the base mesh and shape targets of MakeHuman (github.com/makehumancommunity/makehuman), which are released as CC0. `beauty.py` makes the sleeping woman from the same base, with her nightdress, bedding, lashes and hair, and `family.py` paints the people in the picture frames from it. Their clothes, hair, faces, poses and materials are made by that script. The sounds are listed in `ANOMALY_SOUNDS.md`.

## Tests

`node tests/outside.mjs [pics]` tests Hand Outside at every window.

`node tests/wayout.mjs [character] [pics]` walks the way out and plays The Deja Vu.

`npx vite build`, then `node tests/anom-<name>.mjs`. With `pics` at the end it also saves pictures in `tests/shots`.
