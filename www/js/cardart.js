// Desenho das cartas (baralho francês usado no truco) em canvas: serve para a mão (imagem) e para a mesa 3D (textura).
const W = 250, H = 350;
const GLYPH = { paus: '♣', copas: '♥', espadas: '♠', ouros: '♦' };
const RED = '#c8102e', BLK = '#15121c';
const PIPS = {
  'A': [[.5, .5]], '2': [[.5, .2], [.5, .8]], '3': [[.5, .2], [.5, .5], [.5, .8]],
  '4': [[.3, .22], [.7, .22], [.3, .78], [.7, .78]], '5': [[.3, .22], [.7, .22], [.5, .5], [.3, .78], [.7, .78]],
  '6': [[.3, .22], [.7, .22], [.3, .5], [.7, .5], [.3, .78], [.7, .78]],
  '7': [[.3, .2], [.7, .2], [.5, .35], [.3, .5], [.7, .5], [.3, .8], [.7, .8]],
};
const cache = new Map();

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export function paintCard(card, opts = {}) {
  const key = card ? `${card.rank}${card.suit}${opts.manilha ? 'm' : ''}` : 'back';
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  if (!card) { paintBack(g); cache.set(key, c); return c; }
  const col = card.suit === 'copas' || card.suit === 'ouros' ? RED : BLK; const sym = GLYPH[card.suit];
  rr(g, 2, 2, W - 4, H - 4, 18); g.fillStyle = '#fbf8f1'; g.fill();
  g.lineWidth = opts.manilha ? 8 : 3; g.strokeStyle = opts.manilha ? '#e8a200' : '#cdbfa3'; g.stroke();
  const corner = () => {
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 54px Georgia, serif'; g.fillText(card.rank, 34, 40);
    g.font = '40px sans-serif'; g.fillText(sym, 34, 88);
  };
  corner(); g.save(); g.translate(W, H); g.rotate(Math.PI); corner(); g.restore();
  if (PIPS[card.rank]) {
    const big = card.rank === 'A';
    g.font = (big ? 190 : 66) + 'px sans-serif'; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [x, y] of PIPS[card.rank]) {
      const px = 50 + x * (W - 100), py = 40 + y * (H - 80);
      g.save(); g.translate(px, py); if (y > .55 && !big) g.rotate(Math.PI); g.fillText(sym, 0, 6); g.restore();
    }
    if (big && card.suit === 'espadas') { g.strokeStyle = '#a07a20'; g.lineWidth = 4; g.beginPath(); g.arc(W / 2, H / 2, 92, 0, 7); g.stroke(); }
  } else {
    // figuras: moldura colorida + letra grande
    const fill = { Q: ['#2b4cc4', '#f2c230'], J: ['#c8102e', '#2b8a3e'], K: ['#7b2cbf', '#f2c230'] }[card.rank];
    rr(g, 60, 52, W - 120, H - 104, 10); g.fillStyle = fill[0]; g.fill();
    g.lineWidth = 6; g.strokeStyle = fill[1]; g.stroke();
    g.fillStyle = '#fbf8f1'; g.font = 'bold 120px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(card.rank, W / 2, H / 2 - 18);
    g.font = '56px sans-serif'; g.fillStyle = fill[1]; g.fillText(sym, W / 2, H / 2 + 72);
    g.fillStyle = fill[1]; g.font = 'bold 26px sans-serif'; g.fillText({ Q: 'DAMA', J: 'VALETE', K: 'REI' }[card.rank], W / 2, 76);
  }
  if (opts.manilha) {
    g.fillStyle = '#e8a200'; rr(g, W / 2 - 56, H - 40, 112, 26, 13); g.fill();
    g.fillStyle = '#2a1400'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(card.suit === 'paus' ? 'ZAP' : 'MANILHA', W / 2, H - 27);
  }
  cache.set(key, c); return c;
}

function paintBack(g) {
  rr(g, 2, 2, W - 4, H - 4, 18); g.fillStyle = '#7a0a22'; g.fill();
  g.save(); rr(g, 14, 14, W - 28, H - 28, 12); g.clip();
  g.strokeStyle = '#a3203e'; g.lineWidth = 6;
  for (let k = -H; k < W + H; k += 22) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + H, H); g.stroke(); g.beginPath(); g.moveTo(k, H); g.lineTo(k + H, 0); g.stroke(); }
  g.restore();
  g.lineWidth = 6; g.strokeStyle = '#f0c25a'; rr(g, 14, 14, W - 28, H - 28, 12); g.stroke();
  g.fillStyle = '#4a0014'; g.beginPath(); g.moveTo(W / 2, H / 2 - 90); g.lineTo(W / 2 + 64, H / 2); g.lineTo(W / 2, H / 2 + 90); g.lineTo(W / 2 - 64, H / 2); g.closePath(); g.fill();
  g.strokeStyle = '#f0c25a'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#f0c25a'; g.font = 'bold 40px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TC', W / 2, H / 2 + 2);
}

const urls = new Map();
export function cardURL(card, opts) {
  const key = card ? `${card.rank}${card.suit}${opts && opts.manilha ? 'm' : ''}` : 'back';
  if (!urls.has(key)) urls.set(key, paintCard(card, opts).toDataURL());
  return urls.get(key);
}
export { GLYPH };
