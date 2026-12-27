# Dream Mansion

A first-person horror game built entirely in three.js. You drive a mountain road at dusk, the car dies beside a broken barrier, and a forest path leads to a very large house. Nearly all models and textures are made in code; the three torches are models in `art/torches`. The car is "Executive Sedan" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, see `docs/CAR.md`. Much of the furniture, the floors and the panelling are CC0 models and surfaces from Poly Haven, listed in `docs/POLYHAVEN.md`. The sounds are cut from public-domain (CC0) recordings, credited in `docs/SOUNDS.md`.

## Run it

```
npm install
npm run dev        # play at the address it prints
npm run build      # normal build in dist/
npm run build -- --mode single     # the web version in dist-single/: index.html with its light (g/) and texture (t/) folders
```

Desktop browser with keyboard, mouse and WebGL 2.

## Controls

| Key | Action |
| --- | --- |
| W A S D, mouse | walk and look (the drive at the start plays by itself; Space skips it) |
| Shift | run |
| C | crouch, or stand up again: for low drawers and for looking under beds |
| E | use and pick up: doors, drawers, wardrobes, things that lie about, telephone, car |
| Scroll wheel, or 1 to 4 | choose the light for the right hand: torch, candle, glow stick, match |
| Left click | light it, or put it out |
| Right click | the torch's second function. Rationalist: beam or lantern. Stranger: hold to wind it. Coward: a smack, which steadies the flicker for a while |
| R | change batteries (Rationalist and Coward) |
| Q | the left hand. Rationalist: the phone, up to the face or away. The others: the last note they found. Every note that was taken is in the inventory |
| Click, drag (phone up) | tap and swipe. A swipe up, or right click, goes back to the home screen. In the camera the mouse looks around, and a click takes the photo |
| G | drop what is held |
| Tab | inventory. The mouse (or the arrow keys and Enter) takes a thing in hand or puts it away, G drops it |
| Esc | pause, settings |

## What is in this version

- The drive, the breakdown, the path, the grounds and hedge maze, and the whole house: floors 1, 1.5, 2, 3, 4 and 5, from the floor plans.
- Three characters who are also the three difficulties.
- The Broken chamber on floor 5, and 17 anomalies in the rooms, corridors and mirrors: `docs/ANOMALIES.md` lists them. Their figures are made by `tools/bake/anomfig.py`, their sounds by `tools/bake/anomsound.py`.
- The mansion is built and sent to the graphics card behind the title, the drive and the walk, a few thousandths of a second per frame. If a slow machine is not ready when the car stops, the stop lasts up to 7 seconds longer.
- A heartbeat when an anomaly is in sight (Stranger and Coward), a child's laugh from the nurseries, an electrical room, an overgrown front yard, and deep creaks of the house itself every 35 to 120 seconds. The Red Girl's first appearance, on floor 4 of the plan, comes with a flash of lightning.
- The field of view can be set from 60 to 120 degrees in the Settings (measured across a wide screen).
- Autosaves. Death puts you back at the latest one. Until the front door slams you can walk out, go back to the car and leave.

There are three goals: seek shelter, seek help, find a way out. A goal shows for a few seconds and is then only on the Esc screen, with the full list of keys. In play the screen is empty but for a small dot on what can be used, the subtitles, and a hint the first time a key is needed. Once somebody has reached the grand stairs, or gone any other way further in, the front door slams and is jammed for the rest of the game.

The way up, on floors numbered 1 to 6 as in the plan of the route (the code and the anomalies still use the old names 1, 1.5, 2, 3, 4 and 5): grand stairs from 1 to 2, stair C to 3, across floor 3, stair A to 4, the front corridor and the long corridor on the east side to the back, the lift to 5, the long corridor on the west side to the front, stair A to 6. The way down: the lift from 6 to 1, the kitchen's back door, the hedge maze, the glasshouse on the right and out at the front. Everything else that leads up or down is blocked: by furniture, broken steps or folding grilles.

Five keys open the way, always in the same rooms and in the open, each on a side table in sight of the door: black iron (Cloak room, 2) for stair C, red tin (Nursery, 3) for stair A to 4, old iron (Key room, 4) for the lift between 4 and 5, brass with a cross (Vestry, 5) for stair A to 6, silver with a lyre (Music parlour, 6) for the whole way out. Four small keys with a paper tag open the supply rooms, and lie in a different room each game. Every supply room holds a battery. Keys are never lost: death and old saves both leave the player with every key they need.

