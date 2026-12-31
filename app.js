import * as THREE from 'three'
import { OrbitControls } from './OrbitControls.js'
import { mergeGeometries } from './BufferGeometryUtils.js'
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js'
import data from './data.js?v=6'
import { LT } from './layout.js?v=6'
import { buildServices, COLORS } from './services.js?v=6'
import { buildDetails } from './details.js?v=6'

const $ = id => document.getElementById(id)
const STOREY = 300, CEIL = 292, RISER = 300 / 14          // cm
const base = { G: 0, F: STOREY, R: STOREY * 2 }
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
document.body.prepend(renderer.domElement)
const canvas = renderer.domElement
const scene = new THREE.Scene()
scene.background = new THREE.Color('#bfd8e6')
scene.fog = new THREE.Fog('#cfdfe6', 35, 90)
scene.add(new THREE.HemisphereLight('#ffffff', '#efe6d8', 2.3))
const sun = new THREE.DirectionalLight('#fff0d2', 2.6)
sun.position.set(-9, 17, 13); sun.target.position.set(3.7, 0, -6)
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 })
const fill = new THREE.DirectionalLight('#dfe9ff', .55); fill.position.set(8, 6, -10)
scene.add(sun, sun.target, fill)
const groups = { G: new THREE.Group(), F: new THREE.Group(), R: new THREE.Group() }
scene.add(groups.G, groups.F, groups.R)

// ---- materials
const mats = {}
for (const [k, [color, roughness, metalness = 0]] of Object.entries(data.mats)) mats[k] = new THREE.MeshStandardMaterial({ color, roughness, metalness: metalness * .45 })
mats.glow.emissive = new THREE.Color('#ffd98a'); mats.glow.emissiveIntensity = .7
Object.assign(mats.glass, { transparent: true, opacity: .3 })
const std = (color, roughness = .9) => new THREE.MeshStandardMaterial({ color, roughness })
Object.assign(mats, { wall: std('#f3ecdf'), ceil: std('#faf7f0'), frame: std('#6b2c28', .6), step: std('#9a6842', .55), rail: std('#2b2d2f', .5), door: std('#a8754c', .55), panel: std('#95633f', .55), roof: std('#8f8c86'),
  pane: new THREE.MeshStandardMaterial({ color: '#cfe6ee', roughness: .08, transparent: true, opacity: .22, depthWrite: false }) })
