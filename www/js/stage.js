// Mundo 3D: arena, mesa, personagens com poses, cartas 3D e efeitos visuais.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { paintCard } from './cardart.js';
import { tween, wait, ease, TIME } from './tween.js';
import { MODEL_URL } from './config.js';

export const TABLE_Y = 0.62;
export const SLOT = { me: k => new THREE.Vector3(-0.2 + 0.2 * k, TABLE_Y + 0.003 + k * 0.001, -0.04), op: k => new THREE.Vector3(-0.2 + 0.2 * k, TABLE_Y + 0.003 + k * 0.001, -0.26) };
export const FP_CAM = { pos: new THREE.Vector3(0, 1.06, 0.70), tgt: new THREE.Vector3(0, 0.75, -0.32) };
const CARD_W = 0.1, CARD_H = 0.14;
const SUIT_COL = { paus: 0x7cff4a, copas: 0xff4f9a, espadas: 0x4fc8ff, ouros: 0xffc93c };

export class Stage {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.02, 60);
    this.camPos = FP_CAM.pos.clone(); this.camTgt = FP_CAM.tgt.clone(); this.camRoll = 0; this.shakeAmt = 0; this.fovT = 60;
    this.chars = {}; this.fx = []; this.tableCards = []; this.clock = 0; this.fans = {};
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h;
    this.cam.fov = this.fovT * (w / h < 1.5 ? 1.12 : 1); this.cam.updateProjectionMatrix();
  }

  // ---------- carregamento ----------
  async load(onProgress) {
    this.poses = await (await fetch('assets/poses.json')).json();
    const files = ['natsuki', 'miku', 'trixie']; const sizes = {}; const got = {};
    const report = () => { const a = Object.values(got).reduce((x, y) => x + y, 0); const b = Object.values(sizes).reduce((x, y) => x + y, 0) || 1; onProgress && onProgress(a / b); };
    const bufs = await Promise.all(files.map(async f => {
      const res = await fetch(MODEL_URL(f)); sizes[f] = +res.headers.get('Content-Length') || 1e6; got[f] = 0;
      if (!res.body || !res.body.getReader) { const b = await res.arrayBuffer(); got[f] = sizes[f]; report(); return b; }
      const rd = res.body.getReader(); const parts = []; let n = 0;
      for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[f] = n; report(); }
      const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
    }));
    const loader = new GLTFLoader();
    const grad = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
    for (let i = 0; i < files.length; i++) {
      const gltf = await new Promise((res, rej) => loader.parse(bufs[i], '', res, rej));
      this.setupChar(files[i], gltf.scene, grad);
    }
    this.buildArena();
  }
  setupChar(id, model, grad) {
    const P = this.poses[id];
    const root = new THREE.Group(); root.name = id; const holder = new THREE.Group(); holder.scale.setScalar(P.scale);
    holder.add(model); root.add(holder); root.visible = false; this.scene.add(root);
    model.traverse(o => {
      if (o.isMesh) {
        const m = o.material; const mat = new THREE.MeshToonMaterial({ map: m.map || null, color: m.map ? 0xffffff : m.color, gradientMap: grad, side: THREE.DoubleSide, alphaTest: m.alphaTest || (m.transparent ? 0.5 : 0), transparent: false });
        if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
        o.material = mat; o.frustumCulled = false;
      }
    });
    const nodes = new Map(); model.traverse(o => nodes.set(o.name, o));
    const san = n => THREE.PropertyBinding.sanitizeNodeName(n);
    const bones = P.bones.map(n => ({ name: n, obj: nodes.get(san(n)) || nodes.get(n) })).filter(b => b.obj);
    bones.forEach(b => b.rest = b.obj.quaternion.clone());
    const faceTex = {};
    this.chars[id] = { id, root, model, bones, P, pose: 'stand', blend: 6, grip: new THREE.Vector3(), head: new THREE.Vector3(), seat: null, faceTex };
    if (id === 'natsuki') this.prepNatsukiFaces(this.chars[id]);
    this.applyPoseNow(id, 'stand');
  }
  prepNatsukiFaces(ch) {
    let head = null; ch.model.traverse(o => { if (o.isMesh && o.material.map && !head && o.name.includes('7')) head = o; });
    if (!head) ch.model.traverse(o => { if (o.isMesh && o.material.map && !head) head = o; });
    if (!head) return; const img = head.material.map.image; ch.headMesh = head;
    const mk = draw => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); draw && draw(g); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; };
    const s = img.width / 256;
    ch.faceTex.normal = head.material.map;
    ch.faceTex.grin = mk(g => g.drawImage(img, 49 * s, 183 * s, 58 * s, 66 * s, 0, 0, 58 * s, 66 * s));
    ch.faceTex.angry = mk(g => { g.strokeStyle = '#342860'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(5 * s, 21 * s); g.lineTo(23 * s, 28 * s); g.moveTo(35 * s, 28 * s); g.lineTo(53 * s, 21 * s); g.stroke(); });
    ch.faceTex.shock = mk(g => { g.fillStyle = '#783c46'; g.beginPath(); g.ellipse(29 * s, 55.5 * s, 4 * s, 4.5 * s, 0, 0, 7); g.fill(); });
  }
  face(id, name) { const ch = this.chars[id]; if (ch && ch.headMesh && ch.faceTex[name]) { ch.headMesh.material.map = ch.faceTex[name]; ch.headMesh.material.needsUpdate = true; } }

  // ---------- poses ----------
  poseData(id, name) { const P = this.chars[id].P.poses; return P[name] || P.stand; }
  setPose(id, name, blend = 6) { const ch = this.chars[id]; if (!ch) return; ch.pose = name; ch.blend = blend; }
  applyPoseNow(id, name) {
    const ch = this.chars[id]; ch.pose = name; const pd = this.poseData(id, name);
    for (const b of ch.bones) { const q = pd.q[b.name]; b.obj.quaternion.copy(q ? new THREE.Quaternion(...q) : b.rest); }
    if (pd.gripL) ch.grip.fromArray(pd.gripL); if (pd.head) ch.head.fromArray(pd.head);
  }
  place(id, where) {
    const ch = this.chars[id]; if (!ch) return; ch.seat = where; const P = ch.P;
    if (!where) { ch.root.visible = false; return; }
    ch.root.visible = true; ch.root.rotation.set(0, 0, 0);
    if (where === 'op') { ch.root.position.set(0, P.drop, P.seatZ); ch.root.rotation.y = 0; }
    else if (where === 'me') { ch.root.position.set(0, P.drop, -P.seatZ); ch.root.rotation.y = Math.PI; }
    else if (where.stand) { ch.root.position.copy(where.stand); ch.root.rotation.y = where.yaw || 0; }
  }
  headWorld(id) { const ch = this.chars[id]; return ch.root.localToWorld(ch.head.clone()); }

  // ---------- arena ----------
  buildArena() {
    const S = this.scene;
    S.add(new THREE.HemisphereLight(0xffe6f4, 0x4a2a8a, 1.6));
    const key = new THREE.DirectionalLight(0xfff2e0, 2.2); key.position.set(-1.5, 3, 2); S.add(key);
    this.rimA = new THREE.PointLight(0xff4fb0, 3, 4); this.rimA.position.set(-1.2, 1.4, -1.4); S.add(this.rimA);
    this.rimB = new THREE.PointLight(0x3ff0ff, 3, 4); this.rimB.position.set(1.2, 1.4, -1.4); S.add(this.rimB);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 6); this.flashLight.position.set(0, 1, 0); S.add(this.flashLight);
    // céu
    const sky = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vp; uniform float t; void main(){ float y = vp.y; vec3 top = vec3(0.02,0.01,0.06); vec3 hor = vec3(0.25,0.08,0.38); vec3 c = mix(hor, top, smoothstep(-0.1,0.6,y)); c += vec3(0.5,0.15,0.6)*pow(max(0.0,1.0-abs(y*4.0)),3.0)*0.35; float s = fract(sin(dot(floor(vp.xz*120.0), vec2(12.9898,78.233)))*43758.5453); c += step(0.997, s)*step(0.1,y)*0.7; gl_FragColor = vec4(c,1.0); }'
    })); S.add(sky); this.sky = sky;
    // chão + círculo mágico
    const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshLambertMaterial({ color: 0x1c1230 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const circ = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), new THREE.MeshBasicMaterial({ map: this.magicCircle(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    circ.rotation.x = -Math.PI / 2; circ.position.y = 0.005; S.add(circ); this.circle = circ;
    // mesa
    const stone = new THREE.MeshLambertMaterial({ color: 0x2c2442 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.72), [stone, stone, new THREE.MeshLambertMaterial({ map: this.tableTex() }), stone, stone, stone]);
    top.position.y = TABLE_Y - 0.025; S.add(top);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.22, TABLE_Y - 0.05, 0.22), stone); ped.position.y = (TABLE_Y - 0.05) / 2; S.add(ped);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.4), stone); base.position.y = 0.02; S.add(base);
    this.table = [top, ped, base];
    // cadeiras
    const chairM = new THREE.MeshLambertMaterial({ color: 0x3c285a }); this.chairs = [];
    for (const sz of [-1, 1]) {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.42), chairM); seat.position.set(0, 0.37, 0.02 * sz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.05, 0.06), chairM); back.position.set(0, 0.85, 0.23 * sz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), chairM); leg.position.set(0, 0.17, 0);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.03, 0.065), new THREE.MeshBasicMaterial({ color: sz < 0 ? 0x3ff0ff : 0xff4fb0 })); trim.position.set(0, 1.37, 0.23 * sz);
      g.add(seat, back, leg, trim); g.position.z = 0.74 * sz; S.add(g); this.chairs.push(g);
    }
    // baralho + vira
    this.deck = new THREE.Mesh(new THREE.BoxGeometry(CARD_W, 0.025, CARD_H), [stone, stone, new THREE.MeshBasicMaterial({ map: this.cardTex(null) }), stone, stone, stone]);
    this.deck.position.set(0.36, TABLE_Y + 0.0125, -0.12); this.deck.rotation.y = 0.15; S.add(this.deck);
    this.viraCard = this.makeCard(null); this.viraCard.position.set(0.33, TABLE_Y + 0.002, -0.1); this.viraCard.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.2); S.add(this.viraCard);
    // partículas no ar
    const n = 220, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 6; pos[i * 3 + 1] = Math.random() * 3; pos[i * 3 + 2] = (Math.random() - .5) * 6; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xb48cff, size: 0.025, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); S.add(this.motes);
    this.sprite = this.dotTex();
    this.arenaState = this.table.concat(this.chairs, [this.deck, this.viraCard]).map(o => ({ o, p: o.position.clone(), q: o.quaternion.clone() }));
  }
  restoreArena() { for (const s of this.arenaState) { s.o.position.copy(s.p); s.o.quaternion.copy(s.q); s.o.visible = true; } this.clearTable(); }
  magicCircle() {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); const C = 512;
    g.shadowBlur = 18; g.lineCap = 'round';
    const ring = (r, w, col) => { g.strokeStyle = col; g.shadowColor = col; g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke(); };
    ring(500, 10, '#9a5cff'); ring(470, 4, '#3ff0ff'); ring(360, 6, '#9a5cff'); ring(330, 3, '#3ff0ff'); ring(150, 5, '#3ff0ff');
    g.strokeStyle = '#3ff0ff'; g.lineWidth = 4;
    for (let k = 0; k < 64; k++) { const a = k / 64 * 6.283, x = C + 415 * Math.cos(a), y = C + 415 * Math.sin(a); for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 28, y + (Math.random() - .5) * 28); g.stroke(); } }
    g.strokeStyle = '#9a5cff'; g.lineWidth = 6;
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let j = 0; j <= 3; j++) { const a = Math.PI / 2 + k * Math.PI / 3 + j * 2 * Math.PI / 3; const x = C + 330 * Math.cos(a), y = C + 330 * Math.sin(a); j ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  tableTex() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 820; const g = c.getContext('2d');
    g.fillStyle = '#1c1630'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 900; i++) { const v = 26 + Math.random() * 18 | 0; g.fillStyle = `rgb(${v},${v - 4},${v + 14})`; g.beginPath(); g.ellipse(Math.random() * 1024, Math.random() * 820, 2 + Math.random() * 14, 2 + Math.random() * 9, 0, 0, 7); g.fill(); }
    g.lineWidth = 8; g.strokeStyle = '#7a5ae0'; g.strokeRect(12, 12, 1000, 796);
    g.lineWidth = 4; g.beginPath(); g.moveTo(20, 410); g.lineTo(1004, 410); g.stroke();
    g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.strokeStyle = '#3ff0ff'; g.strokeRect(225 + k * 228 - 60, 410 - 290, 120, 160); g.strokeStyle = '#ff4fb0'; g.strokeRect(225 + k * 228 - 60, 410 + 40, 120, 160); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  dotTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, '#fffa'); gr.addColorStop(1, '#fff0'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

  // ---------- cartas 3D ----------
  cardTex(card, opts) { const key = card ? card.rank + card.suit + (opts && opts.manilha ? 'm' : '') : 'back'; this._tex = this._tex || {}; if (!this._tex[key]) { const t = new THREE.CanvasTexture(paintCard(card, opts)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this._tex[key] = t; } return this._tex[key]; }
  makeCard(card, opts) {
    const g = new THREE.Group(); const geo = new THREE.PlaneGeometry(CARD_W, CARD_H);
    const front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.cardTex(card, opts), transparent: true, alphaTest: 0.5 }));
    const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.cardTex(null), transparent: true, alphaTest: 0.5 })); back.rotation.y = Math.PI; back.position.z = -0.0005;
    g.add(front, back); g.userData = { card, front }; return g;
  }
  setCardFace(g, card, opts) { g.userData.front.material.map = this.cardTex(card, opts); g.userData.front.material.needsUpdate = true; g.userData.card = card; }
  setVira(card) { this.setCardFace(this.viraCard, card); }
  clearTable() { for (const c of this.tableCards) this.scene.remove(c); this.tableCards = []; }
  /** leque de cartas (costas para quem olha de frente) na mão esquerda do personagem */
  setFan(id, n) {
    let f = this.fans[id]; if (!f) { f = this.fans[id] = { group: new THREE.Group(), cards: [] }; this.scene.add(f.group); }
    while (f.cards.length < n) { const c = this.makeCard(null); f.group.add(c); f.cards.push(c); }
    while (f.cards.length > n) f.group.remove(f.cards.pop());
    f.n = n;
  }
  updateFan(id) {
    const f = this.fans[id], ch = this.chars[id]; if (!f || !ch) return;
    f.group.visible = ch.root.visible && ch.seat && !ch.seat.stand && f.n > 0;
    if (!f.group.visible) return;
    const pd = this.poseData(id, ch.pose); const n = new THREE.Vector3().fromArray(pd.fanN || [0, .35, -1]).normalize();
    const grip = ch.root.localToWorld(ch.grip.clone()); grip.y -= 0.2; grip.add(new THREE.Vector3(0, 0, 0.06).applyAxisAngle(new THREE.Vector3(0, 1, 0), ch.root.rotation.y));
    const nw = n.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ch.root.rotation.y);
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), nw, new THREE.Vector3(0, 1, 0));
    f.group.position.copy(grip); f.group.quaternion.setFromRotationMatrix(m); f.group.rotateY(Math.PI);
    f.cards.forEach((c, k) => { const a = (k - (f.n - 1) / 2) * 0.24; c.position.set(Math.sin(a) * 0.05, Math.cos(a) * 0.05, -0.002 * k); c.rotation.set(0, Math.PI, -a); });
  }
  fanWorld(id) { const f = this.fans[id]; return f && f.cards.length ? f.cards[f.cards.length - 1].getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 0.9, -0.5); }

  /** anima uma carta de 'from' até a posição na mesa; devolve o objeto */
  async throwCard(card, from, to, opts = {}) {
    const c = this.makeCard(card, opts.face); this.scene.add(c); this.tableCards.push(c);
    const dur = (opts.dur || 0.45); const spin = opts.spin ?? 1;
    const start = from.clone(); const ctrl = start.clone().lerp(to, 0.5); ctrl.y += opts.arc ?? 0.18;
    const qEnd = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, (Math.random() - .5) * 0.25));
    const qStart = opts.fromQ || new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, 0));
    await tween(dur, k => {
      const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, d = k * k;
      c.position.set(start.x * a + ctrl.x * b + to.x * d, start.y * a + ctrl.y * b + to.y * d, start.z * a + ctrl.z * b + to.z * d);
      c.quaternion.slerpQuaternions(qStart, qEnd, Math.min(1, k * 1.4));
      c.rotateZ(spin * (1 - k) * 6.283);
    }, ease.in);
    return c;
  }

  // ---------- câmera ----------
  async moveCam(pos, tgt, dur = 0.6, e = ease.inOut, roll = 0) {
    const p0 = this.camPos.clone(), t0 = this.camTgt.clone(), r0 = this.camRoll;
    await tween(dur, k => { this.camPos.lerpVectors(p0, pos, k); this.camTgt.lerpVectors(t0, tgt, k); this.camRoll = r0 + (roll - r0) * k; }, e);
  }
  camHome(dur = 0.6) { return this.moveCam(FP_CAM.pos, FP_CAM.tgt, dur); }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }

  // ---------- efeitos ----------
  burst(pos, color, n = 60, speed = 1.2, size = 0.04, life = 0.9, up = 0.6) {
    const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3); const v = [];
    for (let i = 0; i < n; i++) { p.set([pos.x, pos.y, pos.z], i * 3); const d = new THREE.Vector3(Math.random() - .5, Math.random() * up, Math.random() - .5).normalize().multiplyScalar(speed * (0.3 + Math.random())); v.push(d); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ color, size, map: this.sprite, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(g, m); this.scene.add(pts); let t = 0;
    this.fx.push(dt => { t += dt; const a = g.attributes.position.array; for (let i = 0; i < n; i++) { v[i].y -= dt * 1.5; a[i * 3] += v[i].x * dt; a[i * 3 + 1] += v[i].y * dt; a[i * 3 + 2] += v[i].z * dt; } g.attributes.position.needsUpdate = true; m.opacity = Math.max(0, 1 - t / life); if (t > life) { this.scene.remove(pts); g.dispose(); return false; } return true; });
  }
  ring(pos, color, maxR = 0.6, life = 0.6) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
    const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), m); r.rotation.x = -Math.PI / 2; r.position.copy(pos); r.position.y += 0.01; this.scene.add(r); let t = 0;
    this.fx.push(dt => { t += dt; const k = t / life; r.scale.setScalar(0.02 + maxR * (1 - (1 - k) ** 3)); m.opacity = Math.max(0, 1 - k); if (k >= 1) { this.scene.remove(r); return false; } return true; });
  }
  pillar(pos, color, life = 1.2, h = 2.2) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, h, 24, 1, true), m); c.position.copy(pos); c.position.y += h / 2; this.scene.add(c); let t = 0;
    this.fx.push(dt => { t += dt; const k = t / life; c.scale.set(1 + k * 0.6, Math.min(1, k * 5), 1 + k * 0.6); m.opacity = 0.7 * Math.max(0, 1 - k); c.rotation.y += dt * 4; if (k >= 1) { this.scene.remove(c); return false; } return true; });
  }
  shield(pos, color) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const m2 = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false });
    const geo = new THREE.IcosahedronGeometry(0.16, 1); const s = new THREE.Mesh(geo, m); const s2 = new THREE.Mesh(geo, m2); s.add(s2); s.position.copy(pos); s.position.y += 0.02; this.scene.add(s); let t = 0;
    this.fx.push(dt => { t += dt; const k = t / 1.4; s.scale.setScalar(Math.min(1, k * 4) * (1 + 0.05 * Math.sin(t * 20))); s.rotation.y += dt * 1.5; m.opacity = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4); m2.opacity = m.opacity * 0.2; if (k >= 1) { this.scene.remove(s); return false; } return true; });
  }
  slash(pos, color) {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.MeshBasicMaterial({ color: k === 1 ? 0xffffff : color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.018), m); p.position.copy(pos); p.position.y += 0.08 + k * 0.03; p.rotation.set(-0.6, 0.4 * (k - 1), (k - 1) * 0.7 + 0.5); this.scene.add(p); let t = -k * 0.05;
      this.fx.push(dt => { t += dt; const q = Math.max(0, t) / 0.45; p.scale.x = Math.min(1, q * 4); m.opacity = Math.max(0, 1 - q); if (q >= 1) { this.scene.remove(p); return false; } return true; });
    }
  }
  coins(pos, n = 26) {
    const geo = new THREE.CylinderGeometry(0.018, 0.018, 0.004, 14); const mat = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.9, roughness: 0.25, emissive: 0x553300 });
    const list = []; for (let i = 0; i < n; i++) { const c = new THREE.Mesh(geo, mat); c.position.copy(pos); this.scene.add(c); list.push({ c, v: new THREE.Vector3((Math.random() - .5) * 1.2, 1 + Math.random() * 1.4, (Math.random() - .5) * 1.2), w: new THREE.Vector3(Math.random() * 20, Math.random() * 20, 0) }); }
    let t = 0;
    this.fx.push(dt => { t += dt; for (const o of list) { o.v.y -= 4 * dt; o.c.position.addScaledVector(o.v, dt); if (o.c.position.y < TABLE_Y + 0.004 && o.v.y < 0) { o.c.position.y = TABLE_Y + 0.004; o.v.multiplyScalar(0.35); o.v.y = -o.v.y * 0.6; } o.c.rotation.x += o.w.x * dt; o.c.rotation.y += o.w.y * dt; } if (t > 2.2) { for (const o of list) this.scene.remove(o.c); return false; } return true; });
  }
  glowCard(cardObj, color, life = 1.2) {
    const m = new THREE.MeshBasicMaterial({ color, map: this.sprite, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W * 2.4, CARD_H * 2.2), m); s.position.z = -0.001; cardObj.add(s); let t = 0;
    this.fx.push(dt => { t += dt; m.opacity = Math.max(0, 1 - t / life) * (0.8 + 0.2 * Math.sin(t * 20)); if (t > life) { cardObj.remove(s); return false; } return true; });
  }
  flashLightPulse(color, power = 6, life = 0.4) { this.flashLight.color.setHex(color); let t = 0; this.fx.push(dt => { t += dt; this.flashLight.intensity = power * Math.max(0, 1 - t / life); return t < life; }); }
  /** efeito visual de acordo com o naipe; intensity 0 (simples) .. 2 (manilha + efeito) */
  suitFX(suit, pos, intensity = 1) {
    const col = SUIT_COL[suit];
    if (intensity <= 0) { this.burst(pos, 0xd8c8ff, 14, 0.5, 0.02, 0.4, 0.4); return; }
    this.ring(pos, col, 0.5 * intensity, 0.6); this.flashLightPulse(col, 4 * intensity);
    if (suit === 'paus') { this.burst(pos, col, 70 * intensity, 1.4, 0.045); this.burst(pos, 0xb06cff, 40 * intensity, 1.0, 0.05); this.shake(0.02 * intensity); }
    if (suit === 'copas') { this.shield(pos, col); this.burst(pos, col, 30 * intensity, 0.6, 0.035); }
    if (suit === 'espadas') { this.slash(pos, col); this.burst(pos, col, 30 * intensity, 1.6, 0.03, 0.5, 0.2); }
    if (suit === 'ouros') { this.coins(pos, Math.round(14 * intensity)); this.burst(pos, col, 30 * intensity, 0.8, 0.04); }
    if (intensity >= 2) this.pillar(pos, col);
  }
  // explosão gigante
  explosion(center) {
    const tex = this.fireTex(); const sprites = [];
    for (let i = 0; i < 26; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color().setHSL(0.05 + Math.random() * 0.07, 1, 0.55 + Math.random() * 0.2), transparent: true, blending: i < 12 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false });
      const s = new THREE.Sprite(m); s.position.copy(center); this.scene.add(s);
      sprites.push({ s, m, d: new THREE.Vector3(Math.random() - .5, Math.random() * 0.8, Math.random() - .5).normalize().multiplyScalar(0.4 + Math.random() * 1.6), size: 0.35 + Math.random() * 0.9, delay: Math.random() * 0.25, smoke: i >= 18 });
    }
    let t = 0; this.flashLightPulse(0xffaa44, 30, 2.5); this.shake(0.12);
    this.fx.push(dt => {
      t += dt;
      for (const o of sprites) {
        const k = Math.max(0, t - o.delay); const g = 1 - Math.exp(-k * 2.5);
        o.s.position.copy(center).addScaledVector(o.d, g * 1.6); o.s.position.y += k * 0.3;
        o.s.scale.setScalar(o.size * (0.2 + g * 2.6));
        if (o.smoke) o.m.color.setRGB(0.18, 0.1, 0.12); else o.m.color.offsetHSL(0, 0, -dt * 0.12);
        o.m.opacity = Math.min(1, k * 6) * Math.max(0, 1 - k / 3.2); o.s.material.rotation += dt * (o.smoke ? 0.3 : 1);
      }
      if (t > 3.5) { sprites.forEach(o => this.scene.remove(o.s)); return false; } return true;
    });
    this.burst(center, 0xffd27a, 160, 3.5, 0.06, 2.0, 1.0);
  }
  fireTex() {
    if (this._fire) return this._fire; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 40; i++) { const x = 64 + (Math.random() - .5) * 50, y = 64 + (Math.random() - .5) * 50, r = 14 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    this._fire = new THREE.CanvasTexture(c); return this._fire;
  }

  // ---------- loop ----------
  update(dt) {
    if (!this.motes) return;
    this.clock += dt; const k = 1 - Math.exp(-dt * 6);
    for (const ch of Object.values(this.chars)) {
      if (!ch.root.visible) continue;
      const pd = this.poseData(ch.id, ch.pose); const kk = 1 - Math.exp(-dt * ch.blend);
      for (const b of ch.bones) { const q = pd.q[b.name]; b.obj.quaternion.slerp(q ? tmpQ.set(...q) : b.rest, kk); }
      if (pd.gripL) ch.grip.lerp(tmpV.fromArray(pd.gripL), kk); if (pd.head) ch.head.lerp(tmpV.fromArray(pd.head), kk);
      ch.root.position.y += Math.sin(this.clock * 2 + ch.id.length) * 0.0002;
    }
    for (const id in this.fans) this.updateFan(id);
    this.fx = this.fx.filter(f => f(dt));
    this.motes.rotation.y += dt * 0.03; const mp = this.motes.geometry.attributes.position.array;
    for (let i = 1; i < mp.length; i += 3) { mp[i] += dt * 0.08; if (mp[i] > 3) mp[i] = 0; } this.motes.geometry.attributes.position.needsUpdate = true;
    if (this.circle) this.circle.material.opacity = 0.75 + 0.25 * Math.sin(this.clock * 2.5);
    // câmera
    this.cam.position.copy(this.camPos); this.cam.up.set(Math.sin(this.camRoll), Math.cos(this.camRoll), 0); this.cam.lookAt(this.camTgt);
    if (this.shakeAmt > 0.0005) { this.cam.position.x += (Math.random() - .5) * this.shakeAmt; this.cam.position.y += (Math.random() - .5) * this.shakeAmt; this.shakeAmt *= Math.exp(-dt * 7); }
    this.cam.position.x += Math.sin(this.clock * 0.7) * 0.004; this.cam.position.y += Math.sin(this.clock * 0.9) * 0.003;
  }
  render() { this.r.render(this.scene, this.cam); }
  project(v) { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, z: p.z }; }
}
const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3();
export { THREE, SUIT_COL };
