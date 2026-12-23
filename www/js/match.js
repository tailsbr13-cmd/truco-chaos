// Controlador da partida: liga regras + IA + interface + cenas 3D.
import { Game, cardName, VALUE_NAME, nextValue, isManilha, SUIT_NAME, RANK_NAME } from './truco/rules.js';
import { EFFECTS, SUIT_POWER } from './truco/effects.js';
import { decide } from './truco/ai.js';
import { SLOT, FP_CAM, TABLE_Y, THREE, SUIT_COL } from './stage.js';
import { tween, wait, ease, TIME, finishAll } from './tween.js';
import { S, save, unlock } from './storage.js';
import { byId, pick } from './data/characters.js';
import { sfx, music, vibrate, mute, resumeMusic } from './audio.js';
import { cardURL, GLYPH } from './cardart.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const COLHEX = { paus: '#7cff4a', copas: '#ff4f9a', espadas: '#4fc8ff', ouros: '#ffc93c' };

export class Match {
  constructor(stage, UI, me, op) {
    this.st = stage; this.ui = UI; this.me = me; this.op = op; this.active = true;
    this.C = [byId(me), byId(op)]; this.newAch = []; this.waiting = null;
    const $ = UI.$; this.$ = $;
    this.applySpeed();
  }
  applySpeed() { const a = S.settings.anim; TIME.speed = a === 'fast' ? 2 : 1; TIME.skipping = false; this.noAnim = a === 'off'; }
  abort() { this.active = false; TIME.slow = 1; TIME.skipping = false; finishAll(); if (this.waiting) this.waiting(null); this.st.setFan(this.op, 0); this.st.clearTable(); this.$('#fx-speed').classList.add('hidden'); }

  // ---------- montagem ----------
  setupScene() {
    const st = this.st;
    for (const id of ['natsuki', 'miku', 'trixie']) { st.place(id, null); st.setFan(id, 0); st.face(id, 'normal'); }
    st.place(this.op, 'op'); st.applyPoseNow(this.op, 'sit'); st.setPose(this.op, 'sit');
    st.place(this.me, 'me'); st.applyPoseNow(this.me, 'sit'); st.setPose(this.me, 'sit'); st.chars[this.me].root.visible = false;
    st.clearTable(); st.camPos.copy(FP_CAM.pos); st.camTgt.copy(FP_CAM.tgt); st.camRoll = 0;
    st.table.forEach(m => m.visible = true); st.chairs.forEach(c => c.visible = true);
  }
  setupHUD() {
    const $ = this.$;
    $('#hud-me-img').src = this.ui.portrait(this.me); $('#hud-op-img').src = this.ui.portrait(this.op);
    $('#hud-me-n').textContent = 'VOCÊ · ' + this.C[0].name; $('#hud-op-n').textContent = this.C[1].name;
    $('#hud-me-s').textContent = 0; $('#hud-op-s').textContent = 0; $('#hud-val').textContent = 1;
    $('#hand').innerHTML = ''; $('#peek').classList.add('hidden'); $('#card-actions').classList.add('hidden');
    this.handArt();
    $('#btn-truco').onclick = () => this.pick({ type: 'truco' });
    $('#btn-pause').onclick = () => this.pause();
    $('#btn-skip').onclick = () => { TIME.skipping = true; finishAll(); };
  }
  handArt() {
    const c = this.C[0]; const hand = (x, flip) => `<g transform="translate(${x} 0) scale(${flip} 1)">
      <rect x="-70" y="150" width="140" height="140" rx="30" fill="${c.sleeve}" stroke="#000" stroke-width="5"/>
      <rect x="-74" y="140" width="148" height="34" rx="14" fill="${c.cuff}" stroke="#000" stroke-width="5"/>
      <path d="M-58 150 C-70 90 -40 40 0 36 C44 34 70 80 60 150 Z" fill="${c.skin}" stroke="#000" stroke-width="5"/>
      <path d="M40 92 C80 70 98 40 86 22 C74 10 54 34 36 64" fill="${c.skin}" stroke="#000" stroke-width="5"/></g>`;
    this.$('#hand-art').innerHTML = `<svg viewBox="-300 0 600 300" preserveAspectRatio="xMidYMax meet">${hand(-150, 1)}${hand(150, -1)}</svg>`;
  }

