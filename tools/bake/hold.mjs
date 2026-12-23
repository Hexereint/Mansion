// Works out how the hands and torches shade themselves, for every character: npx vite build && node tools/bake/hold.mjs. Run again after changing a hand or a torch.
import fs from 'node:fs'; import { open } from '../../tests/lib.mjs';
const g = await open({ port: 4778 }); const o = await g.page.evaluate(() => { const H = __bake.HOLD; H.kept.clear(); H.fine = true; for (const id of ['rationalist', 'stranger', 'coward']) __game.gear.equip(id); return H.write(); });
fs.writeFileSync('public/t/hold.json', JSON.stringify(o)); console.log(Object.keys(o).length, 'pieces', fs.statSync('public/t/hold.json').size); await g.close(); process.exit(0);
