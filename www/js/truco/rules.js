// TRUCO CHAOS - regras do Truco Paulista (1 contra 1) com camada de efeitos Chaos.
// Módulo puro: sem DOM. A interface consome os eventos devolvidos por Game.act().
import { EFFECTS, SUIT_POWER, effectAvailable, resolveImmediate, resolveVaza } from './effects.js';

export const RANKS = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
export const SUITS = ['ouros', 'espadas', 'copas', 'paus']; // ordem crescente das manilhas
export const RANK_NAME = { '4': 'Quatro', '5': 'Cinco', '6': 'Seis', '7': 'Sete', 'Q': 'Dama', 'J': 'Valete', 'K': 'Rei', 'A': 'Ás', '2': 'Dois', '3': 'Três' };
export const SUIT_NAME = { ouros: 'Ouros', espadas: 'Espadas', copas: 'Copas', paus: 'Paus' };
export const VALUES = [1, 3, 6, 9, 12];
export const VALUE_NAME = { 3: 'TRUCO', 6: 'SEIS', 9: 'NOVE', 12: 'DOZE' };

export function cardName(c) { return `${RANK_NAME[c.rank]} de ${SUIT_NAME[c.suit]}`; }
export function nextValue(v) { const i = VALUES.indexOf(v); return i >= 0 && i < VALUES.length - 1 ? VALUES[i + 1] : null; }
export function manilhaOf(vira) { return RANKS[(RANKS.indexOf(vira.rank) + 1) % RANKS.length]; }
/** força base: 0..9 cartas comuns, 10..13 manilhas (ouros < espadas < copas < paus) */
export function basePower(card, manilha) {
  if (card.rank === manilha) return 10 + SUITS.indexOf(card.suit);
  return RANKS.indexOf(card.rank);
}
export function isManilha(card, manilha) { return card.rank === manilha; }

export function makeDeck() {
  const d = []; let id = 0;
  for (const s of SUITS) for (const r of RANKS) d.push({ rank: r, suit: s, id: id++ });
  return d;
}
export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** decide o vencedor da mão a partir dos resultados das vazas (0, 1 ou 'tie'); null se ainda indefinido */
export function handWinner(res) {
  const w0 = res.filter(r => r === 0).length, w1 = res.filter(r => r === 1).length;
  if (w0 >= 2) return 0; if (w1 >= 2) return 1;
  if (res.length >= 2) {
    const [a, b] = res;
    if (a === 'tie' && b !== 'tie') return b;
    if (a !== 'tie' && b === 'tie') return a;
  }
  if (res.length === 3) {
    const [a, b, c] = res;
    if (c === 'tie') { if (a !== 'tie') return a; return 'none'; }
    if (a === 'tie' && b === 'tie') return c;
    return c;
  }
  return null;
}

export class Game {
  constructor(opts = {}) {
    this.rnd = opts.rnd || Math.random;
    this.target = opts.target || 12;
    this.chaos = opts.chaos !== false;          // efeitos Chaos ligados
    this.charges = opts.charges ?? 2;            // cargas Chaos por mão
    this.scores = [0, 0];
    this.handNo = 0;
    this.starter = opts.firstPlayer ?? (this.rnd() < 0.5 ? 0 : 1);
    this.over = false; this.history = [];
  }

  // ---------- mão ----------
  startHand() {
    const ev = [];
    this.handNo++;
    this.deck = shuffle(makeDeck(), this.rnd);
    this.hands = [this.deck.splice(0, 3), this.deck.splice(0, 3)];
    this.vira = this.deck.shift();
    this.manilha = manilhaOf(this.vira);
    this.value = 1; this.lastRaiser = null; this.pending = null;
    this.results = []; this.vazaPlays = []; this.leader = this.starter; this.turn = this.starter;
    this.charge = [this.chaos ? this.charges : 0, this.chaos ? this.charges : 0];
    this.revealed = [new Set(), new Set()];  // ids de cartas do adversário que cada jogador conhece
    this.silenced = [false, false];          // Decreto do Rei
    this.nextSilence = [false, false];
    this.lastEffect = null; this.apostaBonus = [0, 0]; this.effectsUsed = [];
    this.trucoAllowed = true; this.maoDeOnze = null; this.handDone = false;
    ev.push({ type: 'deal', hand: this.handNo, starter: this.starter, vira: this.vira, manilha: this.manilha });
    const at11 = this.scores.map(s => s === this.target - 1);
    if (at11[0] && at11[1]) { this.trucoAllowed = false; ev.push({ type: 'maoDeFerro' }); }
    else if (at11[0] || at11[1]) {
      const p = at11[0] ? 0 : 1; this.maoDeOnze = { p, decided: false }; this.trucoAllowed = false;
      this.turn = p; ev.push({ type: 'maoDeOnze', p });
    }
    this.starter = 1 - this.starter;
    return ev;
  }

