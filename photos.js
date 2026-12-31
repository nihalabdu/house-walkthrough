import * as THREE from 'three'
// 360 degree photos. Plan centimetres: x right, y away from the street. The middle of each photo looks away from the street.
const $ = id => document.getElementById(id)
const R = {                       // name, floor, camera x, y, first look (degrees to the right of "away from the street"), tilt
  sitout: ['Sit-out', 'G', 255, 95, -35, -8], dining: ['Dining', 'G', 330, 440, -35, -10], hall: ['Passage', 'G', 455, 357, -75, -8], kitchen: ['Kitchen', 'G', 330, 900, -15, -10],
  gfront: ['Front bedroom', 'G', 490, 170, 75, -14], gfronttoilet: ['Front bedroom toilet', 'G', 650, 350, -20, -14], gback: ['Back bedroom', 'G', 490, 575, 75, -14], gbacktoilet: ['Back bedroom toilet', 'G', 635, 790, -20, -14],
  balcony: ['Balcony', 'F', 290, 120, -60, -8], landing: ['Stair landing', 'F', 345, 355, 0, -8], left: ['Left bedroom', 'F', 300, 600, -80, -14],
  lefttoilet: ['Left bedroom toilet', 'F', 150, 785, -20, -14], right: ['Bedroom 4', 'F', 478, 575, 45, -12], desk: ['Bedroom 4 desk', 'F', 490, 755, -8, -14], righttoilet: ['Bedroom 4 toilet', 'F', 590, 790, 20, -14],
  ffront: ['Front bedroom', 'F', 490, 170, 75, -14], ffronttoilet: ['Front bedroom toilet', 'F', 650, 355, -20, -14]
}
const L = [                       // from, to, where the button floats: x, y, height above the floor
  ['sitout', 'dining', 348, 234], ['dining', 'kitchen', 68, 706], ['dining', 'hall', 450, 385], ['hall', 'gfront', 468, 284], ['hall', 'gback', 468, 430], ['gfront', 'gfronttoilet', 571, 284], ['gback', 'gbacktoilet', 638, 706],
  ['dining', 'landing', 190, 290, 'Upstairs', 'Downstairs', 190, 330],
  ['landing', 'balcony', 348, 234], ['landing', 'left', 353, 430], ['landing', 'right', 468, 430], ['landing', 'ffront', 468, 284], ['ffront', 'ffronttoilet', 683, 284], ['left', 'lefttoilet', 230, 758],
  ['right', 'desk', 474, 820, 'Desk', 'Bedroom 4', 478, 560], ['desk', 'righttoilet', 535, 758]
]
const links = {}
for (const [a, b, x, y, na, nb, x2 = x, y2 = y] of L) { (links[a] ??= []).push({ to: b, x, y, z: na === 'Upstairs' ? 170 : 105, t: na || R[b][0] }); (links[b] ??= []).push({ to: a, x: x2, y: y2, z: nb === 'Downstairs' ? 20 : 105, t: nb || R[a][0] }) }

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
const canvas = renderer.domElement; document.body.prepend(canvas)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, 1, .1, 10); cam.rotation.order = 'YXZ'
const blank = new THREE.DataTexture(new Uint8Array([36, 48, 43, 255]), 1, 1); blank.needsUpdate = true
const U = { a: { value: blank }, b: { value: blank }, k: { value: 1 } }
scene.add(new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D a,b;uniform float k;varying vec3 d;void main(){vec3 n=normalize(d);vec2 u=vec2(atan(n.x,-n.z)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5);gl_FragColor=mix(texture2D(a,u),texture2D(b,u),k);}' })))

const small = matchMedia('(max-width:900px),(pointer:coarse)').matches || renderer.capabilities.maxTextureSize < 6144
const size = renderer.capabilities.maxTextureSize < 4096 ? 's' : small ? 'm' : 'l'
const loader = new THREE.TextureLoader(), cache = new Map()
function load(id, q) {
  const key = id + '-' + q; if (cache.has(key)) return cache.get(key)
  const p = loader.loadAsync(`./photos/${key}.jpg?v=2`).then(t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; return t })
  p.catch(() => cache.delete(key)); cache.set(key, p); return p
}
function trim(keep) { for (const [k, p] of cache) if (!k.endsWith('-s') && !k.startsWith(keep + '-')) { cache.delete(k); p.then(t => { if (U.a.value !== t && U.b.value !== t) t.dispose() }) } }

