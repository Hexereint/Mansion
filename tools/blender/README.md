# The arms, from Blender

One arm per character, used three times: seen from the eyes, on the steering wheel, and on the figure in the mirrors.

Rebuild (Python with bpy, numpy, scipy, scikit-image, pillow; D is any empty folder):

    python -c "import sys; sys.path.insert(0,'tools/blender'); import handshape as H, numpy as np; v,f=H.surface(.0006); np.savez('D/hand_hi.npz', v=v, f=f)"
    for each id:  python tools/blender/sleeve.py ID D/sl_ID.npz ; python tools/blender/arm.py ID D/sl_ID.npz D ; python tools/blender/poses.py ID D
    python tools/blender/pack.py D public/t
    node tests/arms.mjs

Joining it to the game (`src/gfx/arms.js`; not done yet, nothing in the game loads it so far):

- `solve(arm, 'torch')` then `skin(arm, bones, 1 or -1)` gives the posed mesh in the frame of the eyes. `item` and `at` of a pose say how the thing held stands (turn by rows, place).
- The arms are relaxed: the upper arm hangs, the elbow is bent and only the forearm reaches out. That is lower than the eyes see, so for the view from the eyes add the pose's `view` to every point (arm and item alike). Every pose has its own: the Rationalist carries the lantern at the belt and is moved further. Leave it out for the figure in the mirrors. The torch still points straight ahead.
- `game/gear.js`: replace grip, carry, pinch and sleeve with this. `game/body.js`: leave out the old arm, cuff and hand pieces and draw the same posed arm on the figure, with the same pose name.
- `world/car.js`: pose `wheel`, for the wheel standing straight; its `shoulder` is the seated one.
- Left hand: solve as a right arm, mirror in x. Stranger's winding: right `wind`, left `crank`. Other small things: `match` or `candle`. Empty: `rest`.
- Still to do in the game: the Rationalist washes out in the mirror, and `hold.bin` has to be baked again.