  // ---------- ações possíveis ----------
  canTruco(p) {
    if (!this.trucoAllowed || this.pending || this.handDone || this.maoDeOnze && !this.maoDeOnze.decided) return false;
    if (this.turn !== p) return false;
    if (this.lastRaiser === p) return false;
    return nextValue(this.value) !== null;
  }
  legal(p) {
    const a = [];
    if (this.over || this.handDone) return a;
    if (this.maoDeOnze && !this.maoDeOnze.decided) { if (p === this.maoDeOnze.p) a.push({ type: 'onzePlay' }, { type: 'onzeRun' }); return a; }
    if (this.pending) {
      if (this.pending.to === p) {
        a.push({ type: 'accept' }, { type: 'run' });
        if (nextValue(this.pending.value)) a.push({ type: 'raise' });
      }
      return a;
    }
    if (this.turn !== p) return a;
    this.hands[p].forEach((c, i) => {
      a.push({ type: 'play', index: i, effect: false });
      if (this.effectUsable(p, i)) a.push({ type: 'play', index: i, effect: true });
    });
    if (this.canTruco(p)) a.push({ type: 'truco' });
    return a;
  }
  effectUsable(p, i) {
    if (!this.chaos || this.charge[p] <= 0 || this.silenced[p]) return false;
    const c = this.hands[p][i]; if (!c) return false;
    return effectAvailable(this, p, c);
  }

  // ---------- executar ----------
  act(p, action) {
    const ev = [];
    const L = this.legal(p);
    const ok = L.some(x => x.type === action.type && (x.type !== 'play' || (x.index === action.index && x.effect === !!action.effect)));
    if (!ok) return [{ type: 'illegal', p, action }];
    switch (action.type) {
      case 'onzePlay': this.maoDeOnze.decided = true; this.value = 3; this.turn = this.leader; ev.push({ type: 'onzeDecision', p, play: true, value: 3 }); break;
      case 'onzeRun': ev.push({ type: 'onzeDecision', p, play: false }); this.endHand(1 - p, 1, 'onze', ev); break;
      case 'truco': {
        const v = nextValue(this.value); this.pending = { by: p, to: 1 - p, value: v, prev: this.value };
        ev.push({ type: 'truco', by: p, value: v }); break;
      }
      case 'raise': {
        const v = nextValue(this.pending.value);
        this.value = this.pending.value; this.lastRaiser = p;
        this.pending = { by: p, to: 1 - p, value: v, prev: this.value };
        ev.push({ type: 'truco', by: p, value: v, raise: true }); break;
      }
      case 'accept':
        this.value = this.pending.value; this.lastRaiser = this.pending.by; this.pending = null;
        ev.push({ type: 'accept', p, value: this.value }); break;
      case 'run': {
        const pts = this.pending.prev; const w = this.pending.by; this.pending = null;
        ev.push({ type: 'run', p, points: pts }); this.endHand(w, pts, 'run', ev); break;
      }
      case 'play': this.playCard(p, action.index, !!action.effect, ev); break;
    }
    return ev;
  }

  playCard(p, i, useEffect, ev) {
    const card = this.hands[p].splice(i, 1)[0];
    this.revealed[1 - p].delete(card.id);
    let eff = null;
    if (useEffect) {
      this.charge[p]--;
      eff = { id: EFFECTS[card.rank].id, rank: card.rank, suit: card.suit, by: p };
      if (eff.id === 'copy') {
        eff.copied = this.lastEffect ? this.lastEffect.id : null;
      }
    }
    const play = { p, card, effect: eff };
    this.vazaPlays.push(play);
    ev.push({ type: 'play', p, card, effect: eff, vaza: this.results.length, first: this.vazaPlays.length === 1 });
    if (eff) {
      this.effectsUsed.push(eff);
      resolveImmediate(this, play, ev);
      if (eff.id !== 'copy') this.lastEffect = eff; else if (eff.copied) this.lastEffect = { ...eff, id: eff.copied };
    }
    if (this.vazaPlays.length === 1) { this.turn = 1 - p; return; }
    // fim da vaza
    const r = resolveVaza(this, this.vazaPlays, ev);
    this.results.push(r.winner);
    ev.push({ type: 'vazaEnd', vaza: this.results.length - 1, winner: r.winner, powers: r.powers, notes: r.notes, plays: this.vazaPlays.map(x => ({ p: x.p, card: x.card })) });
    this.vazaPlays = [];
    this.silenced = this.nextSilence; this.nextSilence = [false, false];
    if (this.handDone) return;  // Tudo ou Nada pode encerrar a partida
    const hw = handWinner(this.results);
    if (hw !== null) {
      if (hw === 'none') this.endHand(null, 0, 'empate', ev);
      else this.endHand(hw, this.value + this.apostaBonus[hw], 'vazas', ev);
      return;
    }
    this.leader = r.winner === 'tie' ? this.leader : r.winner;
    this.turn = this.leader;
  }

  addPoints(p, pts, ev, why) {
    this.scores[p] = Math.min(this.target, this.scores[p] + pts);
    ev.push({ type: 'points', p, points: pts, why, scores: [...this.scores] });
    if (this.scores[p] >= this.target && !this.over) {
      this.over = true; this.handDone = true;
      ev.push({ type: 'matchEnd', winner: p, scores: [...this.scores] });
    }
  }

  endHand(winner, pts, reason, ev) {
    this.handDone = true; this.pending = null;
    ev.push({ type: 'handEnd', winner, points: pts, reason, results: [...this.results], value: this.value });
    this.history.push({ hand: this.handNo, winner, points: pts, reason });
    if (winner !== null && pts > 0) {
      const wasOver = this.over;
      if (!wasOver) this.addPoints(winner, pts, ev, reason);
    }
  }
}
