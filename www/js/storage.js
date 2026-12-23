// Configurações, histórico e conquistas (localStorage, com tolerância a falhas).
const KEY = 'trucochaos.v1';
const DEF = {
  settings: { music: 0.6, sfx: 0.8, anim: 'full', difficulty: 'normal', controls: 'confirm', chaos: true, vibrate: true },
  history: [], ach: {}, counters: { effects: 0, wins: 0 }, winsWith: {}, secrets: {},
};
let data;
try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { data = {}; }
data = { ...structuredClone(DEF), ...data, settings: { ...DEF.settings, ...(data.settings || {}) } };
export const S = data;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { } }
export function resetAll() { data = structuredClone(DEF); Object.assign(S, data); save(); }

export const ACHIEVEMENTS = [
  { id: 'primeira', icon: '🏆', name: 'Primeiro Duelo', desc: 'Vença sua primeira partida.' },
  { id: 'zap', icon: '♣', name: 'Poder do Zap', desc: 'Vença uma vaza com o Zap.' },
  { id: 'fraca', icon: '🔄', name: 'Mundo Invertido', desc: 'Vença uma vaza com Inversão.' },
  { id: 'tudo', icon: '🎲', name: 'Tudo ou Nada', desc: 'Vença uma vaza usando o Tudo ou Nada.' },
  { id: 'doze', icon: '🔥', name: 'Doze!', desc: 'Vença uma mão valendo 12.' },
  { id: 'lavada', icon: '💥', name: 'Lavada', desc: 'Vença uma partida por 12 a 0.' },
  { id: 'caos', icon: '⚡', name: 'Mestre do Caos', desc: 'Ative 10 efeitos Chaos.' },
  { id: 'dificil', icon: '😈', name: 'Sem Piedade', desc: 'Vença no Difícil.' },
  { id: 'todas', icon: '⭐', name: 'Elenco Completo', desc: 'Vença com os 3 personagens.' },
  { id: 'interrompido', icon: '🌠', name: 'O Duelo Interrompido', desc: '???' , secret: true, realDesc: 'Assista à queda mais inesperada da história do truco.' },
];
export function unlock(id) {
  if (S.ach[id]) return false;
  S.ach[id] = Date.now(); save(); return ACHIEVEMENTS.find(a => a.id === id);
}
