// Electrical and plumbing layers. All positions come from layout.js, the same data as the PDF drawings.
// Pipe and cable thickness is drawn larger than real so it can be seen. Cable paths and drain depths are typical, not measured.
import * as THREE from 'three'
import { mergeGeometries } from './BufferGeometryUtils.js'
import { SB, LT, PW, BD, CK, BS, WELL, DT, RM, TANK, WP, WF, VL, ST, DP, FT, IC } from './layout.js?v=6'

const BASE = { G: 0, F: 300, R: 600 }, SLAB = 296
export const COLORS = {
  E: [['light', '#f59e0b', 'Lights and fans'], ['socket', '#2f7bff', 'Sockets'], ['heavy', '#e02d2d', 'Heater, AC, kitchen, pump'], ['data', '#9b4ddb', 'Wi-Fi and data'], ['switch', '#138a48', 'Switches'], ['board', '#1c1f22', 'Main boards'], ['later', '#8b9096', 'Later: empty pipe only']],
  P: [['cold', '#1e74e6', 'Cold water'], ['hot', '#e5302b', 'Hot water'], ['rise', '#12306e', 'Well to roof tank'], ['soil', '#8a4b1e', 'Toilet drain'], ['waste', '#1f9d74', 'Wash water drain'], ['fix', '#ffffff', 'New wash basins'], ['later', '#8b9096', 'Heater later']]
}
const color = {}; for (const l of Object.values(COLORS)) for (const [k, c] of l) color[k] = c
color.valve = '#111111'; color.tank = '#e9eef2'; color.stand = '#5b6167'; color.pit = '#c9b79f'

