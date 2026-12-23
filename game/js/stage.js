// The 3D stage shared by Hot Tiles and Bumper Bash: camera, heroes, shoving, bits and pieces.
import * as THREE from 'three';
import { POSES, HEROES, WORDS } from './data.js';
import { clamp, rnd, sfx, $ } from './core.js';
export { THREE };

const load = src => new Promise((ok, no) => new THREE.TextureLoader().load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, no));
export const tex = {};
export async function loadTextures() { [tex.heroes] = await Promise.all([load('assets/heroes.webp'), ...WORDS.map(loadPicture)]); }
// The unit's own pictures, straight from the app.
const loadPicture = w => w.label ? null : new Promise(ok => { const im = new Image(); im.onload = () => { w.im = im; ok(); }; im.onerror = ok; im.src = w.img; });

let renderer, W = 1, H = 1, fitArgs = null, shake = 0;
export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb08a78, 2.1));
const sunLight = new THREE.DirectionalLight(0xfff2d8, 2.2); sunLight.position.set(-6, 14, 7); scene.add(sunLight);
export const world = new THREE.Group(); scene.add(world);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initStage() {
  renderer = new THREE.WebGLRenderer({ canvas: $('#c'), alpha: true, antialias: true, powerPreference: 'high-performance' });
  addEventListener('resize', resize); resize();
}
export function resize() {
  W = innerWidth; H = innerHeight; if (!W || !H) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W * H > 1.6e6 ? 1.25 : 2)); renderer.setSize(W, H, false); if (fitArgs) fit(...fitArgs);
}
// Puts a disc of radius R (and depth `deep`) between `top` and `bottom` pixels of free space.
const base = new THREE.Vector3(); let shift = 0;
export function fit(R, top, bottom, tall = 1.9, deep = R) {
  fitArgs = [R, top, bottom, tall, deep]; cam.aspect = W / H; const dir = new THREE.Vector3(0, 1.28, 1).normalize(), v = new THREE.Vector3(); cam.clearViewOffset();
  for (let d = 9; d < 90; d += .4) {
    cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let x = 0, lo = 9, hi = -9;
    for (let a = 0; a < 24; a++) for (const y of [-.6, tall]) { v.set(Math.cos(a / 12 * Math.PI) * R, y, Math.sin(a / 12 * Math.PI) * deep).project(cam); x = Math.max(x, Math.abs(v.x)); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
    if (x < .97 && (hi - lo) / 2 * H <= H - top - bottom) { const mid = (1 - (hi + lo) / 2) / 2 * H, want = top + (H - top - bottom) / 2; shift = mid - want; break; }
  }
  cam.setViewOffset(W, H, 0, shift, W, H); base.copy(cam.position);
}
export const shakeBy = v => { if (!reduced) shake = Math.min(.5, shake + v); };
export function render(dt) {
  shake = Math.max(0, shake - dt * 1.3); cam.position.set(base.x + rnd(-1, 1) * shake * .5, base.y + rnd(-1, 1) * shake * .5, base.z); renderer.render(scene, cam);
}
export function toScreen(x, y, z) { const v = new THREE.Vector3(x, y, z); world.localToWorld(v); v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

/* ---------- floating words on top of the 3D ---------- */
export function pop(x, y, z, text, cls = '') {
  const [l, t] = toScreen(x, y, z), d = document.createElement('div'); d.className = 'pop ' + cls; d.textContent = text; d.style.left = clamp(l, 50, W - 50) + 'px'; d.style.top = clamp(t, 90, H - 30) + 'px';
  $('#fx').append(d); setTimeout(() => d.remove(), 1100);
}

/* ---------- bits: small cubes for splashes, sparks and confetti ---------- */
const MAX = 260, bits = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MAX); cubes.frustumCulled = false; cubes.count = 0; scene.add(cubes);
export function burst(x, y, z, colors, n = 14, power = 5, up = 6, size = .2) {
  for (let i = 0; i < n && bits.length < MAX; i++) { const a = rnd(0, 6.3), p = rnd(.3, 1) * power; bits.push({ x, y, z, vx: Math.cos(a) * p, vy: rnd(.4, 1) * up, vz: Math.sin(a) * p, s: rnd(.5, 1) * size, life: rnd(.5, 1.1), r: rnd(0, 6), c: new THREE.Color(colors[i % colors.length]) }); }
}
function tickBits(dt) {
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits.splice(i, 1); continue; } b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += dt * 7; }
  bits.forEach((b, i) => { const s = b.s * Math.min(1, b.life * 3); cubes.setMatrixAt(i, M.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.r, b.r * .7, 0)), S.set(s, s, s))); cubes.setColorAt(i, b.c); });
  cubes.count = bits.length; cubes.instanceMatrix.needsUpdate = true; if (cubes.instanceColor) cubes.instanceColor.needsUpdate = true;
}

