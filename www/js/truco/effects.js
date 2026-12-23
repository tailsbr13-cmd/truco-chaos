// Efeitos Chaos: cada carta tem a força tradicional + um efeito ativável (custa 1 carga; 2 cargas por mão).
// Regras de equilíbrio: modificadores só mexem em cartas comuns (nunca em manilhas) e nunca levam uma carta
// comum acima do Três nem abaixo do Quatro. Assim uma carta fraca pode virar o jogo, mas nunca vence sozinha uma manilha.
import { RANKS, basePower, isManilha, manilhaOf, nextValue, cardName } from './rules.js';

export const SUIT_POWER = {
  paus: { id: 'caos', name: 'CAOS', desc: 'Interfere na jogada adversária: 50% de chance de enfraquecer a carta dela em 1 nível.' },
  copas: { id: 'protecao', name: 'PROTEÇÃO', desc: 'Sua carta não pode ser enfraquecida por efeitos nesta vaza.' },
  espadas: { id: 'precisao', name: 'PRECISÃO', desc: 'Revela uma carta da mão adversária.' },
  ouros: { id: 'aposta', name: 'APOSTA', desc: 'Se vencer esta vaza, a mão vale +1 ponto para você caso a vença.' },
};

export const EFFECTS = {
  '4': { id: 'inv', name: 'Inversão', desc: 'Nesta vaza, entre cartas comuns, a mais fraca vence. Manilhas não são afetadas.' },
  '5': { id: 'swap', name: 'Troca', desc: 'Troca uma carta aleatória da sua mão por uma do baralho, às cegas.' },
  '6': { id: 'shield', name: 'Escudo', desc: 'Anula o efeito do adversário nesta vaza e deixa sua carta imune.' },
  '7': { id: 'chaos', name: 'Campo Caótico', desc: 'Alteração aleatória: nova vira (novas manilhas), +2 na sua carta, -2 na do adversário... ou pane: -1 na sua.' },
  'Q': { id: 'peek', name: 'Visão', desc: 'Revela uma carta da mão adversária.' },
  'J': { id: 'copy', name: 'Cópia', desc: 'Copia o último efeito usado nesta mão.' },
  'K': { id: 'decree', name: 'Decreto', desc: 'Na próxima vaza o adversário não pode ativar efeitos.' },
  'A': { id: 'surprise', name: 'Surpresa', desc: 'Efeito surpresa: +1 na sua carta, Visão ou Escudo.' },
  '2': { id: 'amp', name: 'Amplificar', desc: 'Dobra a habilidade do naipe desta carta.' },
  '3': { id: 'allin', name: 'Tudo ou Nada', desc: 'Vencendo esta vaza, a mão sobe um nível (3, 6, 9, 12). Perdendo, o adversário ganha 1 ponto na hora.' },
};

export function effectAvailable(g, p, card) {
  const id = EFFECTS[card.rank].id; const o = 1 - p;
  const remainingAfter = g.hands[p].length - 1;
  if (id === 'swap') return remainingAfter > 0 && g.deck.length > 0;
  if (id === 'peek') return g.hands[o].some(c => !g.revealed[p].has(c.id));
  if (id === 'decree') return g.results.length < 2;
  if (id === 'copy') return !!g.lastEffect && g.lastEffect.id !== 'copy' && effectAvailable(g, p, { rank: rankOf(g.lastEffect.id), suit: card.suit });
  if (id === 'allin') return g.value < 12 && !g.maoDeOnze && g.trucoAllowed;
  if (id === 'chaos') return true;
  return true;
}
function rankOf(id) { return Object.keys(EFFECTS).find(r => EFFECTS[r].id === id); }
function realId(eff) { return eff.id === 'copy' ? eff.copied : eff.id; }

function reveal(g, p, n, ev, src) {
  const o = 1 - p; const pool = g.hands[o].filter(c => !g.revealed[p].has(c.id));
  for (let k = 0; k < n && pool.length; k++) {
    const c = pool.splice(Math.floor(g.rnd() * pool.length), 1)[0]; g.revealed[p].add(c.id);
    ev.push({ type: 'reveal', p, card: c, src });
  }
}