  // ---------- loop principal ----------
  async run() {
    this.setupScene(); this.setupHUD(); music('match');
    this.g = new Game({ chaos: S.settings.chaos });
    this.say(1, 'intro');
    await this.cine(async () => { await this.st.moveCam(V(0, 1.0, -0.2), this.st.headWorld(this.op), 0.01); await wait(0.9); await this.st.camHome(0.8); });
    while (this.active && !this.g.over) {
      await this.handle(this.g.startHand());
      while (this.active && !this.g.handDone) {
        const g = this.g; const p = g.maoDeOnze && !g.maoDeOnze.decided ? g.maoDeOnze.p : g.pending ? g.pending.to : g.turn;
        let a;
        if (p === 0) { a = await this.playerAction(); if (!a) return null; }
        else { this.setTurn('Vez do adversário…'); await wait(0.55 + Math.random() * 0.5); a = decide(g, 1, S.settings.difficulty); }
        if (!this.active) return null;
        await this.handle(g.act(p, a));
      }
      if (!this.active) return null;
      if (!this.g.over) { await wait(0.9); await this.cleanTable(); }
    }
    if (!this.active) return null;
    return this.finish();
  }
  actor() { const g = this.g; return g.maoDeOnze && !g.maoDeOnze.decided ? g.maoDeOnze.p : g.pending ? g.pending.to : g.turn; }

  // ---------- jogador ----------
  async playerAction() {
    const g = this.g; const L = g.legal(0);
    if (window.AUTOPLAY) { this.renderHand(false); await wait(0.25); return decide(g, 0, 'normal'); }
    if (L.some(a => a.type === 'onzePlay')) {
      this.setTurn('Mão de onze!');
      return this.ui.modal('MÃO DE ONZE', 'Você está com 11 pontos. Veja suas cartas: jogar (a mão vale 3) ou correr (o adversário ganha 1)?', [['CORRER', { type: 'onzeRun' }], ['JOGAR', { type: 'onzePlay' }, true]]);
    }
    if (L.some(a => a.type === 'accept')) {
      const v = g.pending.value; const acts = [['CORRER', { type: 'run' }], ['ACEITAR', { type: 'accept' }, true]];
      if (L.some(a => a.type === 'raise')) acts.push([`PEDIR ${VALUE_NAME[nextValue(v)]}!`, { type: 'raise' }, true]);
      return this.ui.modal(`${VALUE_NAME[v]}!`, `${this.C[1].name} quer que a mão valha <b>${v}</b>. Se correr, ela leva ${g.pending.prev}.`, acts);
    }
    this.setTurn('SUA VEZ'); this.renderHand(true);
    this.$('#btn-truco').disabled = !g.canTruco(0);
    const nv = nextValue(g.value); this.$('#btn-truco').textContent = nv ? VALUE_NAME[nv] + '!' : 'TRUCO!';
    const a = await new Promise(res => { this.waiting = res; });
    this.waiting = null; this.$('#btn-truco').disabled = true; this.$('#card-actions').classList.add('hidden'); this.renderHand(false); this.setTurn('');
    return a;
  }
  pick(a) { if (this.waiting) { sfx('click'); this.waiting(a); } }
  renderHand(enabled) {
    const g = this.g; const box = this.$('#hand'); box.innerHTML = ''; box.classList.toggle('away', !enabled); this.$('#hand-art').classList.toggle('away', !enabled); const n = g.hands[0].length;
    g.hands[0].forEach((c, i) => {
      const man = isManilha(c, g.manilha); const d = document.createElement('div');
      d.className = 'hcard' + (enabled ? '' : ' dis'); d.style.transform = `rotate(${(i - (n - 1) / 2) * 9}deg) translateY(${Math.abs(i - (n - 1) / 2) * 6}px)`;
      const usable = g.effectUsable(0, i);
      d.innerHTML = `<img src="${cardURL(c, { manilha: man })}" alt="${cardName(c)}">` + (S.settings.chaos ? `<span class="fx ${usable ? '' : 'off'}">⚡ ${EFFECTS[c.rank].name}</span>` : '');
      d.dataset.i = i;
      if (enabled) {
        d.onclick = () => this.selectCard(i, d);
        d.ondblclick = () => { if (S.settings.controls === 'double') this.pick({ type: 'play', index: i, effect: false }); };
      }
      box.appendChild(d);
    });
  }
  selectCard(i, el) {
    const g = this.g; const c = g.hands[0][i]; sfx('select');
    this.$('#hand').querySelectorAll('.hcard').forEach(x => x.classList.toggle('sel', x === el));
    const usable = g.effectUsable(0, i); const E = EFFECTS[c.rank]; const sp = SUIT_POWER[c.suit];
    let why = '';
    if (!S.settings.chaos) why = 'Efeitos desligados nas opções.';
    else if (g.charge[0] <= 0) why = 'Sem cargas Chaos nesta mão.';
    else if (g.silenced[0]) why = 'Silenciado pelo Decreto do Rei.';
    else if (!usable) why = 'Efeito indisponível agora.';
    this.$('#ca-info').innerHTML = `<b>${cardName(c)}</b>${isManilha(c, g.manilha) ? ' · <b>MANILHA</b>' : ''}` +
      (S.settings.chaos ? `<br>⚡ <b>${E.name}:</b> ${E.desc}<br><span style="color:${COLHEX[c.suit]}">${sp.name}:</span> ${sp.desc}` + (why ? `<br><i>${why}</i>` : '') : '');
    this.$('#ca-effect').disabled = !usable; this.$('#ca-effect').classList.toggle('hidden', !S.settings.chaos);
    this.$('#ca-play').onclick = () => this.pick({ type: 'play', index: i, effect: false });
    this.$('#ca-effect').onclick = () => this.pick({ type: 'play', index: i, effect: true });
    this.$('#card-actions').classList.remove('hidden');
    if (S.settings.controls === 'double' && this._last === i && performance.now() - this._lastT < 400) this.pick({ type: 'play', index: i, effect: false });
    this._last = i; this._lastT = performance.now();
  }
  setTurn(t) { this.$('#turn-ind').textContent = t; }