/* ---------- small drawn textures ---------- */
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const shadowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(20,10,40,.55)'); r.addColorStop(1, 'rgba(20,10,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const ringTex = canvasTex(128, 128, (g) => { g.lineWidth = 13; g.strokeStyle = '#fff'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); });
const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
const card = (g) => { g.fillStyle = 'rgba(255,255,255,.01)'; g.fillRect(0, 0, 256, 256); g.beginPath(); g.roundRect ? g.roundRect(4, 4, 248, 248, 56) : g.rect(4, 4, 248, 248); g.fillStyle = '#fff'; g.fill(); g.clip(); };
const lines = (g, text, size) => { const parts = text.split(' ').reduce((a, p) => { const l = a[a.length - 1]; if (l !== undefined && (l + p).length < 8) a[a.length - 1] = l + ' ' + p; else a.push(p); return a; }, []); let s = size; do { s -= 3; g.font = `700 ${s}px Andika, sans-serif`; } while (s > 16 && (Math.max(...parts.map(p => g.measureText(p).width)) > 222 || parts.length * s * 1.08 > 226)); g.textAlign = 'center'; g.textBaseline = 'middle'; parts.forEach((p, i) => g.fillText(p, 128, 134 + (i - (parts.length - 1) / 2) * s * 1.08)); };
// A word as a picture (numbers are drawn as numbers), or written out.
export const wordPicture = i => canvasTex(256, 256, g => {
  const w = WORDS[i]; card(g); if (!w.im) { g.fillStyle = w.color || '#1d1440'; lines(g, w.label || w.text, w.label ? 150 : 90); return; }
  const k = Math.min(248 / w.im.width, 248 / w.im.height), x = w.im.width * k, y = w.im.height * k; g.drawImage(w.im, 128 - x / 2, 128 - y / 2, x, y);
});
export const wordLabel = t => canvasTex(256, 256, g => { card(g); g.fillStyle = '#1d1440'; lines(g, t, t === '?' ? 200 : 90); });