Object.assign(mats, { plate: std('#f8f8f5', .3), plateIn: std('#e2e2dc', .4), rim: std('#8f9294', .5), hole: std('#1b1c1e', .5), red: std('#d23a2e', .45), blueDot: std('#2f6fd0', .45), grey: std('#9a9ea3', .5), skirt: std('#ddd5c6', .4), leafLed: new THREE.MeshBasicMaterial({ color: '#4be08a' }), screenLit: new THREE.MeshStandardMaterial({ color: '#25566e', roughness: .15 }) })
function tiles(a, b, line, size) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')
  g.fillStyle = a; g.fillRect(0, 0, 256, 256)
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  g.strokeStyle = b
  for (let i = 0; i < 26; i++) { g.globalAlpha = .06 + r() * .16; g.lineWidth = 1 + r() * 5; g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += r() * 90 - 45; y += r() * 90 - 45; g.lineTo(x, y) } g.stroke() }
  g.globalAlpha = 1; g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: t, roughness: .45 })
}
// Bedroom 4 has pure white walls and ceiling: the same walls, recoloured only inside that room
for (const m of [mats.wall, mats.ceil]) m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan = position;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlan;').replace('#include <color_fragment>', `#include <color_fragment>
  if (vPlan.y > 2.99 && vPlan.y < 5.93 && vPlan.x > 4.20 && vPlan.x < 7.235 && -vPlan.z > 4.415 && ((-vPlan.z < 6.955) || (vPlan.x < 5.285 && -vPlan.z < 9.045))) diffuseColor.rgb = vec3(.965, .962, .95);`)
}
mats.floor = tiles('#ece7dd', '#a79c8a', '#cfc7b8', .8)
mats.wet = tiles('#c4cccb', '#7f8b8a', '#9faaa9', .3)
mats.stone = tiles('#b3aea4', '#77736b', '#908b81', .6)
function weathered(bg, blots, specks, size, blocks) {        // stained concrete and laterite, as in the roof photos
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 70; i++) { const x = r() * 512, y = r() * 512, q = 20 + r() * 70, col = blots[Math.floor(r() * blots.length)]; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { const d = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); d.addColorStop(0, col + '66'); d.addColorStop(1, col + '00'); g.fillStyle = d; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2) } }
  for (const [col, n, z] of specks) { g.fillStyle = col; for (let i = 0; i < n; i++) { g.globalAlpha = .25 + r() * .5; g.fillRect(r() * 512, r() * 512, 1 + r() * z, 1 + r() * z) } }
  g.globalAlpha = 1
  if (blocks) { g.strokeStyle = '#5d4a40'; g.globalAlpha = .55; g.lineWidth = 4; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(0, j * 128); g.lineTo(512, j * 128); for (let i = 0; i < 2; i++) { const x = i * 256 + (j % 2) * 128; g.moveTo(x, j * 128); g.lineTo(x, j * 128 + 128) } g.stroke() } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: t, roughness: 1 })
}
mats.shell = weathered('#474645', ['#2a2928', '#5e5c58', '#33312f', '#4d4038'], [['#b9b6ae', 2600, 2.5], ['#26241f', 1800, 3]], 2.4)
mats.terrace = weathered('#8b7a6b', ['#5c5048', '#a5735a', '#b0a598'], [['#5f554c', 400, 1.5]], 3.2)
mats.laterite = weathered('#c2ab9b', ['#8f5747', '#d6cabd', '#6d5a50'], [['#85493a', 1600, 5], ['#e6dbd0', 900, 5]], .9, true)
Object.assign(mats, { soffit: std('#a39c91'), maroon: std('#4a201e', .7), slat: std('#2a2322', .8), tank: std('#f2f2ee', .5) })

// ---- geometry, all in plan centimetres: x right, y away from the street, z up
const batch = {}, solids = []
function put(g, m, geo) { geo = geo.index ? geo.toNonIndexed() : geo; for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n); (batch[g + '|' + m] ??= []).push(geo) }
function shape(k, x0, x1, y0, y1, z0, z1, r = 0) {
  const w = (x1 - x0) / 100, d = (y1 - y0) / 100, h = (z1 - z0) / 100; let q
  if (k === 'b') q = r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r / 100, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d)
  else if (k === 'e') { q = new THREE.SphereGeometry(.5, 14, 10); q.scale(w, h, d) }
  else { q = new THREE.CylinderGeometry(.5, .5, 1, 24); if (k === 'x') q.rotateZ(Math.PI / 2); q.scale(w, h, d) }
  return q.translate((x0 + x1) / 200, (z0 + z1) / 200, -(y0 + y1) / 200)
}
const box = (L, m, x0, x1, y0, y1, z0, z1) => put(L, m, shape('b', x0, x1, y0, y1, z0 + base[L], z1 + base[L]))
const solid = (L, x0, x1, y0, y1, z0, z1, door) => solids.push({ x0, x1, y0, y1, z0: z0 + base[L], z1: z1 + base[L], door })
function plane(L, m, x0, x1, y0, y1, z, down) {
  const g = new THREE.PlaneGeometry((x1 - x0) / 100, (y1 - y0) / 100); g.rotateX(down ? Math.PI / 2 : -Math.PI / 2)
  g.translate((x0 + x1) / 200, (z + base[L]) / 100, -(y0 + y1) / 200)
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i))
  put(L, m, g)
}

// ---- walls, windows, doors
const doors = [], hit = []
for (const L of ['G', 'F']) for (const [key, ax, ay, bx, by, t = .23] of data.walls[L]) {
  const alongX = ay === by, T = t * 50, c = alongX ? ay : ax
  let u0 = alongX ? ax : ay, u1 = alongX ? bx : by
  const joined = u => data.walls[L].some(w => w[0] !== key && (alongX ? (w[1] === w[3] ? Math.abs(w[1] - u) < 1 && c >= w[2] - 1 && c <= w[4] + 1 : Math.abs(w[2] - c) < 1 && (Math.abs(w[1] - u) < 1 || Math.abs(w[3] - u) < 1)) : (w[2] === w[4] ? Math.abs(w[2] - u) < 1 && c >= w[1] - 1 && c <= w[3] + 1 : Math.abs(w[1] - c) < 1 && (Math.abs(w[2] - u) < 1 || Math.abs(w[4] - u) < 1))))
  if (joined(u0)) u0 -= 11.3; if (joined(u1)) u1 += 11.3
  const at = (a, b, p0, p1) => alongX ? [a, b, c + p0, c + p1] : [c + p0, c + p1, a, b]
  const seg = (a, b, z0, z1) => { if (b - a < .5 || z1 - z0 < .5) return; box(L, 'wall', ...at(a, b, -T, T), z0, z1); solid(L, ...at(a, b, -T, T), z0, z1) }
  const holes = [...data.doors.filter(d => d.w === key).map(d => ({ a: d.c - d.s / 2, b: d.c + d.s / 2, z0: 0, z1: 210, d })), ...data.windows.filter(w => w.w === key).map(w => ({ a: w.c - w.s / 2, b: w.c + w.s / 2, z0: w.z, z1: w.z + w.h })), ...(data.niches || []).filter(n => n.w === key).map(n => ({ a: n.c - n.s / 2, b: n.c + n.s / 2, z0: n.z, z1: n.z + n.h, n }))].sort((p, q) => p.a - q.a)
  let u = u0
  for (const h of holes) {
    seg(u, h.a, 0, STOREY); seg(h.a, h.b, h.z1, STOREY); seg(h.a, h.b, 0, h.z0); u = h.b
    if (h.n) {                                            // a shelf pushed into the wall: the rest of the wall stays behind it
      const { side, depth } = h.n; box(L, 'wall', ...at(h.a, h.b, side < 0 ? depth - T : -T, side < 0 ? T : T - depth), h.z0, h.z1); solid(L, ...at(h.a, h.b, -T, T), h.z0, h.z1)
    } else if (h.d) {
      const e = T + 1.2
      for (const [p, q] of [[h.a, h.a + 4], [h.b - 4, h.b]]) box(L, 'panel', ...at(p, q, -e, e), 0, 210)
      box(L, 'panel', ...at(h.a + 4, h.b - 4, -e, e), 206, 210)
      const wid = h.b - h.a - 8.6, atA = Math.abs(h.d.h - h.a) < Math.abs(h.d.h - h.b), hu = atA ? h.a + 4.3 : h.b - 4.3, off = h.d.d * (T - 2), s = atA ? 1 : -1
      const pivot = new THREE.Group(); pivot.position.set((alongX ? hu : c + off) / 100, base[L] / 100, -(alongX ? c + off : hu) / 100)
      const leaf = [], pan = [], met = [], bx3 = (list, a, b, p, q, z0, z1) => { const A = s * a, B = s * b; const g = shape('b', ...(alongX ? [Math.min(A, B), Math.max(A, B), p, q] : [p, q, Math.min(A, B), Math.max(A, B)]), z0, z1); list.push(g.toNonIndexed()) }
      bx3(leaf, 0, wid, -2, 2, 1, 205)
      for (const [z0, z1] of [[18, 90], [104, 190]]) bx3(pan, 13, wid - 13, -2.7, 2.7, z0, z1)
      for (const z of [28, 104, 180]) bx3(met, -1.2, .8, -2.6, 2.6, z, z + 9)                  // hinges
      for (const f of [-1, 1]) bx3(met, wid - 9, wid - 5, f > 0 ? 2 : -2.6, f > 0 ? 2.6 : -2, 86, 107)      // lock plate
      for (const f of [-1, 1]) bx3(met, wid - 18, wid - 6, f > 0 ? 4 : -6, f > 0 ? 6 : -4, 99, 102), bx3(met, wid - 8, wid - 6, f > 0 ? 2 : -5, f > 0 ? 5 : -2, 99, 102)
      for (const [l, m] of [[leaf, 'door'], [pan, 'panel'], [met, 'metal']]) { const x = new THREE.Mesh(mergeGeometries(l), mats[m]); x.castShadow = x.receiveShadow = true; pivot.add(x); hit.push(x) }
      // positive rotation about +Y turns +x towards plan +y, and plan +y towards -x
      const door = { L, pivot, open: 0, want: 0, sign: (alongX ? 1 : -1) * s * h.d.d, x: alongX ? h.d.c : c, y: alongX ? c : h.d.c }
      pivot.traverse(o => { o.userData.door = door }); groups[L].add(pivot); doors.push(door)
      solid(L, ...at(h.a, h.b, -5, 5), 0, 210, door)
    } else {
      const f = 5, z0 = h.z0, z1 = h.z1
      for (const [a, b, p, q] of [[h.a, h.b, z0, z0 + f], [h.a, h.b, z1 - f, z1], [h.a, h.a + f, z0 + f, z1 - f], [h.b - f, h.b, z0 + f, z1 - f]]) box(L, 'frame', ...at(a, b, -4, 4), p, q)
      const n = h.b - h.a > 100 ? 3 : 1; for (let i = 1; i < n; i++) { const m = h.a + (h.b - h.a) * i / n; box(L, 'frame', ...at(m - 2, m + 2, -3, 3), z0 + f, z1 - f) }
      for (let i = 0; i < n; i++) { const m = h.a + (h.b - h.a) * (i + 1) / n - 3.4; for (const k of [-1, 1]) box(L, 'metal', ...at(m - 1, m + 1, k > 0 ? 4 : -5.6, k > 0 ? 5.6 : -4), (z0 + z1) / 2 - 6, (z0 + z1) / 2 + 6) }      // window handles
      box(L, 'pane', ...at(h.a + f, h.b - f, -.6, .6), z0 + f, z1 - f); box(L, 'wall', ...at(h.a - 3, h.b + 3, -T - 3, T + 2), z0 - 3, z0)
      solid(L, ...at(h.a, h.b, -4, 4), z0, z1)
    }
  }
  seg(u, u1, 0, STOREY)
}

// ---- rooms: [name, floor, rectangles, floor finish, start x, y, looking angle in degrees (0 = away from the street, 90 = left)]
const rooms = [
  ['Sit-out', 'G', [[0, 398, 0, 223]], 'stone', 330, 60, 10],
  ['Dining and stairs', 'G', [[23, 398, 246, 695], [398, 516, 296, 419]], 'floor', 368, 470, 60],
  ['Kitchen', 'G', [[23, 513, 718, 905], [113, 513, 905, 1219]], 'floor', 350, 870, 30],
  ['Front bedroom', 'G', [[421, 723, 23, 273]], 'floor', 455, 235, 235],
  ['Back bedroom', 'G', [[421, 723, 442, 695]], 'floor', 455, 480, 300],
  ['Front bedroom toilet', 'G', [[528, 723, 296, 419]], 'wet', 690, 352, 88],
  ['Back bedroom toilet', 'G', [[537, 683, 718, 905]], 'wet', 650, 750, 80],
  ['Balcony', 'F', [[0, 398, 0, 223]], 'stone', 350, 185, 130],
  ['Stair landing', 'F', [[234, 398, 246, 419], [398, 516, 296, 419]], 'floor', 470, 355, 90],
  ['Left bedroom', 'F', [[23, 398, 442, 695], [238, 398, 695, 904]], 'floor', 360, 475, 45],
  ['Right bedroom', 'F', [[421, 723, 442, 695], [421, 528, 695, 904]], 'floor', 455, 480, 310],
  ['Front bedroom', 'F', [[421, 723, 23, 273]], 'floor', 455, 235, 235],
  ['Left bedroom toilet', 'F', [[23, 223, 718, 904]], 'wet', 195, 750, 35],
  ['Right bedroom toilet', 'F', [[543, 683, 718, 810], [543, 683, 810, 904, -5]], 'wet', 565, 752, 280],
  ['Front bedroom toilet', 'F', [[528, 723, 296, 419]], 'wet', 690, 335, 88]
]
const hall = [23, 234, 246, 419]                          // stair opening in the first floor
for (const [, L, rects, m] of rooms) for (const [a, b, c, e, z = .4] of rects) plane(L, m, a, b, c, e, z)
// thin floor fill below walls and doorways
for (const L of ['G', 'F']) for (const [w, t] of data.doors.map(d => [data.walls[L].find(x => x[0] === d.w), d]).filter(a => a[0])) { const ax = w[2] === w[4], c = ax ? w[2] : w[1]; plane(L, 'stone', ...(ax ? [t.c - t.s / 2, t.c + t.s / 2, c - 11.5, c + 11.5] : [c - 11.5, c + 11.5, t.c - t.s / 2, t.c + t.s / 2]), .3) }
// slabs: outer footprint minus the stair opening
const mainFoot = [[0, 746, 0, 246], [0, 23, 246, 419], [234, 746, 246, 419], [0, 746, 419, 718], [0, 543, 718, 927], [543, 683, 718, 810], [543, 683, 904, 927], [683, 706, 718, 927]]
const PAN = [543, 683, 810, 904], DROP = 5              // lower shower floor in the right bedroom toilet
box('F', 'ceil', ...PAN, CEIL - STOREY, -DROP - .2)
for (const r of mainFoot) box('F', 'ceil', ...r, CEIL - STOREY, -.2)
box('F', 'roof', 86, 541, 927, 1246, -8, 6); box('F', 'ceil', 113, 513, 926, 1219, -8.6, -8)
for (const r of [[0, 746, 0, 718], [0, 706, 718, 927]]) box('R', 'ceil', ...r, CEIL - STOREY, 0)
// ---- roof, from the owner's sketch and photos: a flat terrace over the balcony and stair hall, a gable over the
// left bedroom, a long gable over the right-hand rooms, a small stair cabin between them, and flat slabs at the back
const TERR = 17
for (const r of [[-45, 398, -45, 430], [0, 398, 430, 718], [-45, 791, 730, 763], [-45, 751, 763, 972]]) box('R', 'wall', ...r, 0, 14), box('R', 'terrace', ...r, 14, TERR)
box('R', 'terrace', 0, 746, 700, 731, 13, TERR - .5)
function prism(m, pts, y0, y1) {                          // an outline in x and z, pushed from y0 to y1
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0] / 100, (p[1] + base.R) / 100))), { depth: (y1 - y0) / 100, bevelEnabled: false })
  put('R', m, g.translate(0, 0, -y1 / 100))
}
// w0, w1: wall faces; e0, e1: eaves; wy0, wy1: gable walls; ry0, ry1: roof ends; h: underside at the wall; front, back, left, right: wall finishes
function gable({ w0, w1, e0, e1, wy0, wy1, ry0, ry1, h, pitch, front, back, left, right }) {
  const mid = (w0 + w1) / 2, under = x => h + ((w1 - w0) / 2 - Math.abs(x - mid)) * pitch, T = 11
  const skin = (m, a, b, y0, y1) => prism(m, [[e0, under(e0) + a], [mid, under(mid) + a], [e1, under(e1) + a], [e1, under(e1) + b], [mid, under(mid) + b], [e0, under(e0) + b]], y0, y1)
  skin('shell', 1, T, ry0, ry1); skin('soffit', 0, 1, ry0 + 1, ry1 - 1)
  const end = (m, y0, y1) => prism(m, [[w0, 0], [w1, 0], [w1, under(w1)], [mid, under(mid)], [w0, under(w0)]], y0, y1)
  end(front, wy0, wy0 + 20); end(back, wy1 - 20, wy1)
  box('R', left, w0, w0 + 12, wy0 + 20, wy1 - 20, 0, h); box('R', right, w1 - 12, w1, wy0 + 20, wy1 - 20, 0, h)
  return under(mid)
}
function louvre(x0, x1, y, z0, z1) {
  box('R', 'maroon', x0 - 5, x1 + 5, y - 3, y + 1, z0 - 5, z1 + 5); box('R', 'slat', x0, x1, y - 4, y, z0, z1)
  const n = Math.round((z1 - z0) / 9); for (let i = 0; i < n; i++) box('R', 'maroon', x0, x1, y - 6, y - 4, z0 + 2 + i * 9, z0 + 6 + i * 9)
}
gable({ w0: 0, w1: 360, e0: -45, e1: 376, wy0: 430, wy1: 718, ry0: 392, ry1: 748, h: 27, pitch: .52, front: 'laterite', back: 'laterite', left: 'wall', right: 'laterite' })
louvre(142, 218, 430, 38, 82)
gable({ w0: 398, w1: 746, e0: 382, e1: 791, wy0: 0, wy1: 718, ry0: -45, ry1: 748, h: 27, pitch: .52, front: 'wall', back: 'laterite', left: 'laterite', right: 'wall' })
gable({ w0: 288, w1: 398, e0: 238, e1: 448, wy0: 236, wy1: 432, ry0: 180, ry1: 470, h: 136, pitch: .55, front: 'laterite', back: 'laterite', left: 'laterite', right: 'laterite' })
louvre(318, 368, 236, 104, 138)
box('R', 'maroon', 284, 288, 262, 336, TERR, 128); box('R', 'slat', 283, 284, 298, 300, TERR, 126)       // cabin door
put('R', 'tank', shape('c', 590, 700, 790, 900, TERR + base.R, 135 + base.R)); put('R', 'tank', shape('e', 592, 698, 792, 898, 110 + base.R, 160 + base.R))
for (let i = 0; i < 5; i++) put('R', 'tank', shape('c', 587, 703, 787, 903, 34 + i * 20 + base.R, 40 + i * 20 + base.R))
box('G', 'stone', -4, 402, -4, 246, -10, .2); box('G', 'stone', 0, 746, 0, 718, -10, .1); box('G', 'stone', 0, 706, 718, 928, -10, .1); box('G', 'stone', 90, 537, 928, 1242, -10, .1)
box('G', 'stone', 290, 400, -420, -4, -10, -7)            // path
// ---- the front, from the owner's photo: solid balcony wall, wide corner pillar, beams, and concrete ledges
const block = (L, ...r) => { box(L, 'wall', ...r); solid(L, ...r) }
for (const L of ['G', 'F']) { block(L, 0, 60, 0, 23, 0, CEIL); block(L, 0, 23, 23, 42, 0, CEIL) }
block('F', 60, 398, 0, 23, 0, 95); block('F', 0, 23, 42, 223, 0, 95)
for (const [L, z] of [['F', 256], ['G', 226]]) { block(L, 60, 398, 0, 23, z, CEIL); block(L, 0, 23, 42, 223, z, CEIL) }
const ledge = (L, x0, x1, y0, y1, z) => { box(L, 'wall', x0, x1, y0, y1, z - 9, z); box(L, 'terrace', x0, x1, y0, y1, z, z + 1) }
ledge('F', -45, 791, -45, 0, 0); ledge('F', 746, 791, 0, 718, 0)                                     // at first-floor level
ledge('G', -45, 412, -62, 0, 232); ledge('G', 470, 674, -45, 0, 232); ledge('G', 746, 791, 60, 660, 232)   // over the ground floor openings
for (const x of [167, 245, 345, 440]) {                   // the four pots standing on the ledge
  put('F', 'black', shape('c', x - 8, x + 8, -30, -14, 1 + STOREY, 19 + STOREY))
  for (let i = 0; i < 14; i++) { const a = i * 2.4, t = .35 + (i % 4) * .2, g = new THREE.ConeGeometry(.009, .24, 4); g.translate(0, .12, 0); g.rotateZ(t); g.rotateY(a); g.translate(x / 100, 3.18, .22); put('F', 'leaf', g) }
}

// ---- stairs, exactly as drawn: 8 risers up to the landing, then 6 back
const surf = [], step = (x0, x1, y0, y1, z) => { surf.push([x0, x1, y0, y1, z]); box('G', 'step', x0, x1, y0, y1, z - 4, z); box('G', 'wall', x0 + 1, x1, y0, y1, z - RISER, z - 4) }
for (let i = 0; i < 7; i++) step(259 - 25 * i, 284 - 25 * i, 246, 333, RISER * (i + 1))
step(23, 109, 246, 419, RISER * 8)
for (let i = 0; i < 5; i++) step(109 + 25 * i, 134 + 25 * i, 333, 419, RISER * (9 + i))
function rail(L, x0, y0, z0, x1, y1, z1) {                 // sloped or level guard
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 13)), alongX = x0 !== x1
  for (let i = 0; i <= n; i++) { const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, z = z0 + (z1 - z0) * k, w = i % n ? .8 : 2; box(L, 'rail', x - w, x + w, y - w, y + w, z, z + 92) }
  const g = new THREE.BoxGeometry(Math.hypot(len, z1 - z0) / 100, .045, .05); g.rotateZ(Math.atan2(z1 - z0, len)); if (!alongX) g.rotateY(Math.PI / 2 * Math.sign(y1 - y0)); else if (x1 < x0) g.rotateY(Math.PI)
  g.translate((x0 + x1) / 200, ((z0 + z1) / 2 + 94 + base[L]) / 100, -(y0 + y1) / 200); put(L, 'rail', g)
}
rail('G', 280, 333, RISER, 109, 333, RISER * 8); rail('G', 109, 335, RISER * 8.6, 232, 335, RISER * 14)
rail('F', 236, 250, 0, 236, 335, 0)
solids.push({ x0: 109, x1: 284, y0: 331, y1: 336, z0: 0, z1: 392 }, { x0: 233, x1: 238, y0: 246, y1: 337, z0: 300, z1: 395 })

// ---- furniture
const spin = []
for (const o of data.items) {
  if (o.n === 'Ceiling light') continue                  // drawn below as working lights
  const fan = /fan/.test(o.n), blades = []
  for (const [k, x0, x1, y0, y1, z0, z1, m, r] of o.p) {
    if (fan && (m === 'wood' || (m === 'pure' && k === 'b'))) { blades.m = m; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; blades.cx = cx; blades.cy = cy; blades.push(shape('b', x0 - cx, x1 - cx, y0 - cy, y1 - cy, z0, z1).toNonIndexed()); continue }
    put(o.L, m, shape(k, x0, x1, y0, y1, z0 + base[o.L], z1 + base[o.L], r))
    if (z0 < 140 && z1 > 25 && !/Curtain|picture|tiles|mirror$/i.test(o.n)) solid(o.L, x0, x1, y0, y1, z0, z1)
  }
  if (fan) { const b = new THREE.Mesh(mergeGeometries(blades), mats[blades.m]); b.position.set(blades.cx / 100, base[o.L] / 100, -blades.cy / 100); groups[o.L].add(b); Object.assign(b.userData, { L: o.L, x: blades.cx, y: blades.cy, on: true, speed: 4 }); spin.push(b) }
}
// ---- switches, sockets and all the small things, then lights and fans that the switches really work
const { boards, lamps } = buildDetails({ put, shape, box, solid, data, base, rooms })
const LIT = new THREE.MeshStandardMaterial({ color: '#fff6e2', emissive: '#ffe2ae', emissiveIntensity: 1.5 }), UNLIT = std('#f1eee6', .5)
for (const l of lamps) if (l.r) {
  const h = l.tall || 5, g = new THREE.CylinderGeometry(l.r / 100, l.r / (l.tall ? 125 : 108), h / 100, 28)
  l.mesh = new THREE.Mesh(g, UNLIT); l.mesh.position.set(l.x / 100, (l.z + base[l.L] + (l.tall ? 0 : 5.5)) / 100, -l.y / 100); groups[l.L].add(l.mesh); hit.push(l.mesh)
}
const bulbs = [0, 1].map(() => { const p = new THREE.PointLight('#ffdfb0', 0, 6, 1.4); scene.add(p); return p })     // two real lights, moved to the lit lamps nearest you
const fansOf = b => LT.filter(l => l[1] === 'fan' && l[6].includes(b.key)).map(l => spin.find(s => s.userData.L === l[0] && Math.hypot(s.userData.x - l[2], s.userData.y - l[3]) < 25)).filter(Boolean)
const lampsOf = b => lamps.filter(l => l.sw.includes(b.key))
const boardOn = b => lampsOf(b).some(l => l.on)
function press1(b) { const v = !boardOn(b); for (const l of lampsOf(b)) { l.on = v; if (l.mesh) l.mesh.material = v ? LIT : UNLIT } }
function pressFan(b) { const f = fansOf(b), v = !f.some(s => s.userData.on); for (const s of f) s.userData.on = v }
function lightUp() {
  const L = me.z > 200 ? 'F' : 'G', here = roomAt(), lit = lamps.filter(l => l.on && l.L === L && (l.room ? l.room === here : !here || here[0] === 'Stairs' || /Dining|landing/.test(here[0]))).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))
  bulbs.forEach((p, i) => { const l = lit[i]; p.intensity = l && mode === 'walk' ? 2.6 : 0; if (l) p.position.set(l.x / 100, (l.z + base[l.L] - 14) / 100, -l.y / 100) })
}
// warm glow from the light strip over the desk in the right bedroom
for (const o of data.items) if (/light strip/.test(o.n)) for (const [x, y, z] of o.l) { const p = new THREE.PointLight('#ffb868', 1.6, 2.6, 2); p.position.set(x / 100, (z + base[o.L]) / 100, -(y - 14) / 100); groups[o.L].add(p) }
for (const [key, list] of Object.entries(batch)) {
  const [L, m] = key.split('|'), mesh = new THREE.Mesh(mergeGeometries(list), mats[m])
  mesh.castShadow = !['pane', 'glass', 'glow'].includes(m); mesh.receiveShadow = true; groups[L].add(mesh); hit.push(mesh)
}
const ground = new THREE.Mesh(new THREE.CircleGeometry(95, 48), std('#8fa873', 1)); ground.rotation.x = -Math.PI / 2; ground.position.y = -.1; ground.receiveShadow = true; scene.add(ground)

// ---- walking
const cam = new THREE.PerspectiveCamera(72, 1, .05, 200); cam.rotation.order = 'YXZ'
const orbitCam = new THREE.PerspectiveCamera(48, 1, .1, 200); orbitCam.position.set(-7, 13, 13)
const orbit = new OrbitControls(orbitCam, canvas); orbit.target.set(3.7, 2, -5.5); orbit.maxPolarAngle = 1.5; orbit.minDistance = 4; orbit.maxDistance = 45; orbit.enableDamping = true; orbit.enabled = false
const me = { x: 345, y: -230, z: -7, yaw: 0, pitch: -.03 }
const inR = (r, x, y) => x >= r[0] && x <= r[1] && y >= r[2] && y <= r[3]
function heights(x, y) {
  const h = [-10]
  if (inR([-4, 746, -4, 718], x, y) || inR([0, 706, 718, 928], x, y) || inR([90, 537, 928, 1242], x, y)) h.push(0)
  for (const s of surf) if (inR(s, x, y)) h.push(s[4])
  if (!inR(hall, x, y) && mainFoot.some(r => inR(r, x, y))) h.push(STOREY)
  if (inR(PAN, x, y)) h.push(STOREY - DROP)
  return h
}
const groundAt = (x, y, z) => { let b = -Infinity; for (const h of heights(x, y)) { if (h <= z + 45) b = Math.max(b, h); else if (h < z + 155) return null } return b }
const RAD = 17
function clear(x, y, z) {
  if (groundAt(x, y, z) === null) return false
  for (const s of solids) {
    if (s.door && s.door.want) continue
    if (s.z1 <= z + 28 || s.z0 >= z + 158) continue
    const dx = x - Math.max(s.x0, Math.min(x, s.x1)), dy = y - Math.max(s.y0, Math.min(y, s.y1))
    if (dx * dx + dy * dy < RAD * RAD) return false
  }
  return true
}
function walk(f, r, dt) {
  const d = 165 * dt, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw)
  let dx = (-sn * f + cs * r) * d, dy = (cs * f + sn * r) * d
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6)); dx /= n; dy /= n
  for (let i = 0; i < n; i++) {
    const stuck = !clear(me.x, me.y, me.z)
    if (stuck || clear(me.x + dx, me.y, me.z)) me.x += dx
    if (stuck || clear(me.x, me.y + dy, me.z)) me.y += dy
    const g = groundAt(me.x, me.y, me.z); if (g !== null) me.z = g
  }
  me.x = Math.max(-1500, Math.min(2200, me.x)); me.y = Math.max(-1500, Math.min(2700, me.y))
}

// ---- controls
let mode = 'walk', started = false, eye = 1.5, dirty = 3, last = 0
const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, looks = new Map(), ray = new THREE.Raycaster()
const typing = e => e.ctrlKey || e.metaKey || e.altKey
addEventListener('keydown', e => { if (typing(e)) return; keys.add(e.code); if (e.code === 'KeyE' && started && !e.repeat) near() && toggle(near()); if (/^Arrow/.test(e.code)) e.preventDefault() })
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
// laptops: one click holds the mouse, as in a game. Esc or M gives it back. Dragging still works if the browser refuses.
const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches && !!canvas.requestPointerLock
const locked = () => document.pointerLockElement === canvas
let hintTimer = 0
function lock() { if (!mouse || !started || mode !== 'walk' || locked()) return; try { canvas.requestPointerLock()?.catch?.(() => {}) } catch {} }
function free() { if (locked()) document.exitPointerLock() }
function hint() {
  clearTimeout(hintTimer); const on = locked(), h = $('hint'); $('aim').hidden = !on
  h.hidden = !mouse || !started || mode !== 'walk'; h.textContent = on ? 'Press Esc or M to get the mouse back' : 'Click the picture to look around with the mouse'
  if (on) hintTimer = setTimeout(() => { h.hidden = true }, 5000)
}
document.addEventListener('pointerlockchange', () => { looks.clear(); hint() })
document.addEventListener('mousemove', e => {
  if (!locked()) return
  const lim = v => Math.max(-200, Math.min(200, v))              // some laptops report a sudden jump
  me.yaw -= lim(e.movementX) * .0022; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - lim(e.movementY) * .0022))
})
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !typing(e)) locked() ? free() : lock() })
canvas.addEventListener('contextmenu', e => e.preventDefault())
canvas.addEventListener('pointerdown', e => {
  menu(false); if (mode !== 'walk' || !started) return
  if (locked()) { if (e.button === 0) tap({ clientX: innerWidth / 2, clientY: innerHeight / 2 }); return }
  if (e.pointerType === 'mouse' && e.button === 0) lock()
  try { canvas.setPointerCapture(e.pointerId) } catch {}
  if (e.pointerType !== 'mouse' && stick.id === null && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .4) Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, t: performance.now(), m: 0 }), knob()
  else looks.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, t: performance.now() })
})
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) { let x = (e.clientX - stick.ox) / 50, y = (e.clientY - stick.oy) / 50; const l = Math.hypot(x, y); if (l > 1) x /= l, y /= l; stick.x = x; stick.y = y; stick.m = Math.max(stick.m, l); knob(); return }
  const l = looks.get(e.pointerId); if (!l) return
  const dx = e.clientX - l.x, dy = e.clientY - l.y; l.x = e.clientX; l.y = e.clientY; l.m += Math.abs(dx) + Math.abs(dy)
  const k = e.pointerType === 'mouse' ? .0035 : -.0058; me.yaw += dx * k; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch + dy * k))
})
const up = e => {
  if (e.pointerId === stick.id) { const quick = stick.m < .15 && performance.now() - stick.t < 350; Object.assign(stick, { id: null, x: 0, y: 0 }); knob(); if (quick && e.type === 'pointerup') tap(e); return }
  const l = looks.get(e.pointerId); looks.delete(e.pointerId); if (l && e.type === 'pointerup' && l.m < 9 && performance.now() - l.t < 400) tap(e)
}
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
function knob() { $('knob').style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; $('stick').style.opacity = stick.id === null ? .75 : 1 }
function tap(e) { if ((layers.E || layers.P) && pick(e)) return; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); ray.far = 4; const h = ray.intersectObjects(hit, false).find(h => h.object.material !== mats.pane); if (!h) return
  if (h.object.userData.door) return toggle(h.object.userData.door)
  const x = h.point.x * 100, y = -h.point.z * 100, z = h.point.y * 100, b = boards.find(b => Math.abs(z - b.z) < 9 && Math.hypot(x - b.x, y - b.y) < b.half + 4)
  if (b) toggle(b)
}
function toggle(d) {
  if (d.board) { press1(d); return }
  if (d.want && Math.hypot(d.x - me.x, d.y - me.y) < 30 && Math.abs(me.z - base[d.L]) < 60) return   // never close on the visitor
  d.want = d.want ? 0 : 1
}
function near() {
  let best = null, bd = 190
  for (const d of doors) { if (Math.abs(me.z - base[d.L]) > 60) continue; const dx = d.x - me.x, dy = d.y - me.y, l = Math.hypot(dx, dy), facing = (-Math.sin(me.yaw) * dx + Math.cos(me.yaw) * dy) / (l || 1); if (l < bd && facing > .55) best = d, bd = l }
  let bb = null, bf = .9                                   // a switch wins only when you stand close and look at it
  for (const b of boards) { if (Math.abs(b.z - 120 - me.z) > 60) continue; const dx = b.x - me.x, dy = b.y - me.y, l = Math.hypot(dx, dy), f = (-Math.sin(me.yaw) * dx + Math.cos(me.yaw) * dy) / (l || 1); if (l < 130 && f > bf) bf = f, bb = b }
  return bb || best
}
$('act').onclick = () => { const d = near(); d && toggle(d) }
$('fan').onclick = () => { const d = near(); d?.board && pressFan(d) }
addEventListener('keydown', e => { if (e.code === 'KeyF' && started && !e.repeat && !typing(e)) { const d = near(); d?.board && pressFan(d) } })

// ---- interface
const roomAt = () => me.z > 200 || me.z < 60 ? rooms.find(r => (r[1] === 'F') === me.z > 200 && r[2].some(q => inR(q, me.x, me.y))) : ['Stairs', 'G']
const nav = $('rooms')
function go(r) { setMode('walk'); if (r) { me.x = r[4]; me.y = r[5]; me.z = base[r[1]]; me.yaw = r[6] * Math.PI / 180; me.pitch = r[3] === 'wet' ? -.35 : -.08 } else Object.assign(me, { x: 345, y: -230, z: -7, yaw: 0, pitch: -.03 }); menu(false); lock() }
const add = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; nav.append(b) }
add('Front of the house', () => go())
for (const [L, n] of [['G', 'Ground floor'], ['F', 'First floor']]) { const h = document.createElement('h2'); h.textContent = n; nav.append(h); rooms.filter(r => r[1] === L).forEach(r => add(r[0], () => go(r))) }
function menu(on) { nav.hidden = !on; $('where').setAttribute('aria-expanded', on) }
$('where').onclick = () => menu(nav.hidden)
// ---- electrical and plumbing layers: the house turns see-through so the pipes and cables inside the walls show
const svc = buildServices(scene), layers = { E: false, P: false }
const ghosts = [LIT, UNLIT, ...Object.values(mats).filter(m => m !== mats.pane && m !== mats.glass), ground.material]
const tankMeshes = groups.R.children.filter(o => o.material === mats.tank)
function showLayers() {
  const on = layers.E || layers.P
  for (const s of ['E', 'P']) for (const L of ['G', 'F', 'R']) svc.groups[s][L].visible = layers[s] && groups[L].visible
  for (const m of ghosts) { const o = !on ? 1 : m === ground.material ? .45 : mode === 'over' ? .13 : m === mats.floor || m === mats.wet || m === mats.stone ? .6 : .42; if (m.transparent !== on) { m.transparent = on; m.needsUpdate = true } m.opacity = o; m.depthWrite = !on }
  for (const t of tankMeshes) t.visible = !layers.P                // the plan puts the tank on a stand
}
function legend() {
  const box = $('legend'); box.hidden = !(layers.E || layers.P); $('info').textContent = 'Tap any point to see what it is.'
  const rows = $('colours'); rows.textContent = ''
  for (const s of ['E', 'P']) if (layers[s]) for (const [, c, t] of COLORS[s]) { const d = document.createElement('span'), i = document.createElement('i'); i.style.background = c; d.append(i, t); rows.append(d) }
}
function setLayer(s, on) { layers[s] = on; document.querySelector(`[data-s=${s}]`).setAttribute('aria-pressed', on); showLayers(); legend(); dirty = 2 }
document.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => setLayer(b.dataset.s, !layers[b.dataset.s]) })
function pick(e) {                                                  // nearest marked point to the finger
  const c = mode === 'walk' ? cam : orbitCam, v = new THREE.Vector3(); let best = null, bd = 30
  for (const q of svc.points) {
    if (!svc.groups[q.s][q.L].visible || (mode === 'walk' && q.p.distanceTo(c.position) > 6)) continue
    v.copy(q.p).project(c); if (v.z > 1) continue
    const d = Math.hypot((v.x + 1) / 2 * innerWidth - e.clientX, (1 - v.y) / 2 * innerHeight - e.clientY); if (d < bd) bd = d, best = q
  }
  if (best) $('info').textContent = best.text
  return best
}
let press = null
canvas.addEventListener('pointerdown', e => { press = mode === 'over' && e.isPrimary ? [e.clientX, e.clientY] : null })
canvas.addEventListener('pointerup', e => { if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 8) pick(e); press = null })
function floors(f) { groups.R.visible = f === 'all'; groups.F.visible = f !== 'G'; groups.G.visible = true; showLayers(); for (const b of document.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', b.dataset.f === f); dirty = 2 }
document.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => floors(b.dataset.f) })
function setMode(m) { mode = m; orbit.enabled = m === 'over'; $('floors').hidden = m !== 'over'; $('stick').hidden = m !== 'walk' || !started; $('mode').textContent = m === 'over' ? 'Walk' : 'Overview'; scene.fog.far = m === 'over' ? 160 : 90; menu(false); keys.clear(); floors('all'); if (m !== 'walk') free(); hint() }
$('mode').onclick = () => { setMode(mode === 'walk' ? 'over' : 'walk'); lock() }
const root = document.documentElement, fs = root.requestFullscreen || root.webkitRequestFullscreen
if (!fs) $('full').hidden = true
$('full').onclick = () => (document.fullscreenElement || document.webkitFullscreenElement) ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : fs.call(root)
document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Exit' : 'Full screen' })
$('go').onclick = () => { started = true; $('intro').hidden = true; setMode('walk'); lock() }
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); for (const c of [cam, orbitCam]) { c.aspect = w / h; c.updateProjectionMatrix() } cam.fov = w < h ? 78 : 62; cam.updateProjectionMatrix(); const o = orbitCam.position.clone().sub(orbit.target); orbitCam.position.copy(orbit.target).add(o.setLength(w < h ? 31 : 22)) }
addEventListener('resize', size); size()

let label = '', shown = null
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now
  for (const d of doors) if (d.open !== d.want) { d.open = d.want ? Math.min(1, d.open + dt * 1.8) : Math.max(0, d.open - dt * 1.8); const e = d.open * d.open * (3 - 2 * d.open); d.pivot.rotation.y = d.sign * e * 1.5; dirty = 1 }
  for (const b of spin) { const u = b.userData; u.speed += ((u.on ? 4 : 0) - u.speed) * Math.min(1, dt * 1.2); b.rotation.y += dt * u.speed }
  lightUp()
  if (mode === 'walk') {
    if (started) {
      const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0
      let f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - stick.y, r = k('KeyD') - k('KeyA') + stick.x
      me.yaw += (k('ArrowLeft') - k('ArrowRight')) * dt * 1.8
      const l = Math.hypot(f, r); if (l > 1) f /= l, r /= l
      if (l > .06) walk(f, r, dt)
    }
    eye += (me.z / 100 + 1.55 - eye) * Math.min(1, dt * 9); if (Math.abs(me.z / 100 + 1.55 - eye) > 1.2) eye = me.z / 100 + 1.55
    cam.position.set(me.x / 100, eye, -me.y / 100); cam.rotation.set(me.pitch, me.yaw, 0)
    const d = started ? near() : null, s = d ? d.board ? (boardOn(d) ? 'Lights off' : 'Lights on') : (d.want ? 'Close door' : 'Open door') : null
    const fb = d?.board && fansOf(d), ft = fb && fb.length ? (fb.some(q => q.userData.on) ? 'Fan off' : 'Fan on') : ''
    if ($('fan').textContent !== ft) { $('fan').textContent = ft; $('fan').hidden = !ft }
    if (s !== shown) { shown = s; $('act').hidden = !s; if (s) $('act').textContent = s }
    const q = roomAt(), t = q ? q[0] + '|' + (q[1] === 'F' ? 'First floor' : 'Ground floor') : 'Outside|'
    if (t !== label) { label = t; const [a, b] = t.split('|'); $('where').textContent = a; if (b) { const m = document.createElement('small'); m.textContent = b; $('where').append(m) } }
  } else { orbit.update(); if (shown) { shown = null; $('act').hidden = true; $('fan').hidden = true; $('fan').textContent = '' } if (label !== 'o') { label = 'o'; $('where').textContent = 'Rooms' } }
  if (dirty) { renderer.shadowMap.needsUpdate = true; dirty-- }
  renderer.render(scene, mode === 'walk' ? cam : orbitCam)
}
renderer.setAnimationLoop(frame)
$('go').disabled = false; $('go').textContent = 'Start walking'
window.house = { boards, lamps, spin, press1, pressFan, near, locked, lock, svc, layers, setLayer, floors, cam, me, walk, clear, doors, rooms, go, setMode, toggle, renderer, orbit, orbitCam }   // for checking