/** efeitos que acontecem no momento em que a carta é jogada */
export function resolveImmediate(g, play, ev) {
  const e = play.effect; const p = play.p; const id = realId(e);
  if (!id) { ev.push({ type: 'effect', p, id: 'copy', fizzle: true, text: 'Cópia falhou: nenhum efeito para copiar.' }); return; }
  const amp = id === 'amp' ? 2 : 1;
  if (id === 'swap') {
    const h = g.hands[p];
    if (h.length && g.deck.length) {
      const k = Math.floor(g.rnd() * h.length); const out = h[k]; const inn = g.deck.shift();
      g.deck.push(out); h[k] = inn; g.revealed[1 - p].delete(out.id);
      ev.push({ type: 'effect', p, id, out, in: inn, text: `Troca: ${cardName(out)} saiu, ${cardName(inn)} entrou.` });
    }
  } else if (id === 'peek') {
    reveal(g, p, 1, ev, 'peek'); ev.push({ type: 'effect', p, id, text: 'Visão: uma carta adversária foi revelada.' });
  } else if (id === 'decree') {
    g.nextSilence[1 - p] = true; ev.push({ type: 'effect', p, id, text: 'Decreto: o adversário fica sem efeitos na próxima vaza.' });
  } else if (id === 'surprise') {
    const r = g.rnd(); e.surprise = r < 0.4 ? 'boost' : r < 0.7 ? 'peek' : 'shield';
    if (e.surprise === 'peek') reveal(g, p, 1, ev, 'surprise');
    ev.push({ type: 'effect', p, id, sub: e.surprise, text: { boost: 'Surpresa: +1 na sua carta!', peek: 'Surpresa: Visão!', shield: 'Surpresa: Escudo!' }[e.surprise] });
  } else if (id === 'chaos') {
    const r = g.rnd(); e.chaos = r < 0.3 ? 'revira' : r < 0.55 ? 'plus' : r < 0.8 ? 'minus' : 'pane';
    if (e.chaos === 'revira' && g.deck.length) {
      const old = g.vira; g.deck.push(old); g.vira = g.deck.shift(); g.manilha = manilhaOf(g.vira);
      ev.push({ type: 'effect', p, id, sub: 'revira', vira: g.vira, manilha: g.manilha, text: `Campo Caótico: nova vira! Manilha agora é ${g.manilha}.` });
    } else {
      if (e.chaos === 'revira') e.chaos = 'plus';
      ev.push({ type: 'effect', p, id, sub: e.chaos, text: { plus: 'Campo Caótico: +2 na sua carta!', minus: 'Campo Caótico: -2 na carta adversária!', pane: 'Campo Caótico: PANE! -1 na sua própria carta.' }[e.chaos] });
    }
  } else if (id === 'inv') ev.push({ type: 'effect', p, id, text: 'Inversão: nesta vaza a carta comum mais fraca vence!' });
  else if (id === 'shield') ev.push({ type: 'effect', p, id, text: 'Escudo: efeitos adversários anulados nesta vaza.' });
  else if (id === 'allin') ev.push({ type: 'effect', p, id, text: 'Tudo ou Nada!' });
  else if (id === 'amp') ev.push({ type: 'effect', p, id, text: 'Amplificar: habilidade do naipe em dobro!' });
  // habilidade do naipe (imediata quando é revelação)
  const times = id === 'amp' ? 2 : 1;
  if (play.card.suit === 'espadas') reveal(g, p, times, ev, 'precisao');
  if (play.card.suit === 'paus') {
    e.caosHit = 0; for (let k = 0; k < times; k++) if (g.rnd() < 0.5) e.caosHit++;
  }
}

/** resolve a vaza: devolve {winner, powers, notes} */
export function resolveVaza(g, plays, ev) {
  const notes = [];
  const shielded = [false, false];
  for (const pl of plays) if (pl.effect) {
    const id = realId(pl.effect);
    if (id === 'shield' || (id === 'surprise' && pl.effect.surprise === 'shield')) shielded[pl.p] = true;
  }
  const active = pl => pl.effect && realId(pl.effect) && !shielded[1 - pl.p];
  for (const pl of plays) if (pl.effect && shielded[1 - pl.p]) notes.push(`Efeito de ${pl.p === 0 ? 'J1' : 'J2'} anulado pelo Escudo.`);
  const mod = [0, 0]; const protect = [false, false]; let inversion = false;
  for (const pl of plays) {
    if (!active(pl)) continue;
    const id = realId(pl.effect); const o = 1 - pl.p; const amp = id === 'amp' ? 2 : 1;
    if (id === 'inv') inversion = !inversion;
    if (id === 'chaos') { if (pl.effect.chaos === 'plus') mod[pl.p] += 2; if (pl.effect.chaos === 'minus') mod[o] -= 2; if (pl.effect.chaos === 'pane') mod[pl.p] -= 1; }
    if (id === 'surprise' && pl.effect.surprise === 'boost') mod[pl.p] += 1;
    if (pl.card.suit === 'paus' && pl.effect.caosHit) mod[o] -= pl.effect.caosHit;
    if (pl.card.suit === 'copas') { protect[pl.p] = true; if (amp === 2) mod[pl.p] += 1; }
  }
  const powers = [0, 0]; const man = [false, false];
  for (const pl of plays) {
    const p = pl.p; let pw = basePower(pl.card, g.manilha); man[p] = isManilha(pl.card, g.manilha);
    let m = mod[p];
    if ((protect[p] || shielded[p]) && m < 0) m = 0;
    if (!man[p]) pw = Math.max(0, Math.min(9, pw + m));
    powers[p] = pw;
  }
  let winner;
  if (man[0] || man[1] || !inversion) winner = powers[0] > powers[1] ? 0 : powers[1] > powers[0] ? 1 : 'tie';
  else { winner = powers[0] < powers[1] ? 0 : powers[1] < powers[0] ? 1 : 'tie'; notes.push('Inversão: a mais fraca venceu!'); }
  if (inversion && (man[0] || man[1])) notes.push('Inversão não afeta manilhas.');
  // efeitos pós-resultado
  for (const pl of plays) {
    if (!active(pl)) continue;
    const id = realId(pl.effect); const amp = id === 'amp' ? 2 : 1;
    if (pl.card.suit === 'ouros' && winner === pl.p) { g.apostaBonus[pl.p] = Math.min(2, g.apostaBonus[pl.p] + amp); notes.push('Aposta: +' + amp + ' se vencer a mão.'); }
    if (id === 'allin') {
      if (winner === pl.p) { const nv = nextValue(g.value); if (nv) { g.value = nv; ev.push({ type: 'allin', p: pl.p, win: true, value: nv }); } }
      else { ev.push({ type: 'allin', p: pl.p, win: false }); g.addPoints(1 - pl.p, 1, ev, 'allin'); }
    }
  }
  return { winner, powers, notes };
}
