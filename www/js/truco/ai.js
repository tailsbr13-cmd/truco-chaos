// IA adversária com três níveis: 'facil', 'normal', 'dificil'.
import { basePower, isManilha, nextValue } from './rules.js';
import { EFFECTS } from './effects.js';

const PROFILE = {
  facil: { bluff: 0.05, effect: 0.15, smart: 0.3, accept: 0.55, raise: 0.85 },
  normal: { bluff: 0.12, effect: 0.5, smart: 0.75, accept: 0.45, raise: 0.75 },
  dificil: { bluff: 0.2, effect: 0.8, smart: 1.0, accept: 0.4, raise: 0.68 },
};

function strength(g, cards) {
  // 0..1 aproximado
  if (!cards.length) return 0;
  const v = cards.map(c => basePower(c, g.manilha) / 13).sort((a, b) => b - a);
  return v[0] * 0.55 + (v[1] || 0) * 0.3 + (v[2] || 0) * 0.15;
}
function situation(g, p) {
  const won = g.results.filter(r => r === p).length, lost = g.results.filter(r => r === 1 - p).length;
  return { won, lost, s: strength(g, g.hands[p]) + won * 0.25 - lost * 0.25 };
}

export function decide(g, p, level = 'normal') {
  const P = PROFILE[level] || PROFILE.normal; const R = g.rnd;
  const legal = g.legal(p);
  if (!legal.length) return null;
  const has = t => legal.find(a => a.type === t);
  // mão de onze
  if (has('onzePlay')) return strength(g, g.hands[p]) > 0.42 || R() < 0.2 ? { type: 'onzePlay' } : { type: 'onzeRun' };
  // resposta a truco
  if (has('accept')) {
    const { s } = situation(g, p); const v = g.pending.value;
    const need = P.accept + (v >= 9 ? 0.12 : v >= 6 ? 0.06 : 0) - (g.scores[1 - p] >= 9 ? 0.05 : 0);
    if (has('raise') && s > P.raise && R() < 0.7) return { type: 'raise' };
    if (s >= need || R() < P.bluff) return { type: 'accept' };
    return { type: 'run' };
  }
  // pedir truco antes de jogar
  if (has('truco')) {
    const { s, won } = situation(g, p);
    const want = s > P.raise - 0.05 + (g.value >= 3 ? 0.08 : 0) || (won && s > 0.5);
    if ((want && R() < 0.75) || R() < P.bluff * 0.35) return { type: 'truco' };
  }
  return choosePlay(g, p, P, level);
}

function choosePlay(g, p, P, level) {
  const R = g.rnd; const hand = g.hands[p]; const o = 1 - p;
  const pw = hand.map(c => basePower(c, g.manilha));
  const order = pw.map((v, i) => i).sort((a, b) => pw[a] - pw[b]);
  const lowest = order[0], highest = order[order.length - 1];
  const opp = g.vazaPlays.length ? g.vazaPlays[0] : null;
  let idx;
  if (opp) {
    const op = basePower(opp.card, g.manilha);
    const beat = order.find(i => pw[i] > op);
    const tie = order.find(i => pw[i] === op);
    const firstWon = g.results[0] === p;
    if (beat !== undefined && R() < P.smart + 0.2) idx = beat;
    else if (tie !== undefined && (g.results.length === 0 || firstWon)) idx = tie;
    else idx = lowest;
  } else {
    if (g.results.length === 0) idx = order[Math.min(1, order.length - 1)];
    else if (g.results[g.results.length - 1] === p) idx = lowest;
    else idx = highest;
    if (R() > P.smart) idx = order[Math.floor(R() * order.length)];
  }
  // efeito?
  let effect = false;
  if (g.effectUsable(p, idx) && R() < P.effect) effect = wantEffect(g, p, idx, opp, level);
  // às vezes escolhe outra carta só pelo efeito (difícil)
  if (!effect && level === 'dificil' && opp) {
    for (const i of order) {
      if (!g.effectUsable(p, i)) continue;
      const id = EFFECTS[hand[i].rank].id; const op = basePower(opp.card, g.manilha);
      if (id === 'inv' && !isManilha(opp.card, g.manilha) && !isManilha(hand[i], g.manilha) && pw[i] < op) { idx = i; effect = true; break; }
      if (id === 'shield' && opp.effect) { idx = i; effect = true; break; }
    }
  }
  return { type: 'play', index: idx, effect };
}

function wantEffect(g, p, i, opp, level) {
  const c = g.hands[p][i]; const id = EFFECTS[c.rank].id; const R = g.rnd;
  const mine = basePower(c, g.manilha); const man = isManilha(c, g.manilha);
  const op = opp ? basePower(opp.card, g.manilha) : null;
  switch (id) {
    case 'inv': return opp ? (!man && !isManilha(opp.card, g.manilha) && mine < op) : (!man && mine <= 3);
    case 'shield': return opp ? !!opp.effect : R() < 0.3;
    case 'chaos': return opp ? (!man && mine <= op && mine + 2 > op) : R() < 0.5;
    case 'peek': return true;
    case 'swap': return g.hands[p].length > 1 && strength(g, g.hands[p]) < 0.45;
    case 'decree': return R() < 0.6;
    case 'surprise': return true;
    case 'amp': return c.suit !== 'copas' || R() < 0.5;
    case 'allin': return opp ? (mine > op && (man || mine >= 8)) : (man && mine >= 12);
    case 'copy': return R() < 0.5;
  }
  return false;
}
