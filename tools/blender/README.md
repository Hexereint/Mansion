# The arms, from Blender

One arm per character, used three times: seen from the eyes, on the steering wheel, and on the figure in the mirrors.

Rebuild (Python with bpy, numpy, scipy, scikit-image, pillow; D is any empty folder):

    python -c "import sys; sys.path.insert(0,'tools/blender'); import handshape as H, numpy as np; v,f=H.surface(.0006); np.savez('D/hand_hi.npz', v=v, f=f)"
    for each id:  python tools/blender/sleeve.py ID D/sl_ID.npz ; python tools/blender/arm.py ID D/sl_ID.npz D ; python tools/blender/poses.py ID D
    python tools/blender/pack.py D public/t
    node tests/rig.mjs

Then `npm run build && node tools/bake/hold.mjs && npm run build`, for how the hands shade themselves.

In the game:

- `src/gfx/rig.js` reads the arms and works a pose out: `solve` for the bones, `skin` for the mesh, `between` for the way from one pose to another. Everything is worked out as a right arm in the frame of the eyes (x right, y up, -z ahead); a left one is mirrored in x.
- The arms are relaxed: the upper arm hangs, the elbow is bent and only the forearm reaches out. That is lower than the eyes see, so first person adds the pose's `view` to every point, arm and thing alike. The figure in the mirrors stands without it.
- `src/game/limb.js`: an arm on its bones, and `lies`: where each thing is in the hand. `src/game/gear.js` builds first person from it, `src/game/body.js` the figure in the mirrors, `src/game/ghost.js` the double on the road, `src/world/car.js` the driver.
- Poses: `torch`, `candle`, `match`, `glow`, `show` (letter, key, batteries, candle holder), `phone`, `wheel`, `rest`, and for the Stranger `wind` and `crank`.