The mansion has no working lights. Batteries (rare), boxes of matches, candles, candle holders and letters lie about in a few rooms, in some drawers and wardrobes, and under some beds. A box of matches and a candle always lie on the small table beside the grand stairs. A holder with a candle beside it always stands in the Candle store, the Lamp room and the Candle closet. Four rooms are locked, and each key lies in another room; nothing behind them is needed to reach the top. The letters have nothing written in them yet.

What the hands hold:

- The right hand holds a light and nothing else, one at a time. The left hand does everything else: the phone, a match for the candle, the winding of the torch, keys and letters. There is no limit on what is carried. A torch that made room for a candle comes back when the candle is gone.
- Everything can be dropped. It falls, stays where it lands, is saved, and can be picked up again.
- Everybody starts with a box of 10 matches. A match burns for 20 seconds.
- Only a lit match lights a candle. Clicking with an unlit candle strikes one in the left hand, and a match that is already burning lights the candle that is chosen next. A candle has 5 minutes of wax. Without a holder the flame reaches the fingers after 4 minutes and the candle is dropped; with a holder it burns to the end.
- Putting a match or candle away puts it out and stops its time. It has to be lit again.
- Winding the torch, or changing its batteries, takes both hands, so whatever is held is put away first.
- On the easy difficulty two glow sticks lie in the boot of the car. They never run out, and give a weak green light.

Chairs, boots, bottles, books and other small things can be pushed and knocked over; heavy furniture stays put. Only what is moving, and near the player, is worked out (`src/world/loose.js`). After a death or a reload the house is back as it was, apart from what has been dropped.

The car can be tried again once it has cooled down. It fails five times and starts on the sixth.

The figure of whoever is being played shows in mirrors, and nowhere else. The arms are made in Blender (`tools/blender`): one arm for each character, in the same pose in view, on the steering wheel and in the mirrors.

Debug mode: up, up, down, down, left, right, left, right on the arrow keys, then A and B, brings up a menu to be faster and never tired, turn the house lights on, keep the torch from running down, never die, get any item, and start any of the anomalies. Until the page is refreshed it is also in Settings; a refresh turns all of it off.

## Changing things

- `data/balance.json`: torch reach and side spill, haze (`roadFog` for the end of the drive, `footFog` for how much of it is left on foot, `nightFog`), moonlight, colour strength, how far the eyes adjust (`look`), battery life, winding time, matches, candles, glow sticks, which rooms are locked and where their keys lie, what the drawers, wardrobes and beds hold, walking speeds, where the meadow ends, what is found where, sound timing.
- `data/switches.json`: light switches that work without power (none). `docs/SWITCHES.md` lists them all.
- `power` in `data/balance.json`: the electricity. The lever in the electrical room on the half floor turns it on; its key lies on a table in the Central kitchen, another one each game. How many rooms and corridor lamps then have light, how dim, and which rooms never do because an anomaly has its place there.
- `data/dialogue.json`: every line, with the number of its recording in `public/s/voice`. `python3 -I tools/bake/voice.py <folder>` turns new recordings into what the game loads.
- `data/layout.json`: rooms, doors and stairs, taken from the floor plans by `tools/extract-plan.mjs`.
- `tools/bake/`: works out the stored light and surfaces in `public/g` and `public/t`. The `.bin` files are written by `tools/bake/pack.py` and read by `src/core/pack.js`: lists of numbers, squeezed without losing anything. `python3 tools/bake/torches.py` turns the torch models into what the game loads, and `tools/bake/car.py` and `tools/bake/characters.py` do the same for the car and for the figures in the mirrors. `tools/blender` makes the arms and works out every pose; `src/gfx/rig.js` puts them in it. After changing a hand or torch, run `npm run build && node tools/bake/hold.mjs`, then build again. `tools/bake/sound.py` downloads, cuts and levels the recordings into `public/s/sounds.bin` and writes `docs/SOUNDS.md`; what to cut and how loud is listed in the script, and how loud each is played is at the top of `src/core/audio.js`.
- `src/world/blocks.js`: grilles, broken steps and heaps of furniture. How the pieces of each heap lie is in `data/piles.json`; `tools/bake/piles.mjs` works it out by letting them down one after another until each of them rests. `src/world/keys.js`: what each key looks like. `src/game/deal.js`: where the supply keys, candles and holders lie in a new game.
- `src/world/recipes.js`: one line per room saying what it is furnished with.

## Where the plans needed a decision