  // ---------- eventos ----------
  async handle(evs) {
    for (let k = 0; k < evs.length && this.active; k++) {
      const e = evs[k];
      switch (e.type) {
        case 'deal': await this.onDeal(e); break;
        case 'maoDeOnze': this.ui.toast(e.p === 0 ? 'Mão de onze: você decide se joga!' : `Mão de onze para ${this.C[1].name}.`, 2200); break;
        case 'maoDeFerro': this.ui.toast('Mão de ferro: 11 a 11, sem truco!', 2200); break;
        case 'onzeDecision': this.ui.toast(e.play ? (e.p === 0 ? 'Você joga a mão de onze! Vale 3.' : `${this.C[1].name} joga a mão de onze!`) : (e.p === 0 ? 'Você correu da mão de onze.' : `${this.C[1].name} correu da mão de onze.`)); if (e.play) this.setValue(3); break;
        case 'truco': await this.onTruco(e); break;
        case 'accept': this.setValue(e.value); this.caption('ACEITO!', e.p === 0 ? '#ff8fa6' : '#8fdcff', 'small'); if (e.p === 1) this.say(1, 'accept'); this.st.setPose(this.op, e.p === 1 ? 'sit_taunt' : 'sit'); await wait(0.7); this.st.setPose(this.op, 'sit'); break;
        case 'run': this.caption('CORREU!', '#ffd34d', 'small'); if (e.p === 1) { this.say(1, 'run'); this.st.setPose(this.op, 'sit_shock'); } await wait(0.9); this.st.setPose(this.op, 'sit'); break;
        case 'play': await this.onPlay(e, evs.slice(k + 1)); break;
        case 'effect': this.onEffect(e); break;
        case 'reveal': if (e.p === 0) this.showPeek(); break;
        case 'vazaEnd': await this.onVazaEnd(e, evs); break;
        case 'allin': this.ui.toast(e.win ? `Tudo ou Nada! A mão agora vale ${e.value}!` : 'Tudo ou Nada falhou! +1 para o adversário.'); if (e.win) this.setValue(e.value); if (e.win && e.p === 0) this.ach('tudo'); break;
        case 'points': this.setScores(e.scores, e.p); break;
        case 'handEnd': await this.onHandEnd(e); break;
        case 'matchEnd': await this.onMatchEnd(e, evs); break;
      }
    }
  }
  async onDeal(e) {
    const g = this.g; this.st.clearTable(); this.st.setVira(e.vira); this.setValue(1);
    this.$('#hud-vira').innerHTML = `Vira <b>${e.vira.rank}${GLYPH[e.vira.suit]}</b> · Manilha <b>${RANK_NAME[e.manilha]}</b>`;
    this.vz(); this.$('#peek').classList.add('hidden'); this.charges();
    this.st.setFan(this.op, 3); sfx('card'); this.renderHand(false);
    this.ui.toast(`Mão ${e.hand} · ${e.starter === 0 ? 'você começa' : this.C[1].name + ' começa'}`, 1400);
    await wait(0.5);
  }
  charges() { const g = this.g; this.$('#charges').innerHTML = S.settings.chaos ? `CHAOS ${[0, 1].map(k => `<i class="${k < g.charge[0] ? '' : 'used'}"></i>`).join('')}` : ''; }
  setValue(v) { const b = this.$('#hud-val'); b.textContent = v; b.classList.toggle('hot', v > 1); }
  setScores(s, who) { const a = this.$('#hud-me-s'), b = this.$('#hud-op-s'); a.textContent = s[0]; b.textContent = s[1]; const el = who === 0 ? a : b; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); sfx('point'); }
  vz() { const r = this.g.results; const dot = (x, p) => x === undefined ? '<i></i>' : x === 'tie' ? '<i class="t"></i>' : x === p ? '<i class="w"></i>' : '<i class="l"></i>'; this.$('#vz-me').innerHTML = [0, 1, 2].map(k => dot(r[k], 0)).join(''); this.$('#vz-op').innerHTML = [0, 1, 2].map(k => dot(r[k], 1)).join(''); }
  showPeek() { const g = this.g; const cards = g.hands[1].filter(c => g.revealed[0].has(c.id)); const el = this.$('#peek'); if (!cards.length) { el.classList.add('hidden'); return; } el.innerHTML = 'Você viu: ' + cards.map(c => `<img src="${cardURL(c)}" alt="${cardName(c)}">`).join(''); el.classList.remove('hidden'); }
  say(p, kind) { if (p !== 1) return; const l = this.C[1].lines[kind]; if (!l) return; const b = this.$('#bubble'); b.textContent = pick(l); b.classList.remove('hidden'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.add('hidden'), 2400); }
  caption(text, color, size, sub) {
    const c = this.$('#caption'); c.innerHTML = (sub ? `<small>${sub}</small>` : '') + text; c.style.color = color; c.style.fontSize = size === 'small' ? 'clamp(36px,10vh,90px)' : '';
    c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
  }
  flash(a = 0.9, dur = 0.35) { const f = this.$('#fx-flash'); f.style.transition = 'none'; f.style.opacity = a; void f.offsetWidth; f.style.transition = `opacity ${dur}s`; f.style.opacity = 0; }
  speed(on) { this.$('#fx-speed').classList.toggle('hidden', !on); }
  async cine(fn) { if (this.noAnim) { TIME.skipping = true; } const scr = this.$('#scr-match'); scr.classList.add('cine'); this.$('#btn-skip').classList.remove('hidden'); try { await fn(); } finally { scr.classList.remove('cine'); this.$('#btn-skip').classList.add('hidden'); TIME.skipping = false; TIME.slow = 1; this.speed(false); } }

  async onTruco(e) {
    sfx('truco'); vibrate(80);
    const name = VALUE_NAME[e.value];
    if (e.by === 1) {
      this.say(1, 'truco'); this.st.setPose(this.op, 'sit_truco', 10);
      await this.cine(async () => {
        const h = this.st.headWorld(this.op); this.speed(true);
        await this.st.moveCam(V(h.x + 0.05, h.y - 0.02, h.z + 0.42), h.clone().add(V(0, -0.02, 0)), 0.25, ease.out, 0.12);
        this.caption(name + '!!', '#8fdcff', null, this.C[1].name); this.st.shake(0.02); this.flash(0.4);
        await wait(1.1); this.speed(false); await this.st.camHome(0.35);
      });
    } else {
      this.caption(name + '!!', '#ff8fa6', null, 'VOCÊ'); this.flash(0.4); this.st.shake(0.015);
      this.st.setPose(this.op, 'sit_shock', 10); await wait(0.9);
    }
    this.st.setPose(this.op, 'sit');
  }

  async onPlay(e, rest) {
    const g = this.g; const st = this.st; const k = e.vaza; const man = isManilha(e.card, g.manilha);
    const decisive = !e.first && this.couldDecide(rest) && (g.value >= 3 || g.scores.some(s => s >= 9));
    if (e.effect) {
      const E = EFFECTS[e.card.rank]; const nm = e.effect.id === 'copy' ? `Cópia → ${e.effect.copied ? EFFECTS[Object.keys(EFFECTS).find(r => EFFECTS[r].id === e.effect.copied)].name : '?'}` : E.name;
      this.caption(nm.toUpperCase(), COLHEX[e.card.suit], 'small', `${e.p === 0 ? 'VOCÊ' : this.C[1].name} · ${SUIT_POWER[e.card.suit].name}`);
      if (e.p === 1) this.say(1, 'effect');
      if (e.p === 0) { S.counters.effects++; save(); if (S.counters.effects >= 10) this.ach('caos'); }
      sfx('shing'); await wait(0.5);
    }
    if (decisive) { TIME.slow = 0.45; this.speed(true); }
    let obj;
    if (e.p === 0) {
      this.renderHand(false);
      const from = st.camPos.clone().add(V(0, -0.35, -0.25)); sfx('whoosh');
      obj = await st.throwCard(e.card, from, SLOT.me(k), { face: { manilha: man }, arc: 0.12, dur: decisive ? 0.7 : 0.45 });
    } else {
      st.setPose(this.op, e.effect || man ? 'sit_windup' : 'sit_play', 12);
      if (e.effect || man) { await wait(0.25); st.setPose(this.op, 'sit_play', 14); }
      await wait(0.15); const from = st.fanWorld(this.op); st.setFan(this.op, g.hands[1].length); sfx('whoosh');
      obj = await st.throwCard(e.card, from, SLOT.op(k), { face: { manilha: man }, arc: 0.15, dur: decisive ? 0.7 : 0.45 });
      st.setPose(this.op, 'sit');
    }
    obj.userData.p = e.p;
    const pos = obj.position.clone(); const inten = (e.effect ? 1 : 0) + (man ? 1 : 0);
    st.suitFX(e.card.suit, pos, inten);
    sfx(inten >= 2 ? 'bigslam' : inten ? 'slam' : 'card'); if (inten) vibrate(40 * inten);
    if (inten) sfx({ paus: 'chaos', copas: 'shield', espadas: 'slash', ouros: 'coins' }[e.card.suit]);
    if (man && e.card.suit === 'paus') { sfx('zap'); this.flash(0.5); }
    if (decisive) { await wait(0.35); TIME.slow = 1; this.speed(false); }
    this.lastPlayObj = obj; this.charges();
    await wait(inten ? 0.5 : 0.2);
  }
  couldDecide(rest) { return rest.some(x => x.type === 'handEnd'); }
  onEffect(e) {
    const g = this.g; if (e.text) this.ui.toast(e.text, 2000);
    if (e.sub === 'revira') {
      this.st.setVira(e.vira); this.st.flashLightPulse(0x7cff4a, 8);
      this.$('#hud-vira').innerHTML = `Vira <b>${e.vira.rank}${GLYPH[e.vira.suit]}</b> · Manilha <b>${RANK_NAME[e.manilha]}</b>`;
      this.renderHand(false);
    }
    if (e.id === 'swap' && e.p === 0) this.renderHand(false);
    if (e.id === 'shield') sfx('shield');
  }
  async onVazaEnd(e, evs) {
    const g = this.g; this.vz();
    const objs = this.st.tableCards.slice(-2);
    if (e.winner !== 'tie') { const w = objs.find(o => o.userData.p === e.winner); if (w) this.st.glowCard(w, 0xffd34d, 1.4); }
    if (e.notes && e.notes.length) this.ui.toast(e.notes.join(' '), 2000);
    if (e.winner === 0) {
      const mine = e.plays.find(p => p.p === 0).card;
      if (isManilha(mine, g.manilha) && mine.suit === 'paus') this.ach('zap');
      if (e.notes.some(n => n.startsWith('Inversão: a mais'))) this.ach('fraca');
    }
    if (e.winner === 1) { this.st.setPose(this.op, 'sit_taunt'); if (Math.random() < 0.35) this.say(1, 'win'); }
    if (e.winner === 0 && Math.random() < 0.3) { this.st.setPose(this.op, 'sit_shock'); this.say(1, 'lose'); }
    this.showPeek();
    await wait(0.7); this.st.setPose(this.op, 'sit');
  }
  async onHandEnd(e) {
    if (e.winner === null) { this.caption('EMPATE', '#dddddd', 'small', 'NINGUÉM PONTUA'); await wait(1.0); return; }
    const pts = e.points; const me = e.winner === 0;
    this.caption(me ? `+${pts}` : `+${pts}`, me ? '#ffd34d' : '#8fdcff', 'small', me ? 'VOCÊ LEVOU A MÃO' : `${this.C[1].name} LEVOU A MÃO`);
    if (me && e.value === 12) this.ach('doze');
    await wait(1.1);
  }
  async cleanTable() {
    const objs = this.st.tableCards.slice();
    await tween(0.35, k => objs.forEach((o, i) => { o.position.x += (0.45 - o.position.x) * k * 0.3; o.position.y += 0.002; }));
    this.st.clearTable(); this.st.setFan(this.op, 0);
  }

  // ---------- fim ----------
  async onMatchEnd(e, evs) {
    const last = [...evs].reverse().find(x => x.type === 'vazaEnd');
    const winnerChar = e.winner === 0 ? this.me : this.op; const loserChar = e.winner === 0 ? this.op : this.me;
    const byCard = last && last.winner === e.winner && evs.some(x => x.type === 'handEnd' && x.reason === 'vazas');
    if (winnerChar === 'natsuki' && loserChar === 'miku' && byCard) { await this.secretScene(e.winner === 0 ? 'me' : 'op'); return; }
    // vitória normal: pose triunfal
    const wid = winnerChar; const wSeat = e.winner === 0 ? 'me' : 'op';
    await this.cine(async () => {
      this.st.chars[this.me].root.visible = true; this.st.setPose(wid, 'sit_win'); this.st.setPose(loserChar, 'sit_shock'); if (wid === 'natsuki') this.st.face('natsuki', 'grin'); if (loserChar === 'natsuki') this.st.face('natsuki', 'shock');
      const h = this.st.headWorld(wid); const dir = wSeat === 'op' ? 1 : -1;
      this.speed(true); await this.st.moveCam(V(0.55, 1.05, h.z + dir * 0.9), h.clone().add(V(0, 0.05, 0)), 0.9, ease.inOut, 0.08);
      this.caption(e.winner === 0 ? 'VITÓRIA!' : 'DERROTA', e.winner === 0 ? '#ffd34d' : '#8fdcff', null, byId(wid).name);
      this.say(1, e.winner === 1 ? 'win' : 'lose'); await wait(2.0); this.speed(false);
    });
  }
  async secretScene(natSeat) {
    const st = this.st; const mikuSeat = natSeat === 'me' ? 'op' : 'me';
    await this.cine(async () => {
      st.chars[this.me].root.visible = true;
      const card = this.lastPlayObj || st.tableCards[st.tableCards.length - 1];
      const cp = card ? card.position.clone() : V(0, TABLE_Y, 0);
      // 1-2: câmera desliza até a carta decisiva
      TIME.slow = 0.6; this.speed(true); sfx('riser');
      await st.moveCam(cp.clone().add(V(0.05, 0.12, natSeat === 'op' ? -0.32 : 0.32)), cp.clone().add(V(0, 0.01, 0)), 1.1, ease.inOut);
      if (card) st.glowCard(card, 0xffd34d, 3); st.pillar(cp, 0xffd34d, 2.5); sfx('bigslam'); this.flash(0.6);
      await wait(0.8); TIME.slow = 1;
      // 3: pose triunfal da Natsuki
      st.setPose('natsuki', 'sit_win', 10); st.face('natsuki', 'grin'); st.setPose('miku', 'sit_shock', 8);
      const h = st.headWorld('natsuki'); const zdir = natSeat === 'op' ? 1 : -1;
      await st.moveCam(V(0.35, h.y - 0.1, h.z + zdir * 0.75), h.clone().add(V(0, 0.08, 0)), 0.5, ease.out, 0.1);
      this.caption('A PARTIDA ACABOU!!', '#ff8fd0', null, 'NATSUKI'); sfx('truco'); st.shake(0.02);
      await wait(1.6); this.speed(false);
      // 4: Trixie cai do céu
      await st.moveCam(V(1.55, 1.25, 0.15), V(0, 0.85, 0), 0.01);
      sfx('whistle'); await wait(0.45);
      const tx = st.chars.trixie; st.place('trixie', { stand: V(-0.05, 3.2, 0), yaw: 0 }); st.applyPoseNow('trixie', 'fall'); st.setPose('trixie', 'fall', 20);
      const qLand = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, -Math.PI / 2, 'XYZ'));
      await tween(0.55, k => { tx.root.position.set(-0.05 - k * 0.75, 3.2 - (3.2 - TABLE_Y - 0.07) * k * k, 0); tx.root.rotation.set(0, k * 9, 0); }, ease.lin);
      tx.root.quaternion.copy(qLand); tx.root.position.set(-0.8, TABLE_Y + 0.07, 0); st.applyPoseNow('trixie', 'sprawl'); st.setPose('trixie', 'sprawl');
      sfx('bonk'); st.shake(0.04); this.flash(0.25, 0.15);
      st.setPose('natsuki', 'sit_lookup'); st.setPose('miku', 'sit_lookup'); st.face('natsuki', 'shock');
      music(null); await wait(0.45);
      await st.moveCam(V(2.3, 1.55, 0.5), V(0, 0.8, 0), 0.01);
      // 5: explosão gigantesca
      sfx('explosion'); this.flash(1, 0.6); vibrate(400); st.explosion(V(0, TABLE_Y + 0.1, 0));
      const fly = [['natsuki', natSeat === 'op' ? -1 : 1], ['miku', mikuSeat === 'op' ? -1 : 1]].map(([id, sz]) => ({ r: st.chars[id].root, v: V((Math.random() - .5) * 0.6, 2.4, sz * 2.6), w: (Math.random() - .5) * 8 }));
      fly.push({ r: tx.root, v: V(1.6, 1.8, 0.3), w: 6 });
      const debris = st.tableCards.concat(st.table, st.chairs, [st.deck, st.viraCard]).map(o => ({ r: o, v: V((Math.random() - .5) * 4, 1.5 + Math.random() * 3, (Math.random() - .5) * 4), w: (Math.random() - .5) * 14 }));
      st.setFan('natsuki', 0); st.setFan('miku', 0);
      const all = fly.concat(debris); let flying = true;
      st.fx.push(dt => { for (const o of all) { o.v.y -= 3 * dt; o.r.position.addScaledVector(o.v, dt); o.r.rotation.x += o.w * dt; o.r.rotation.z += o.w * 0.6 * dt; } return flying; });
      await wait(2.2);
      // 6: corte seco para o preto, em silêncio
      const black = this.$('#fx-black'); black.style.transition = 'none'; black.style.opacity = 1; mute(true); flying = false;
    });
    await new Promise(r => setTimeout(r, 1300));
    S.secrets.interrompido = true; save(); this.ach('interrompido');
    st.restoreArena(); st.place('trixie', null);
    const black = this.$('#fx-black'); black.style.transition = 'opacity .5s'; black.style.opacity = 0; mute(false);
  }
  async finish() {
    const g = this.g; const won = g.scores[0] > g.scores[1];
    S.history.push({ t: Date.now(), me: this.me, op: this.op, s: [...g.scores], d: { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' }[S.settings.difficulty] });
    if (S.history.length > 50) S.history.shift();
    if (won) {
      S.counters.wins++; S.winsWith[this.me] = 1; this.ach('primeira');
      if (g.scores[1] === 0) this.ach('lavada');
      if (S.settings.difficulty === 'dificil') this.ach('dificil');
      if (['trixie', 'natsuki', 'miku'].every(id => S.winsWith[id])) this.ach('todas');
    }
    save(); this.active = false;
    return { winner: won ? 0 : 1, scores: [...g.scores], me: this.me, op: this.op, newAch: this.newAch };
  }
  ach(id) { const a = unlock(id); if (a) { this.newAch.push(a); this.ui.achToast(a); } }
  async pause() {
    sfx('click');
    const r = await this.ui.modal('PAUSA', `Placar ${this.g.scores[0]} × ${this.g.scores[1]}`, [['DESISTIR', 'quit'], ['CONTINUAR', 'go', true]]);
    if (r === 'quit') { this.abort(); this.ui.show('title'); }
  }
  async demoSecret() {
    this.setupScene(); this.setupHUD(); this.g = new Game({});
    this.g.scores = [10, 9]; this.setScores([10, 9], 0);
    const st = this.st; st.setVira({ rank: '3', suit: 'copas' });
    const c = await st.throwCard({ rank: '4', suit: 'paus' }, st.camPos.clone().add(V(0, -0.35, -0.25)), SLOT.me(2), { face: { manilha: true } });
    c.userData.p = 0; this.lastPlayObj = c; st.suitFX('paus', c.position, 2); sfx('bigslam');
    await wait(0.6);
    await this.secretScene('me'); this.active = false;
  }
}