/* ---------- heroes ---------- */
export class Hero {
  constructor(who, human) {
    Object.assign(this, { who, human, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, big: 1, face: 1, dx: 0, dz: 1, knock: 0, dash: 0, cool: 0, stun: 0, fast: 0, freeze: 0, state: 'ok', pose: 'stand', hold: 0, t: rnd(0, 6), hearts: 3, score: 0, right: 0, lastHit: null, hitAt: -9, squash: 0 });
    const t = this.tex = tex.heroes.clone(); t.repeat.set(1 / 12, 1 / 4);
    this.spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: .04 })); this.spr.center.set(.5, .06);
    this.shadow = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    this.ring = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: ringTex, color: HEROES[who].color, transparent: true, depthWrite: false }));
    this.ring.renderOrder = 1; this.shadow.renderOrder = 2; this.spr.renderOrder = 3; world.add(this.spr, this.shadow, this.ring); this.draw(0);
  }
  show(pose, secs = .7) { this.pose = pose; this.hold = secs; }
  get r() { return .42 * this.size; }
  get mass() { return this.size ** 2.4; }
  tryDash() {
    if (this.cool > 0 || this.state !== 'ok' || this.stun > 0 || this.freeze > 0) return; const l = Math.hypot(this.dx, this.dz) || 1; this.dash = .24; this.cool = .85;
    this.vx += this.dx / l * 9.5; this.vz += this.dz / l * 9.5; sfx.dash(); this.squash = .25;
  }
  // mx, mz: where the player wants to go. grip: how fast they get there.
  move(mx, mz, dt, speed, grip) {
    this.cool -= dt; this.dash -= dt; this.knock -= dt; this.stun -= dt; this.fast -= dt; this.freeze -= dt;
    if (this.stun > 0 || this.freeze > 0) mx = mz = 0;
    const l = Math.hypot(mx, mz); if (l > .15) { this.dx = mx / l; this.dz = mz / l; if (Math.abs(mx) > .12) this.face = mx > 0 ? 1 : -1; }
    const top = speed * (this.fast > 0 ? 1.55 : 1), g = this.knock > 0 ? grip * .22 : this.dash > 0 ? grip * .15 : grip, k = 1 - Math.exp(-g * dt);
    this.vx += (mx * top - this.vx) * k; this.vz += (mz * top - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt; this.going = l > .15;
  }
  fall() { if (this.state !== 'ok') return; this.state = 'fall'; this.vy = 4.2; this.show('fall', 9); sfx.fall(); }
  draw(dt) {
    this.t += dt; this.hold -= dt; this.squash = Math.max(0, this.squash - dt); this.size += (this.big - this.size) * Math.min(1, dt * 9);
    let p = this.pose; if (this.hold <= 0) { p = this.freeze > 0 ? 'sit' : this.stun > 0 || this.knock > .1 ? 'fall' : this.going ? 'run' : 'stand'; }
    const c = POSES[p], f = this.face < 0 ? -1 : 1; this.tex.repeat.x = f / 12; this.tex.offset.set((c + (f < 0 ? 1 : 0)) / 12, 1 - (this.who + 1) / 4);
    const run = p === 'run' ? Math.abs(Math.sin(this.t * 13)) : 0, bob = p === 'stand' ? Math.sin(this.t * 5) * .025 : 0, q = this.squash * 1.2, s = 1.9 * this.size;
    this.spr.scale.set(s * (1 + q - bob), s * (1 - q + bob), 1); this.spr.position.set(this.x, this.y + run * .22 * this.size + (p === 'jump' ? Math.abs(Math.sin(this.t * 7)) * .7 : 0), this.z);
    this.spr.material.rotation = p === 'run' ? Math.sin(this.t * 13) * .1 : this.stun > 0 ? Math.sin(this.t * 20) * .25 : this.state === 'fall' ? this.t * 5 : 0;
    this.spr.material.color.set(this.freeze > 0 ? '#8fd8ff' : '#fff'); this.spr.visible = this.state !== 'gone';
    const on = this.state === 'ok'; this.shadow.visible = this.ring.visible = on; this.shadow.position.set(this.x, .03, this.z); this.shadow.scale.setScalar(1.25 * this.size); this.ring.position.set(this.x, .05, this.z); this.ring.scale.setScalar((this.human >= 0 ? 1.45 + Math.sin(this.t * 6) * .06 : 1.15) * this.size); this.ring.material.opacity = this.human >= 0 ? 1 : .45;
  }
  remove() { world.remove(this.spr, this.shadow, this.ring); this.tex.dispose(); for (const m of [this.spr, this.shadow, this.ring]) m.material.dispose(); }
}
// Heroes push each other apart. A dash sends the other one flying.
export function shove(list, power, now, onHit) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.state !== 'ok' || b.state !== 'ok') continue; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), R = a.r + b.r; if (d >= R) continue;
    if (d < .001) { dx = rnd(-1, 1); dz = rnd(-1, 1); d = Math.hypot(dx, dz) || 1; } const nx = dx / d, nz = dz / d, mt = a.mass + b.mass, o = R - d;
    a.x -= nx * o * b.mass / mt; a.z -= nz * o * b.mass / mt; b.x += nx * o * a.mass / mt; b.z += nz * o * a.mass / mt;
    const va = a.vx * nx + a.vz * nz, vb = b.vx * nx + b.vz * nz, rel = va - vb; if (rel <= 0) continue;
    const hard = a.dash > 0 || b.dash > 0 || rel > 7.5, e = hard ? power : .55; const J = rel * (1 + e) * .5;
    a.vx -= nx * J * 2 * b.mass / mt; a.vz -= nz * J * 2 * b.mass / mt; b.vx += nx * J * 2 * a.mass / mt; b.vz += nz * J * 2 * a.mass / mt;
    if (hard) { const [hit, by] = a.dash > 0 && !(b.dash > 0) ? [b, a] : b.dash > 0 && !(a.dash > 0) ? [a, b] : va > -vb ? [b, a] : [a, b]; hit.knock = .55; hit.dash = 0; by.dash = 0; by.vx *= .4; by.vz *= .4; hit.lastHit = by; hit.hitAt = now; sfx.bonk(); shakeBy(.12); burst((a.x + b.x) / 2, .9, (a.z + b.z) / 2, ['#fff', '#ffe14d'], 8, 4, 4, .16); onHit?.(hit, by); }
  }
}
export function tickStage(dt, heroes) { heroes.forEach(h => h.draw(dt)); tickBits(dt); }
export function clearStage() { bits.length = 0; cubes.count = 0; world.rotation.set(0, 0, 0); $('#fx').innerHTML = ''; }