- The lift (`src/world/lift.js`) stands in one shaft through all six floors, where stair B used to be, in an iron cage that is in plain view of the corridor on each, with a folding gate. It always works, and needs nothing from the electrical room; but every ride trips the light breakers (`trip` in `src/world/power.js`): all lamps and the television go out until the six breakers beside the lever in the electrical room are reset. The lever stays down, and the same lamps come back. The lamp in the car burns while the lift is in use. It is dead until a key is turned in the plate on the cage: the Key room's key wakes it between floors 4 and 5, the lyre key on every floor. A call from any floor that is awake brings it, whoever wakes up in it finds its gate open, and a save from when there were stairs loads in front of it. How fast it goes, and how bright and how long its lamp burns, is under `lift` in `data/balance.json`. `tools/cage-layout.mjs` took away the rooms with a door that were before it on floors 3, 5 and 6. `tools/route-layout.mjs` makes the changes to the floor plans that the route needs.
- The stairs at the front open through arches about 2 m wide on the lines the walls already had, a little to the side of where the drawing has them. The furniture beside stair C on floor 3 stands further left for the same reason.
- Floor 3 has no small rooms at the front: the lounge takes their place, as on the drawing of the route. The TV stands at its front wall, in line with the middle hallway. `tools/lounge-layout.mjs` made the change in `data/layout.json`.
- The dashed kitchen door is a real double door.
- The greenhouses follow the floor plan's width, not the side view's.
- The outside walls have some extra windows with no room behind them, so no side is blank.

## Tests

```
npm test                               # plays the game start to finish as all three characters, by keyboard
node tests/limits.mjs                  # every material fits what any graphics card must allow
node tests/sound.mjs                   # every sound exists, decodes and loops cleanly
node tests/voice.mjs                   # every spoken line has its recording, and is heard with its subtitle
node tests/loading.mjs                 # the drive hides the loading: rooms ready in time, in small slices, nothing pops in
node tests/peek.mjs                    # the lit window is hidden from most of the path and shows in a few places
node tests/rooms.mjs                  # every room is furnished the same, whatever was furnished before it
node tests/notes.mjs                  # the seven notes: in place in every game, the exact words, and kept by whoever takes them
node tests/marks.mjs                  # the writing beside the lift, the jacket and the cross, and no marks on any door
node tests/plans.mjs                  # the floor plans beside the stairs: one at each way in, of its own floor, and never to be taken
node tests/lift.mjs                   # the lift: its two keys, calls, rides, its lamp, the power it takes, deaths and reloads at any moment, saves from when there were stairs
node tests/winding.mjs                # the Stranger's torch: how long winding lasts, and hands that keep still
node tests/anom-presence.mjs          # Elevator Presence
node tests/lantern.mjs               # the lantern: its shadows, drawn the quick way and the thorough way, are the same (LANTERN=1 node tests/playtest.mjs rationalist plays by it)
node tests/outside.mjs                # pebbles and the hand at the windows
node tests/screen.mjs                 # goals, hints, the dot, the front door that jams, the deep creaks
node tests/reach.mjs                  # nothing is taken through a wall, a shut door or a floor
node tests/wayout.mjs                 # the shut courtyard, the path to the road, the climb and The Deja Vu
node tests/carry.mjs                   # controls, inventory, dropping, physics, wardrobes, crouching, the ending by car
node tests/stairs.mjs                  # stairs A and C, every flight that can be used, up and down, and that the rest cannot be passed
node tests/route.mjs                   # which floors can be reached with which keys, where the supply keys land over many games
node tests/keys.mjs                    # taking and using every key, death, saves, old saves
node tests/figures.mjs                 # who stands in the mirrors
node tests/arms.mjs                    # the arms in view, and the wall of pictures on floor 4
node tests/rig.mjs                     # every pose of the arms: bones, reach, nothing torn (no browser)
node tests/paper.mjs                   # the wallpaper runs on without a break
node tests/round.mjs                   # field of view, the rocking horse, lone chairs, candle rooms, the nailed door
node tests/again.mjs                   # the lounge of floor 3, the heaps, the Maid's fade, the meadow walk, keys on tables, stones
node tests/debug.mjs                   # the debug mode, and that a refresh clears it
node tests/anom-*.mjs                  # one file for each anomaly, their sounds and what is said
node tests/switches.mjs                # a dead light switch in every room, and a doorbell that does not ring
node tests/rules.mjs                   # torches, matches, candles, keys, mirrors, wind, death
```

They all run in headless Chromium through Playwright and need `npm run build` first.
