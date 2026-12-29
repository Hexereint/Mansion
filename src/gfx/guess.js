// The quality to begin with, for somebody who has never been asked: from what the browser says of the graphics card and the computer.
// When it says nothing useful the answer is High, as it always was; the picture still shrinks by itself if time runs short.
export function guess(card = '', cores = 8, memory = 8) {
  const s = card.replace(/\((r|tm|c)\)/gi, '').replace(/\s+/g, ' '), is = r => r.test(s), num = r => +(s.match(r)?.[1] ?? NaN);
  if (is(/swiftshader|llvmpipe|softpipe|software|basic render/i)) return 'low';
  if (is(/nvidia|geforce|quadro/i)) {
    if (is(/\bRTX\b/i)) return 'high'; if (is(/\b(GT|MX|NVS|ION) ?\d/i)) return 'low'; const n = num(/\bGTX? (\d{3,4})/i) || num(/geforce (\d{3,4})/i);
    if (!n) return is(/quadro/i) ? 'medium' : 'high'; if (n < 900) return n >= 770 && n <= 780 ? 'medium' : 'low'; return n < 980 || (n >= 1000 && n < 1060) ? 'medium' : n > 7000 ? 'low' : 'high';
  }
  if (is(/intel/i)) { if (is(/\barc\b/i)) return is(/\barc A[357]\d\d\b(?!M)|\barc B\d/i) ? 'high' : 'medium'; return is(/\bxe\b/i) ? 'medium' : 'low'; }
  if (is(/radeon|\bamd\b|\bati\b/i)) {
    if (is(/\bpro (4|5)\d\d\b/i)) return 'medium'; const n = num(/\bRX (\d{3,4})/i); if (n) return n >= 5000 || (n >= 470 && n < 500) || (n >= 570 && n < 600) ? 'high' : 'medium'; if (is(/\bRX vega\b(?! ?\d\d? graphics)|radeon VII/i)) return 'high';
    if (is(/\bHD \d|\bR[2-9]\b|vega ?\d+|\bHD\b/i)) return is(/\bR9\b/i) ? 'medium' : 'low'; return is(/graphics|\d{3}M/i) ? 'medium' : 'high';
  }
  if (is(/adreno.*x\d/i)) return 'medium'; if (is(/adreno|mali|powervr|videocore|tegra/i)) return 'low';
  if (cores <= 2 || memory <= 2) return 'low'; return 'high';
}
export function cardOf(gl) { try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL) || gl.getParameter(gl.RENDERER) || ''); } catch { return ''; } }