export function buildServices(scene) {
  const batch = {}, points = [], groups = { E: {}, P: {} }
  const V = (x, y, z) => new THREE.Vector3(x / 100, z / 100, -y / 100)
  const put = (s, L, m, g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); (batch[s + '|' + L + '|' + m] ??= []).push(g) }
  const box = (s, L, m, x, y, z, w, d, h) => put(s, L, m, new THREE.BoxGeometry(w / 100, h / 100, d / 100).translate(x / 100, z / 100, -y / 100))
  const cyl = (s, L, m, x, y, z0, z1, r, open) => put(s, L, m, new THREE.CylinderGeometry(r / 100, r / 100, (z1 - z0) / 100, 20, 1, !!open).translate(x / 100, (z0 + z1) / 200, -y / 100))
  function run(s, L, m, pts, dia) {                       // a pipe through absolute points, with a ball at each bend
    pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) > .5)
    for (let i = 0; i < pts.length; i++) {
      const a = V(...pts[i])
      put(s, L, m, new THREE.SphereGeometry(dia / 200, 8, 6).translate(a.x, a.y, a.z))
      if (!i) continue
      const b = V(...pts[i - 1]), d = a.clone().sub(b), g = new THREE.CylinderGeometry(dia / 200, dia / 200, d.length(), 8, 1, true)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
      const c = a.add(b).multiplyScalar(.5); put(s, L, m, g.translate(c.x, c.y, c.z))
    }
  }
  const note = (s, L, x, y, z, text) => points.push({ s, L, p: V(x, y, z), text })
  const IN = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }
  // facing N means the wall is behind it on the street side, so "into the wall" is the opposite direction
  const wall = (x, y, f, k) => [x + (IN[f]?.[0] || 0) * k, y + (IN[f]?.[1] || 0) * k]
  const plate = (s, L, m, x, y, f, z, w, h, t) => { const [px, py] = wall(x, y, f, t / 2), ns = f === 'N' || f === 'S'; box(s, L, m, px, py, z, ns ? w : t, ns ? t : w, h) }

  // ---- electrical: cables run in the slab above and drop down inside the wall
  const W = 3.6
  const over = (L, m, a, b, lift = 0) => { const z = BASE[L] + SLAB + lift; run('E', L, m, [[a[0], a[1], a[2]], [a[0], a[1], z], [b[0], a[1], z], [b[0], b[1], z], [b[0], b[1], b[2]]], W) }
  const inWall = (x, y, f, z) => [...wall(x, y, f, -4), z]
  const db = {}; for (const L of ['G', 'F']) { const [, x, y, f] = BD[L]; db[L] = inWall(x, y, f, BASE[L] + 170) }
  for (const k of ['meter', 'G', 'F']) { const [L, x, y, f, t] = BD[k]; plate('E', L, 'board', x, y, f, BASE[L] + 170, 40, 45, 10); note('E', L, x, y, BASE[L] + 170, t === 'DB-G' ? 'Main board, ground floor' : t === 'DB-F' ? 'Main board, first floor' : t) }
  const mt = BD.meter; over('G', 'board', inWall(mt[1], mt[2], mt[3], 170), db.G)
  run('E', 'G', 'board', [db.G, [db.G[0], db.G[1], SLAB], [db.F[0], db.G[1], SLAB], [db.F[0], db.F[1], SLAB]], W); run('E', 'F', 'board', [[db.F[0], db.F[1], 300], db.F], W)
  const at = {}
  for (const [k, [L, x, y, f, t]] of Object.entries(SB)) {
    const z = BASE[L] + 120; plate('E', L, 'switch', x, y, f, z, 20, 13, 4); note('E', L, x, y, z, 'Switches: ' + t + ', 120 cm high'); at[k] = inWall(x, y, f, z)
    over(L, 'light', db[L], at[k])
  }
  run('E', 'G', 'light', [at.gh, [at.gh[0], at.gh[1], SLAB], [at.fl[0], at.gh[1], SLAB], [at.fl[0], at.fl[1], SLAB]], W); run('E', 'F', 'light', [[at.fl[0], at.fl[1], 300], at.fl], W)   // two-way stair switch
  const LN = { ex: 'Exhaust fan', fan: 'Ceiling fan', lt: 'Ceiling light', wf: 'Wall fan', wl: 'Wall light', st: 'Shelf light strip' }, LH = { ex: 235, wf: 225, wl: 200, st: 150 }
  for (const [L, k, x, y, w, c, sw, f] of LT) {
    const z = BASE[L] + (LH[k] || 288), from = at[sw.find(s => SB[s][0] === L)]
    if (k === 'lt') cyl('E', L, 'light', x, y, z - 4, z + 3, 10)
    else if (k === 'fan') cyl('E', L, 'light', x, y, z - 6, z + 3, 15)
    else if (k === 'st') box('E', L, 'light', x, y, z, 70, 4, 4)
    else if (k === 'ex') { plate('E', L, 'light', x, y, f, z, 26, 26, 8); const [a, b] = wall(x, y, f, -12), ns = f === 'N' || f === 'S'; box('E', L, 'light', a, b, z, ns ? 15 : 24, ns ? 24 : 15, 15) }
    else plate('E', L, 'light', x, y, f, z, k === 'wf' ? 32 : 18, k === 'wf' ? 32 : 12, 10)
    over(L, 'light', from, f ? inWall(x, y, f, z) : [x, y, z])
    note('E', L, x, y, z, `${LN[k]}, ${w} W, circuit ${c}`)
  }
  const PN = { s6: 'Double socket 6 A', s16: 'Power socket 16 A', wh: 'Water heater point', ac: 'AC point', dt: 'Data point', iso: 'Pump switch' }, todo = {}
  for (const [L, k, x, y, f, h, c, t, later] of PW) {
    const z = BASE[L] + h, m = later ? 'later' : k === 'dt' ? 'data' : k === 's6' ? 'socket' : 'heavy'
    const [w, hh, d] = k === 'ac' ? [85, 28, 18] : k === 'wh' ? [32, 40, 26] : k === 'iso' ? [18, 22, 10] : k === 's16' ? [16, 14, 5] : [18, 11, 4]
    plate('E', L, m, x, y, f, z, w, hh, d)
    note('E', L, x, y, z, later ? `${k === 'ac' ? 'AC' : 'Water heater'} later: leave an empty pipe now` : `${PN[k]}${/s6|s16/.test(k) ? ' (' + t + ')' : ''}, ${h} cm high${c ? ', circuit ' + c : ''}`)
    // two sockets sit under a window: their cable drops beside the glass, then runs across below it
    const p = inWall(x, y, f, z), side = L === 'G' && x === 228 && y === 1218 ? [184, 1222] : L === 'F' && x === 723 && y === 520 ? [727, 654] : null
    if (side) { run('E', L, m, [[...p], [...side, z]], W); p[0] = side[0]; p[1] = side[1] }
    ;(todo[c || L + k + x + y] ??= []).push({ L, m, p })
  }
  let lift = 0
  for (const list of Object.values(todo)) {               // each circuit goes from its board to the nearest point, then the next
    let from = db[list[0].L]; lift = (lift + 1) % 4
    while (list.length) { list.sort((a, b) => Math.hypot(a.p[0] - from[0], a.p[1] - from[1]) - Math.hypot(b.p[0] - from[0], b.p[1] - from[1])); const n = list.shift(); over(n.L, n.m, from, n.p, -lift * 1.2); from = n.p }
  }
  run('E', 'G', 'heavy', [[534, 1180, 140], [534, 1180, -35], [WELL[0], 1180, -35], [WELL[0], 1160, -35], [WELL[0], 1160, 10]], W)

  // ---- plumbing: water
  const C = { c: ['cold', 4.5], h: ['hot', 3.6], r: ['rise', 5.5] }, LOW = 40, dist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), x = a[0] + dx * k, y = a[1] + dy * k; return [Math.hypot(p[0] - x, p[1] - y), x, y, k] }
  for (const [L, k, , pts] of WP) {
    const z = BASE[L] + (k === 'r' ? -40 : k === 'h' ? 100 : LOW), p = pts.map(q => [...q, z])
    if (k === 'h') p.unshift([...pts[0], BASE[L] + 195])
    run('P', L, C[k][0], p, C[k][1])
  }
  const pump = [WELL[0], 1155]
  cyl('P', 'G', 'pit', ...WELL, -10, 70, 73, true); cyl('P', 'G', 'pit', ...WELL, -10, 70, 62, true); cyl('P', 'G', 'cold', ...WELL, -8, -4, 61); box('P', 'G', 'rise', pump[0], pump[1], 8, 26, 30, 30); run('P', 'G', 'rise', [[...pump, -40], [...pump, 8]], 5.5)
  note('P', 'G', ...WELL, 60, 'Well'); note('P', 'G', ...pump, 8, 'Pump')
  const RF = 624, tz = 617 + 200
  for (const x of [-45, 45]) for (const y of [-45, 45]) box('P', 'R', 'stand', TANK[0] + x, TANK[1] + y, 717, 8, 8, 200)
  box('P', 'R', 'stand', ...TANK, tz, 116, 116, 8); cyl('P', 'R', 'tank', ...TANK, tz + 4, tz + 124, 56); cyl('P', 'R', 'tank', ...TANK, tz + 124, tz + 134, 26)
  note('P', 'R', ...TANK, tz + 70, 'Roof tank, 1500 L, on a 2 m stand')
  run('P', 'R', 'cold', [[610, 870, tz], [610, 870, RF], [-11, 870, RF], [-11, 775, RF]], 6)
  run('P', 'R', 'cold', [[510, 870, RF], [510, 748, RF], [770, 748, RF], [770, 424, RF], [757, 424, RF]], 6); run('P', 'R', 'cold', [[717, 748, RF], [717, 800, RF]], 6)
  const upright = (m, x, y, z0, z1, d) => { for (const L of ['G', 'F', 'R']) { const a = L === 'G' ? -1e4 : BASE[L], b = L === 'R' ? 1e4 : BASE[L] + 300, lo = Math.max(z0, a), hi = Math.min(z1, b); if (hi - lo > 1) run('P', L, m, [[x, y, lo], [x, y, hi]], d) } }
  for (const [k, [x, y]] of Object.entries(DT)) { upright('cold', x, y, LOW, RF, 5.5); note('P', 'G', x, y, 150, 'Cold water down pipe ' + k) }
  upright('rise', ...RM, -40, tz + 110, 5.5); run('P', 'R', 'rise', [[...RM, tz + 110], [690, 880, tz + 110]], 5.5); note('P', 'G', ...RM, 150, 'Pipe from the pump up to the roof tank')
  for (const [L, x, y, t] of WF) {                        // short pipe from the nearest cold pipe to each fixture
    let best = [1e9]; for (const w of WP) if (w[0] === L && w[1] === 'c') for (let i = 1; i < w[3].length; i++) { const d = dist([x, y], w[3][i - 1], w[3][i]); if (d[0] < best[0]) best = d }
    const h = /WC/.test(t) ? 20 : /Shower/.test(t) ? 100 : /Washing/.test(t) ? 100 : 55, b = BASE[L], [, wx, wy] = best, k = Math.min(1, 22 / best[0]), nx = wx + (x - wx) * k, ny = wy + (y - wy) * k
    run('P', L, 'cold', [[wx, wy, b + LOW], [wx, wy, b + h], [nx, ny, b + h]], 3.6)
    if (/Shower/.test(t)) { const q = Math.min(1, 45 / best[0]), sx = wx + (x - wx) * q, sy = wy + (y - wy) * q; run('P', L, 'cold', [[nx, ny, b + 100], [nx, ny, b + 210], [sx, sy, b + 210]], 3); cyl('P', L, 'cold', sx, sy, b + 204, b + 208, 9) }
    note('P', L, nx, ny, b + h, 'Water for: ' + t)
  }
  for (const [L, x, y] of VL) { box('P', L, 'valve', x, y, L === 'G' && x === 850 ? -40 : BASE[L] + LOW, 10, 10, 10); note('P', L, x, y, BASE[L] + LOW, 'Shut-off valve') }
  for (const [L, k, x, y, f, h, , , later] of PW) if (k === 'wh') { plate('P', L, later ? 'later' : 'hot', x, y, f, BASE[L] + h, 32, 40, 26); note('P', L, x, y, BASE[L] + h, later ? 'Water heater later: hot pipe is laid now' : 'Water heater') }
  for (const [L, x0, x1, y0, y1, t] of BS) { const x = (x0 + x1) / 2, y = (y0 + y1) / 2, b = BASE[L]; box('P', L, 'fix', x, y, b + 77, x1 - x0, y1 - y0, 14); cyl('P', L, 'later', x, y, b + 84, b + 84.6, 10); box('P', L, 'fix', x, y, b + 56, 12, 12, 28); note('P', L, x, y, b + 82, 'New wash basin, ' + t + ', 40 x 30 cm') }

  // ---- plumbing: drains. Levels are worked back from the septic tank and soak pit, rising 1 in 60 outside and 1 in 40 inside
  const done = [], D = { s: 'soil', w: 'waste' }, size = { 40: 5, 50: 5.5, 75: 8, 110: 11 }
  const level = (L, k, x, y) => { for (const d of done) if (d.L === L && d.k === k) for (let i = 1; i < d.p.length; i++) { const a = d.p[i - 1], b = d.p[i], q = dist([x, y], a, b); if (q[0] < 2) return a[2] + (b[2] - a[2]) * q[3] } }
  let left = DP.map(([L, k, mm, pts]) => ({ L, k, mm, pts }))
  for (let guard = 0; left.length && guard < 9; guard++) left = left.filter(d => {
    const [ex, ey] = d.pts.at(-1); let z = d.L === 'G' ? (d.k === 's' && ey === -150 ? -82 : d.k === 'w' && ey === -135 ? -47 : level('G', d.k, ex, ey)) : Object.values(ST).some(s => s[2] === d.k && Math.hypot(s[0] - ex, s[1] - ey) < 3) ? 278 : level('F', d.k, ex, ey)
    if (z === undefined) return true
    const p = []; for (let i = d.pts.length - 1; i >= 0; i--) { if (i < d.pts.length - 1) z += Math.hypot(d.pts[i][0] - d.pts[i + 1][0], d.pts[i][1] - d.pts[i + 1][1]) / (d.L === 'G' && d.mm === 110 ? 60 : 40); p.unshift([...d.pts[i], z]) }
    done.push({ ...d, p }); return false
  })
  const stackFoot = {}
  for (const d of done) {
    run('P', d.L, D[d.k], d.p, size[d.mm])
    const [x, y, z] = d.p[0], stack = Object.entries(ST).find(([, s]) => Math.hypot(s[0] - x, s[1] - y) < 3), joins = done.some(o => o !== d && o.L === d.L && o.k === d.k && o.p.some(q => Math.hypot(q[0] - x, q[1] - y) < 2))
    if (stack || (joins && d.mm === 110)) continue
    const trap = FT.some(t => t[0] === d.L && Math.hypot(t[1] - x, t[2] - y) < 2)
    if (!joins || trap) run('P', d.L, D[d.k], [[x, y, z], [x, y, BASE[d.L] + (d.mm === 110 ? 8 : trap ? 0 : 50)]], size[d.mm])
  }
  for (const [k, [x, y, t]] of Object.entries(ST)) { const z = level('G', t, x, y); stackFoot[k] = z; upright(D[t], x, y, z ?? -40, t === 's' ? (k === 'S1' ? 690 : 720) : 300, t === 's' ? 11 : 8); note('P', 'G', x, y, 110, t === 's' ? 'Toilet drain pipe, goes up past the roof as a vent' : 'Wash water down pipe') }
  for (const [L, x, y, dz = 0, w = 13] of FT) { box('P', L, 'waste', x, y, BASE[L] + dz + 1, w, w > 13 ? 7 : 13, 2); note('P', L, x, y, BASE[L], 'Floor drain') }
  for (const [x, y, k] of IC) { const z = level('G', k, x, y) ?? -40, w = k === 's' ? 45 : 32, b = z - 12; for (const [dx, dy, a, c] of [[-w / 2, 0, 3, w], [w / 2, 0, 3, w], [0, -w / 2, w, 3], [0, w / 2, w, 3]]) box('P', 'G', D[k], x + dx, y + dy, (b - 6) / 2, a, c, -6 - b); note('P', 'G', x, y, -8, k === 's' ? 'Inspection chamber' : 'Wash water chamber') }
  box('P', 'G', 'waste', 288, 1262, -22, 52, 26, 32); note('P', 'G', 288, 1262, -8, 'Grease trap for the kitchen')
  box('P', 'G', 'soil', 805, -200, -120, 200, 100, 170); note('P', 'G', 805, -200, -35, 'Septic tank. Exact place to confirm on site'); run('P', 'G', 'soil', [[705, -215, -90], [635, -215, -92]], 11)
  cyl('P', 'G', 'pit', 560, -215, -220, -35, 80); note('P', 'G', 560, -215, -35, 'Soak pit, shared')

  const mat = {}
  for (const [k, c] of Object.entries(color)) mat[k] = new THREE.MeshLambertMaterial({ transparent: true, fog: false, color: c, emissive: c, emissiveIntensity: .35, side: k === 'pit' ? THREE.DoubleSide : THREE.FrontSide })
  for (const s of ['E', 'P']) for (const L of ['G', 'F', 'R']) { groups[s][L] = new THREE.Group(); groups[s][L].visible = false; scene.add(groups[s][L]) }
  for (const [key, list] of Object.entries(batch)) { const [s, L, m] = key.split('|'); const o = new THREE.Mesh(mergeGeometries(list), mat[m]); o.renderOrder = 10; groups[s][L].add(o) }
  return { groups, points, unresolved: left, done, stackFoot }
}
