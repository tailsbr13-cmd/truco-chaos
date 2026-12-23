// TRUCO CHAOS – inicialização, telas e navegação.
import { Stage, THREE } from './stage.js';
import { stepTweens, TIME, wait, tween, ease } from './tween.js';
import { ROSTER, byId, pick } from './data/characters.js';
import { S, save, resetAll, ACHIEVEMENTS, unlock } from './storage.js';
import { initAudio, sfx, music, setVolumes } from './audio.js';
import { Match } from './match.js';
import { EFFECTS, SUIT_POWER } from './truco/effects.js';
import { cardURL } from './cardart.js';
import { RANKS } from './truco/rules.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const UI = { $, esc, show, toast, achToast, modal, portrait: id => `assets/portraits/${id}_face.png`, full: id => `assets/portraits/${id}_full.png` };

let stage, current = 'load', titleT = 0;
const sel = { me: null, op: null, stage: 'me', cursor: 2 };

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + id));
  current = id;
  if (id === 'title') enterTitle();
  if (id === 'select') enterSelect();
  if (id === 'options') renderOptions();
  if (id === 'extras') renderExtras('chars');
}
let toastT;
function toast(msg, ms = 1800) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
let achT;
function achToast(a) { const t = $('#ach-toast'); t.textContent = `${a.icon} Conquista: ${a.name}`; t.classList.add('show'); sfx('win'); clearTimeout(achT); achT = setTimeout(() => t.classList.remove('show'), 2600); }
function modal(title, body, actions) {
  return new Promise(res => {
    $('#modal-t').textContent = title; $('#modal-b').innerHTML = body; const a = $('#modal-a'); a.innerHTML = '';
    actions.forEach(([label, val, hot]) => { const b = document.createElement('button'); b.className = 'sbtn' + (hot ? ' hot' : ''); b.textContent = label; b.onclick = () => { sfx('click'); $('#modal').classList.add('hidden'); res(val); }; a.appendChild(b); });
    $('#modal').classList.remove('hidden');
  });
}

// ---------- navegação ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return; sfx('click');
  if (match && match.active) match.abort();
  show(b.dataset.go);
});

// ---------- título ----------
function titleScene() {
  ['trixie', 'natsuki', 'miku'].forEach((id, i) => {
    stage.place(id, { stand: new THREE.Vector3(-0.75 + i * 0.75, 0, -1.0 - (i === 1 ? 0.25 : 0)), yaw: (1 - i) * 0.25 });
    stage.applyPoseNow(id, 'stand_pose'); stage.setPose(id, 'stand_pose');
  });
  stage.face('natsuki', 'grin'); stage.setFan('natsuki', 0); stage.setFan('miku', 0); stage.setFan('trixie', 0); stage.clearTable();
}
function enterTitle() {
  titleScene(); music('title'); stage.camRoll = 0;
  $('#press').classList.remove('hidden'); $('#main-menu').classList.add('hidden');
}
$('#scr-title').addEventListener('click', e => {
  if (e.target.closest('.mbtn')) return;
  initAudio(); music('title');
  if (!$('#main-menu').classList.contains('hidden')) return;
  sfx('truco'); $('#press').classList.add('hidden'); $('#main-menu').classList.remove('hidden'); tryFullscreen();
});
function tryFullscreen() { const d = document.documentElement; try { if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); } catch { } }

