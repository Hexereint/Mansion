# Poly Haven furniture and surfaces

A trial in one room, the Master bedchamber on the top floor. Everything below is from https://polyhaven.com and is CC0 (public domain: free to use, change and share, no credit needed; https://polyhaven.com/license). Credit is given anyway.

Downloaded 24 December 2026.

| Asset | Made by | Used as |
| --- | --- | --- |
| [Gothic Bed 01](https://polyhaven.com/a/GothicBed_01) | Kirill Sannikov | bed |
| [Gothic Cabinet 01](https://polyhaven.com/a/GothicCabinet_01) | Kirill Sannikov | cabinet |
| [Gothic Commode 01](https://polyhaven.com/a/GothicCommode_01) | Kirill Sannikov | commode |
| [Classic Nightstand 01](https://polyhaven.com/a/ClassicNightstand_01) | Kirill Sannikov | nightstand |
| [Classic Console 01](https://polyhaven.com/a/ClassicConsole_01) | Kirill Sannikov | console |
| [Ornate Mirror 01](https://polyhaven.com/a/ornate_mirror_01) | James Ray Cock | mirror |
| [Green Chair 01](https://polyhaven.com/a/GreenChair_01) | Kirill Sannikov | chair |
| [Arm Chair 01](https://polyhaven.com/a/ArmChair_01) | Kirill Sannikov | armchair |
| [Sofa 01](https://polyhaven.com/a/Sofa_01) | Kirill Sannikov | sofa |
| [Vintage Grandfather Clock 01](https://polyhaven.com/a/vintage_grandfather_clock_01) | Yann Kervran, James Ray Cock | clock |
| [Mantel Clock 01](https://polyhaven.com/a/mantel_clock_01) | Yann Kervran, Rico Cilliers | mantel |
| [Vintage Suitcase](https://polyhaven.com/a/vintage_suitcase) | Maximilian Schuster | suitcase |
| [Vintage Oil Lamp](https://polyhaven.com/a/vintage_oil_lamp) | Monsta3D | lamp |
| [Antique Ceramic Vase 01](https://polyhaven.com/a/antique_ceramic_vase_01) | James Ray Cock | vase |
| [Fancy Picture Frame 01](https://polyhaven.com/a/fancy_picture_frame_01) | Rob Tuytel, Rico Cilliers | frame1 |
| [Fancy Picture Frame 02](https://polyhaven.com/a/fancy_picture_frame_02) | Rob Tuytel, Rico Cilliers | frame2 |
| [Book Encyclopedia Set 01](https://polyhaven.com/a/book_encyclopedia_set_01) | John Malcolm | books |
| [Television 01](https://polyhaven.com/a/Television_01) | Gabriel Radić | tv |
| [Side Table Tall 01](https://polyhaven.com/a/side_table_tall_01) | James Ray Cock | sidetable |
| [Floral Jacquard](https://polyhaven.com/a/floral_jacquard) | colormass, Rico Cilliers | wall covering: the pattern, enlarged and dyed |
| [Decrepit Wallpaper](https://polyhaven.com/a/decrepit_wallpaper) | Rob Tuytel | wall covering: its stains and wear |
| [Old Wooden Floor 02](https://polyhaven.com/a/old_wooden_floor_02) | Charlotte Baglioni, Jenelle van Heerden | floor |
| [Dark Wood](https://polyhaven.com/a/dark_wood) | Dario Barresi, Dimitrios Savva, Rico Cilliers | panelling, skirting and door frames |
| [Plaster Grey 04](https://polyhaven.com/a/plaster_grey_04) | Rob Tuytel | ceiling |

Changed for the game by `tools/bake/polyhaven.mjs` and `src/gfx/polyhaven.js`: the heavier pieces have fewer triangles, colours are darker and duller, the cloth is stained, the cabinet's doors start shut, the oil lamp has no flame, and the pictures are smaller files. `src/world/antiques.js` says what opens, what is solid, what can be pushed and where each piece stands.

Still the game's own in this room, because Poly Haven has no match: the rug, laundry baskets, shoes, hatboxes, linen, medicine bottle, the door, and a working mirror behind the Poly Haven frame.

To make the files again: install `sharp` and `meshoptimizer` in a folder outside the game, then `node tools/bake/polyhaven.mjs cacheDir modulesDir`.