let at = null, yaw = 0, pitch = 0, fov = 75, fade = 1, turn = 0, busy = 0, dirty = true, spots = []
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, rad = Math.PI / 180
function say(t) { $('hint').hidden = !t; if (t) $('hint').textContent = t }
async function open(id, from) {
  const n = ++busy, r = R[id]; menu(false); const slow = setTimeout(() => say('Loading…'), 250); let t
  try { t = await load(id, 's') } catch { clearTimeout(slow); if (n === busy) say('This photo did not load. Check the internet and tap again.'); return }
  clearTimeout(slow); if (n !== busy) return
  const first = !at; at = id; U.a.value = U.b.value; U.b.value = t; fade = first || still ? 1 : 0; U.k.value = fade
  if (from) { yaw = Math.atan2(r[2] - from.x, r[3] - from.y) * -1; pitch = -.14; if (Math.hypot(r[2] - from.x, r[3] - from.y) < 25) yaw = -r[4] * rad } else { yaw = -r[4] * rad; pitch = r[5] * rad }
  fov = base(); draw(id); say(first ? 'Drag to look around. Tap a room name to go there.' : ''); try { history.replaceState(null, '', '#' + id) } catch {}
  dirty = true
  try { const big = await load(id, size); if (at === id && n === busy) { if (U.b.value === t) U.b.value = big; dirty = true; trim(id) } } catch { }
  for (const l of links[id]) load(l.to, 's').catch(() => {})
}
function draw(id) {
  const r = R[id], w = $('where'); w.textContent = ''; const s = document.createElement('span'), f = document.createElement('small'); s.textContent = r[0]; f.textContent = r[1] === 'F' ? 'First floor' : 'Ground floor'; s.append(f); w.append(s)
  $('spots').textContent = ''
  spots = links[id].map(l => { const b = document.createElement('button'); b.append(document.createElement('i'), l.t); b.onclick = () => open(l.to, l); $('spots').append(b); return { b, v: new THREE.Vector3(l.x - r[2], l.z - 150, -(l.y - r[3])).normalize() } })
  $('next').textContent = ''; for (const l of links[id]) { const b = document.createElement('button'); b.textContent = l.t; b.onclick = () => open(l.to, l); $('next').append(b) }
  for (const b of $('rooms').querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.id === id)
}
for (const [f, n] of [['G', 'Ground floor'], ['F', 'First floor']]) { const h = document.createElement('h2'); h.textContent = n; $('rooms').append(h); for (const id in R) if (R[id][1] === f) { const b = document.createElement('button'); b.textContent = R[id][0]; b.dataset.id = id; b.onclick = () => open(id); $('rooms').append(b) } }
function menu(on) { $('rooms').hidden = !on; $('where').setAttribute('aria-expanded', on) }
$('where').onclick = () => menu($('rooms').hidden)
const root = document.documentElement, fs = root.requestFullscreen || root.webkitRequestFullscreen
if (!fs) $('full').hidden = true
$('full').onclick = () => (document.fullscreenElement || document.webkitFullscreenElement) ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : fs.call(root)
document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Exit' : 'Full screen' })

// ---- looking around: drag, pinch or wheel to zoom, arrow keys
const base = () => innerWidth < innerHeight ? 94 : 68
const pts = new Map(); let gap = 0, vy = 0, vp = 0
const zoom = k => { fov = Math.max(35, Math.min(100, fov * k)); dirty = true }
canvas.addEventListener('pointerdown', e => { menu(false); if (!$('hint').textContent.startsWith('This')) say(''); try { canvas.setPointerCapture(e.pointerId) } catch {} pts.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; vy = vp = 0 })
canvas.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY
  if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / g); gap = g; return }
  const k = fov * rad / innerHeight; vy = dx * k; vp = dy * k; yaw += vy; pitch += vp; dirty = true
})
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { pts.delete(e.pointerId); gap = 0 })
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)) }, { passive: false })
const keys = new Set()
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') menu(false); if (/^Arrow/.test(e.key)) { keys.add(e.key); e.preventDefault() } if (e.key === '+' || e.key === '=') zoom(.9); if (e.key === '-') zoom(1.1) })
addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear())
function resize() { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; fov = base(); dirty = true }
addEventListener('resize', resize); resize()

let last = 0; const v = new THREE.Vector3()
renderer.setAnimationLoop(now => {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now
  if (keys.size) { yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * dt * 1.4; pitch += ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * dt; dirty = true }
  if (!pts.size && Math.abs(vy) + Math.abs(vp) > .0004 && !still) { yaw += vy; pitch += vp; const d = Math.exp(-dt * 6); vy *= d; vp *= d; dirty = true }
  if (fade < 1) { fade = Math.min(1, fade + dt * 2.4); U.k.value = fade * fade * (3 - 2 * fade); dirty = true }
  if (!dirty) return; dirty = false
  pitch = Math.max(-1.45, Math.min(1.45, pitch)); cam.rotation.set(pitch, yaw, 0); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); renderer.render(scene, cam)
  for (const s of spots) { v.copy(s.v).applyMatrix4(cam.matrixWorldInverse); const front = v.z < -.05; if (front) v.applyMatrix4(cam.projectionMatrix); const on = front && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.1; s.b.style.visibility = on ? '' : 'hidden'; if (on) s.b.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%)` }
})
const room = () => location.hash.slice(1); open(R[room()] ? room() : 'sitout')
addEventListener('hashchange', () => { if (R[room()] && room() !== at) open(room()) })
window.photos = { R, links, open, load, get at() { return at }, get size() { return size }, look(y, p) { yaw = -y * rad; pitch = p * rad; dirty = true } }   // for checking