// ---------- seleção ----------
function enterSelect() {
  initAudio(); music('title'); sel.me = null; sel.op = null; sel.stage = 'me'; sel.cursor = 2;
  const grid = $('#sel-grid'); grid.innerHTML = '';
  ROSTER.forEach((c, i) => {
    const d = document.createElement('button'); d.className = 'slot' + (c.locked ? ' locked' : ''); d.dataset.i = i;
    d.innerHTML = `<span class="num">${esc(c.num)}</span>` + (c.locked ? `<img src="${UI.portrait('miku')}" alt="">` : `<img src="${UI.portrait(c.id)}" alt="${esc(c.name)}">`);
    d.onclick = () => selectSlot(i, true); grid.appendChild(d);
  });
  $('#sel-diff').textContent = 'Dificuldade: ' + { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' }[S.settings.difficulty];
  selectSlot(1, false); updateSelectUI();
}
function selectSlot(i, user) {
  const c = ROSTER[i]; sel.cursor = i; if (user) sfx('select');
  if (c.locked) { $('#sel-info').innerHTML = `<h3>???</h3><p class="tag">Espaço bloqueado</p><p>Um novo duelista chegará em uma atualização futura.</p>`; markSlots(); return; }
  const side = sel.stage === 'me' ? '#sel-p1' : '#sel-p2';
  const el = $(side); el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
  el.querySelector('img').src = UI.full(c.id); el.querySelector('.sel-name').textContent = c.name;
  $('#sel-info').innerHTML = `<h3 style="color:${c.color}">${esc(c.full)}</h3><div class="tag">${esc(c.title)}</div>
    <p><b>Personalidade:</b> ${esc(c.personality)}</p><p class="sp"><b>⚡ ${esc(c.special.name)}</b> — ${esc(c.special.desc)}</p><p><i>“${esc(c.lines.intro[0])}”</i></p>`;
  if (sel.stage === 'me') sel.me = c.id; else sel.op = c.id;
  markSlots();
}
function markSlots() {
  document.querySelectorAll('.slot').forEach((s, i) => { const c = ROSTER[i]; s.classList.toggle('cur', c.id && c.id === sel.me); s.classList.toggle('opp', c.id && c.id === sel.op); });
}
function updateSelectUI() {
  $('#sel-title').textContent = sel.stage === 'me' ? 'ESCOLHA SEU DUELISTA' : 'ESCOLHA O ADVERSÁRIO';
  if (sel.stage === 'me') { $('#sel-p2 img').src = ''; $('#sel-p2 .sel-name').textContent = '?'; }
}
$('#sel-random').onclick = () => {
  const ok = ROSTER.map((c, i) => [c, i]).filter(([c]) => !c.locked && (sel.stage === 'me' || c.id !== sel.me));
  selectSlot(pick(ok)[1], true);
};
$('#sel-ok').onclick = () => {
  const cur = ROSTER[sel.cursor]; if (cur.locked) { toast('Esse espaço ainda está bloqueado.'); return; }
  sfx('truco');
  if (sel.stage === 'me') { sel.stage = 'op'; updateSelectUI(); const nxt = ROSTER.findIndex(c => !c.locked && c.id !== sel.me); selectSlot(nxt, false); return; }
  if (sel.op === sel.me) { toast('Escolha um adversário diferente.'); return; }
  startVersus(sel.me, sel.op);
};
async function startVersus(me, op) {
  $('#vs-l').src = UI.full(me); $('#vs-r').src = UI.full(op); $('#vs-ln').textContent = byId(me).name; $('#vs-rn').textContent = byId(op).name;
  show('vs'); sfx('whoosh'); await wait(0.4); sfx('bigslam'); await new Promise(r => setTimeout(r, 1500));
  startMatch(me, op);
}

// ---------- partida ----------
let match = null;
function startMatch(me, op) {
  show('match'); match = new Match(stage, UI, me, op); window.__match = match;
  match.run().then(res => { if (res) showResult(res); });
}
function showResult(res) {
  const won = res.winner === 0; const id = won ? res.me : res.op;
  $('#res-title').textContent = won ? 'VITÓRIA!' : 'DERROTA'; $('#res-title').classList.toggle('lose', !won);
  $('#res-img').src = UI.full(id); $('#res-score').textContent = `${res.scores[0]} × ${res.scores[1]}`;
  $('#res-ach').innerHTML = res.newAch.map(a => `${a.icon} ${esc(a.name)}`).join('<br>');
  show('result'); sfx(won ? 'win' : 'lose'); music(null);
}
$('#res-again').onclick = () => { sfx('click'); startVersus(match.me, match.op); };

// ---------- opções ----------
function renderOptions() {
  const o = S.settings; const box = $('#opts');
  const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${o[key] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  box.innerHTML = `
  <div class="opt"><label>Música</label><input type="range" min="0" max="1" step="0.05" value="${o.music}" data-r="music"></div>
  <div class="opt"><label>Efeitos sonoros</label><input type="range" min="0" max="1" step="0.05" value="${o.sfx}" data-r="sfx"></div>
  <div class="opt"><label>Animações<small>Rápidas ou desligadas pulam as cenas longas.</small></label>${seg('anim', [['full', 'Completas'], ['fast', 'Rápidas'], ['off', 'Desligadas']])}</div>
  <div class="opt"><label>Dificuldade</label>${seg('difficulty', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']])}</div>
  <div class="opt"><label>Controles<small>Como jogar uma carta da mão.</small></label>${seg('controls', [['confirm', 'Tocar e confirmar'], ['double', 'Toque duplo']])}</div>
  <div class="opt"><label>Efeitos Chaos<small>Desligado = truco paulista puro.</small></label>${seg('chaos', [[true, 'Ligados'], [false, 'Desligados']])}</div>
  <div class="opt"><label>Vibração</label>${seg('vibrate', [[true, 'Sim'], [false, 'Não']])}</div>
  <div class="opt"><label>Apagar progresso<small>Histórico, conquistas e cenas desbloqueadas.</small></label><button class="sbtn" id="opt-reset">APAGAR</button></div>`;
  box.querySelectorAll('.seg').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = sg.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; if (v === 'false') v = false;
    S.settings[k] = v; save(); sfx('click'); renderOptions();
  }));
  box.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => { S.settings[r.dataset.r] = +r.value; save(); setVolumes(); });
  $('#opt-reset').onclick = async () => { if (await modal('APAGAR?', 'Isso apaga histórico, conquistas e cenas desbloqueadas.', [['CANCELAR', false], ['APAGAR', true, true]])) { resetAll(); renderOptions(); toast('Progresso apagado.'); } };
}

// ---------- extras ----------
const TABS = [['chars', 'Personagens'], ['anims', 'Animações'], ['cards', 'Cartas'], ['rules', 'Regras'], ['hist', 'Histórico'], ['ach', 'Conquistas']];
function renderExtras(tab) {
  $('#ex-tabs').innerHTML = TABS.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('');
  $('#ex-tabs').querySelectorAll('button').forEach(b => b.onclick = () => { sfx('click'); renderExtras(b.dataset.t); });
  const B = $('#ex-body');
  if (tab === 'chars') B.innerHTML = `<div class="gal">${ROSTER.map(c => c.locked ? `<div class="gcard locked"><img src="${UI.full('miku')}" alt=""><b>???</b><div>Bloqueado</div></div>` :
    `<div class="gcard"><img src="${UI.full(c.id)}" alt=""><b style="color:${c.color}">${esc(c.full)}</b><div style="font-size:12px">${esc(c.title)}</div><div style="font-size:12px;margin-top:4px">${esc(c.personality)}</div><div style="font-size:12px;color:#ffd0f0;margin-top:4px">⚡ ${esc(c.special.name)}</div></div>`).join('')}</div>`;
  if (tab === 'anims') {
    const seen = !!S.secrets.interrompido;
    B.innerHTML = `<h3>Animações especiais</h3>
      <div class="ach ${seen ? '' : 'off'}"><i>🌠</i><div style="flex:1"><b>${seen ? 'O Duelo Interrompido' : '??? (secreta)'}</b><div>${seen ? 'Natsuki crava a carta final contra a Miku... e o céu responde.' : 'Desbloqueie vencendo um duelo muito específico.'}</div></div>${seen ? '<button class="sbtn hot" id="play-secret">ASSISTIR</button>' : ''}</div>
      <div class="ach"><i>🎴</i><div style="flex:1"><b>Apresentações</b><div>Veja a entrada de cada duelista na tela de seleção.</div></div></div>`;
    if (seen) $('#play-secret').onclick = () => { show('match'); match = new Match(stage, UI, 'natsuki', 'miku'); match.demoSecret().then(() => show('extras')); };
  }
  if (tab === 'cards') B.innerHTML = `<h3>Naipes</h3><div class="encyc">${Object.entries(SUIT_POWER).map(([s, p]) => `<div class="e"><img src="${cardURL({ rank: 'A', suit: s })}" alt=""><div><b>${s.toUpperCase()} – ${p.name}</b><div>${esc(p.desc)}</div></div></div>`).join('')}</div>
    <h3 style="margin-top:12px">Efeitos das cartas</h3><div class="encyc">${RANKS.slice().reverse().map(r => `<div class="e"><img src="${cardURL({ rank: r, suit: 'copas' })}" alt=""><div><b>${r} – ${EFFECTS[r].name}</b><div>${esc(EFFECTS[r].desc)}</div></div></div>`).join('')}</div>
    <p>Cada efeito custa 1 carga Chaos (2 por mão). Efeitos nunca alteram manilhas e nunca levam uma carta comum acima do Três.</p>`;
  if (tab === 'rules') B.innerHTML = RULES;
  if (tab === 'hist') B.innerHTML = S.history.length ? `<table><tr><th>Data</th><th>Você</th><th>Adversário</th><th>Placar</th><th>Nível</th></tr>${S.history.slice().reverse().map(h => `<tr><td>${new Date(h.t).toLocaleDateString('pt-BR')}</td><td>${esc(byId(h.me)?.name || h.me)}</td><td>${esc(byId(h.op)?.name || h.op)}</td><td><b>${h.s[0]} × ${h.s[1]}</b> ${h.s[0] > h.s[1] ? '🏆' : ''}</td><td>${esc(h.d)}</td></tr>`).join('')}</table>` : '<p>Nenhuma partida ainda. Bora jogar!</p>';
  if (tab === 'ach') B.innerHTML = ACHIEVEMENTS.map(a => { const got = S.ach[a.id]; return `<div class="ach ${got ? '' : 'off'}"><i>${got ? a.icon : '🔒'}</i><div><b>${got || !a.secret ? esc(a.name) : '???'}</b><div>${esc(got && a.realDesc ? a.realDesc : a.desc)}</div></div></div>`; }).join('');
}
const RULES = `<h3>Truco Paulista – o básico</h3>
<p><b>Baralho:</b> 40 cartas (sem 8, 9 e 10). Cada jogador recebe 3 cartas. Uma carta é virada na mesa: a <b>vira</b>.</p>
<p><b>Força das cartas</b> (da mais forte para a mais fraca): 3, 2, Ás, Rei, Valete, Dama, 7, 6, 5, 4.</p>
<p><b>Manilhas:</b> são as cartas logo acima da vira (vira 7 → manilha Dama; vira 3 → manilha 4). Elas vencem todas as outras, nesta ordem: <b>Paus (Zap)</b> &gt; Copas &gt; Espadas &gt; Ouros.</p>
<p><b>Vazas:</b> cada mão tem até 3 rodadas. Quem vence 2 vazas leva a mão. Empatou a primeira? Quem vencer a segunda leva. Venceu a primeira e empatou a segunda? Leva quem venceu a primeira.</p>
<p><b>Truco:</b> na sua vez você pode pedir TRUCO (a mão passa a valer 3). O adversário aceita, corre (você ganha o valor anterior) ou aumenta para SEIS, depois NOVE e DOZE.</p>
<p><b>Mão de onze:</b> quem chega a 11 pontos vê as cartas e decide se joga (a mão vale 3) ou corre (o adversário ganha 1). Não se pede truco na mão de onze.</p>
<p><b>Partida:</b> vence quem fizer 12 pontos.</p>
<h3>Camada Chaos</h3>
<p>Ao jogar uma carta você pode ativar o efeito dela gastando 1 carga (2 por mão). O naipe da carta acrescenta sua habilidade: Paus = Caos, Copas = Proteção, Espadas = Precisão, Ouros = Aposta. Os efeitos criam reviravoltas, mas nunca garantem vitória: manilhas não são afetadas.</p>`;

// ---------- boot ----------
async function boot() {
  stage = new Stage($('#gl'));
  let last = performance.now();
  const loop = now => { requestAnimationFrame(loop); try { tick(now); } catch (e) { console.error(e); } };
  const tick = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; stepTweens(dt);
    if (current === 'title' || current === 'select' || current === 'options' || current === 'extras' || current === 'load') { titleT += dt; const a = Math.sin(titleT * 0.25) * 0.5; stage.camPos.set(Math.sin(a) * 2.2, 1.05, -1.1 + Math.cos(a) * 2.2); stage.camTgt.set(0, 0.85, -1.05); } stage.update(dt * TIME.slow); if (stage.sky) stage.render(); };
  requestAnimationFrame(loop);
  try {
    await stage.load(p => { $('#load-bar').style.width = (p * 100).toFixed(0) + '%'; $('#load-txt').textContent = `Carregando duelistas… ${(p * 100).toFixed(0)}%`; });
  } catch (e) { console.error(e); $('#load-txt').textContent = 'Erro ao carregar: ' + e.message; return; }
  show('title');
}
boot();
export { stage };
