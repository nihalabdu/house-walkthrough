// The small real things: switches, sockets, lights, geysers, taps, towels, kitchen things and skirting.
// Electrical positions come from layout.js, the same data as the PDF, so the walkthrough and the plan always agree.
import * as THREE from 'three'
import { SB, LT, PW, BD, BS, FT } from './layout.js?v=6'

export function buildDetails({ put, shape, box, solid, data, base, rooms }) {
  const DIR = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }          // the way a wall faces, into the room
  function face(L, x, y, f) {                                          // exact wall surface nearest to a plan point
    const ns = f === 'N' || f === 'S', s = f === 'N' || f === 'E' ? 1 : -1
    let best = [6, ns ? y : x]
    for (const [, ax, ay, bx, by, t = .23] of data.walls[L]) {
      if ((ay === by) !== ns) continue
      const [c, a, b] = ns ? [ay, ax, bx] : [ax, ay, by], p = c + s * t * 50, d = Math.abs(p - (ns ? y : x))
      if ((ns ? x : y) > a - 13 && (ns ? x : y) < b + 13 && d < best[0]) best = [d, p]
    }
    return ns ? [x, best[1]] : [best[1], y]
  }
  // a small drawing board on a wall: u to the right, n out of the wall, z up from the floor
  function on(L, x, y, f) {
    const [px, py] = face(L, x, y, f), [nx, ny] = DIR[f], rx = -ny, ry = nx
    const span = (u0, u1, n0, n1) => { const xs = [px + rx * u0 + nx * n0, px + rx * u1 + nx * n1], ys = [py + ry * u0 + ny * n0, py + ry * u1 + ny * n1]; return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] }
    const w = {
      b: (m, u0, u1, n0, n1, z0, z1, r = 0) => put(L, m, shape('b', ...span(u0, u1, n0, n1), z0 + base[L], z1 + base[L], r)),
      up: (m, u, n, r, z0, z1) => { const x = px + rx * u + nx * n, y = py + ry * u + ny * n; put(L, m, shape('c', x - r, x + r, y - r, y + r, z0 + base[L], z1 + base[L])) },
      disc: (m, u, z, r, n0, n1, seg = 14) => { const g = new THREE.CylinderGeometry(r / 100, r / 100, (n1 - n0) / 100, seg); if (nx) g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); const n = (n0 + n1) / 2; put(L, m, g.translate((px + rx * u + nx * n) / 100, (z + base[L]) / 100, -(py + ry * u + ny * n) / 100)) },
      pipe: (m, r, pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([u, n, z]) => new THREE.Vector3((px + rx * u + nx * n) / 100, (z + base[L]) / 100, -(py + ry * u + ny * n) / 100))); put(L, m, new THREE.TubeGeometry(c, 14, r / 100, 6)) },
      span, x: px, y: py
    }
    return w
  }
  // ---- plates. White modular type, 3-pin sockets, each with its own switch
  const plate = (w, u0, u1, z0, z1) => { w.b('rim', u0 - .45, u1 + .45, 0, .8, z0 - .45, z1 + .45, .3); w.b('plate', u0, u1, 0, 1.1, z0, z1, .5); w.b('plateIn', u0 + .7, u1 - .7, 1, 1.3, z0 + .8, z1 - .8) }
  const rocker = (w, u, z, red) => { w.b('rim', u - 1.18, u + 1.18, 1.2, 1.4, z - 2.5, z + 2.5); w.b('plate', u - 1.02, u + 1.02, 1.2, 1.75, z - 2.3, z + 2.3, .2); w.b(red ? 'red' : 'hole', u - .45, u + .45, 1.74, 1.8, z + 1.3, z + 1.55) }
  const socket = (w, u, z, big) => { const s = big ? 1.2 : 1; w.b('plate', u - 2.5 * s, u + 2.5 * s, 1.2, 1.65, z - 2.5 * s, z + 2.5 * s, .2); w.disc('hole', u, z + 1.05 * s, .5 * s, 1.6, 1.7, 10); for (const k of [-1, 1]) w.disc('hole', u + k * 1.05 * s, z - .8 * s, .36 * s, 1.6, 1.7, 10) }

  const boards = []
  for (const [key, [L, x, y, f, name]] of Object.entries(SB)) {
    const w = on(L, x, y, f), mine = LT.filter(l => l[6].includes(key)), fans = mine.filter(l => l[1] === 'fan' || l[1] === 'wf').length, n = mine.length
    const W = Math.max(3, n) * 2.5 + fans * 5 + 2.4, z = 120
    plate(w, -W / 2, W / 2, z - 4.6, z + 4.6)
    let u = -W / 2 + 2.45
    for (let i = 0; i < Math.max(3, n); i++, u += 2.5) rocker(w, u, z)
    for (let i = 0; i < fans; i++, u += 5) { w.disc('plate', u + 1.2, z, 2, 1.2, 2.3, 20); w.b('hole', u + 1.05, u + 1.35, 2.3, 2.36, z + .5, z + 1.8) }   // fan speed knob
    boards.push({ key, L, name, x: w.x, y: w.y, z: z + base[L], half: W / 2, board: true })
  }
  for (const [L, k, x, y, f, h, , t, later] of PW) {
    const w = on(L, x, y, f)
    if (later) { w.disc('plate', 0, k === 'ac' ? 246 : h, 4.2, 0, .8, 20); if (k === 'wh') for (const u of [-6, 6]) w.disc('metal', u, h - 30, 1.5, 0, 2.5); continue }   // covered box, ready for later
    if (k === 's6') { plate(w, -9.2, 9.2, h - 4.4, h + 4.4); for (const u of [-5.6, 3.4]) { socket(w, u, h); rocker(w, u + 4, h, true) } }
    else if (k === 's16') { plate(w, -6, 6, h - 4.6, h + 4.6); socket(w, -1.6, h, true); rocker(w, 3.7, h, true) }
    else if (k === 'dt') { plate(w, -4.4, 4.4, h - 4.4, h + 4.4); w.b('hole', -2.6, -.6, 1.2, 1.45, h - 1, h + .8); w.disc('metal', 1.6, h, .7, 1.2, 2.1, 12)
      if (/Wi-Fi/.test(t)) { w.b('plate', 9, 31, 4, 18, .5, 4, 1); for (const u of [11, 29]) w.up('hole', u, 5.5, .5, 4, 21); w.b('leafLed', 19, 20, 18, 18.1, 2, 2.5) } }
    else if (k === 'iso') { w.b('grey', -8, 8, 0, 8, h - 11, h + 11, 1); w.b('red', -2.2, 2.2, 8, 11, h - 4, h + 4, .6) }
    else if (k === 'ac') {                                             // split AC with its own switch
      w.b('plate', -42, 42, 0, 20, 233, 262, 4); w.b('plateIn', -39, 39, 18.6, 20.4, 235, 239); w.b('hole', -39, 39, 20.3, 20.5, 239, 239.5); w.b('leafLed', 33, 36, 20, 20.15, 245, 246)
      plate(w, 49, 60, 243, 252); socket(w, 52.6, 247.5); rocker(w, 57.2, 247.5, true)
      const [cx, cy, z] = L === 'G' ? [768, y, 233 - 0] : [768, y, 1], c = (m, x0, x1, y0, y1, z0, z1) => box(L, m, x0, x1, y0, y1, z0, z1)     // outdoor unit on the ledge
      c('plate', cx - 14, cx + 14, cy - 38, cy + 38, z + 4, z + 54); c('hole', cx - 10, cx + 10, cy - 34, cy - 28, z, z + 4); c('hole', cx - 10, cx + 10, cy + 28, cy + 34, z, z + 4)
      const g = new THREE.CylinderGeometry(.21, .21, .01, 28); g.rotateZ(Math.PI / 2); put(L, 'grey', g.translate((cx + 14.6) / 100, (z + 29 + base[L]) / 100, -(cy - 10) / 100))
    } else if (k === 'wh') {                                           // geyser
      w.up('plate', 0, 19, 17, h - 20, h + 24); w.up('plateIn', 0, 19, 13, h - 22, h + 26); w.disc('red', -4, h - 14, .8, 35, 36.4); w.disc('grey', 3, h - 14, 2, 35, 36.6)
      for (const u of [-7, 7]) w.pipe('metal', .8, [[u, 19, h - 21], [u, 15, h - 32], [u, 1, h - 36]])
      plate(w, 24, 34, h - 5, h + 5); rocker(w, 29, h, true)
    }
  }
  for (const [k, [L, x, y, f]] of Object.entries(BD)) {                // meter and main boards
    const w = on(L, x, y, f); w.b('plate', -19, 19, 0, 7, 148, 192, 1)
    if (k === 'meter') { w.b('hole', -9, 9, 7, 7.3, 172, 184); w.b('screenLit', -6, 6, 7.2, 7.5, 176, 181); w.b('grey', -12, 12, 7, 9, 152, 166, .6); w.b('red', -2, 2, 9, 11, 156, 162) }
    else { w.b('plateIn', -16, 16, 7, 7.4, 151, 189); w.b('grey', -14, 14, 7.3, 7.6, 163, 177); for (let i = 0; i < 9; i++) { w.b('plate', -13 + i * 2.9, -10.5 + i * 2.9, 7.5, 8.3, 165, 175); w.b('hole', -12.3 + i * 2.9, -11.2 + i * 2.9, 8.2, 9.2, 169, 172) } w.b('hole', 13.5, 14.5, 7.4, 8.4, 154, 158) }
  }
  // ---- lights, exhaust fans, wall fan
  const lamps = [], used = new Set(), near = (a, b, c, d) => Math.hypot(a - c, b - d)
  const inside = (L, x, y) => rooms.find(r => r[1] === L && r[2].some(q => x >= q[0] && x <= q[1] && y >= q[2] && y <= q[3]))
  const fixtures = data.items.map((o, i) => ({ i, L: o.L, n: o.n, x: (o.p[0][1] + o.p[0][2]) / 2, y: (o.p[0][3] + o.p[0][4]) / 2 })).filter(o => o.n === 'Ceiling light')
  for (const [L, k, x, y, , , sw, f] of LT) {
    if (k === 'fan' || k === 'st') continue
    if (k === 'ex') { const w = on(L, x, y, f), z = 235; w.b('plate', -13, 13, 0, 2, z - 13, z + 13, 1); w.disc('hole', 0, z, 10, 2, 2.2, 24); for (let i = -3; i <= 3; i++) w.b('plate', -9.4, 9.4, 2.1, 3, z + i * 2.7 - .5, z + i * 2.7 + .5); w.disc('plate', 0, z, 2.4, 2.9, 3.4, 16); continue }
    if (k === 'wf') { const w = on(L, x, y, f), z = 225; w.b('plate', -6, 6, 0, 5, z - 9, z + 7, 1.5); w.up('plate', 0, 9, 1.6, z - 8, z - 3); w.disc('plate', 0, z, 5, 5, 16, 20); w.disc('grey', 0, z, 18, 19, 19.4, 28); w.disc('plate', 0, z, 3.4, 19, 22, 18)
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); w.pipe('metal', .22, [[c * 3, 22, z + s * 3], [c * 14, 22, z + s * 14], [c * 19, 17, z + s * 19]]) } continue }
    if (k === 'wl') { const w = on(L, x, y, f), z = L === 'G' && y === 275 ? 330 : 200; w.b('metal', -5, 5, 0, 1.5, z - 7, z + 7, .5); lamps.push({ L, x: w.x + DIR[f][0] * 7, y: w.y + DIR[f][1] * 7, z, r: 5, tall: 9, sw, room: inside(L, x + DIR[f][0] * 5, y + DIR[f][1] * 5) }); w.b('metal', -.8, .8, 1, 7, z - 7, z - 5.6); continue }
    const o = fixtures.find(q => q.L === L && !used.has(q.i) && near(q.x, q.y, x, y) < 50); if (o) used.add(o.i)
    const hang = L === 'G' && x === 261
    lamps.push({ L, x: o ? o.x : x, y: o ? o.y : y, z: hang ? 160 : 284, r: hang ? 0 : o ? 14 : 8, sw, room: inside(L, x, y) })
  }
  for (const o of fixtures) if (!used.has(o.i)) lamps.push({ L: o.L, x: o.x, y: o.y, z: 284, r: 14, sw: ['gh', 'fl'], room: inside(o.L, o.x, o.y) })

  // ---- toilets
  const TOWEL = { T1: 'blue', T2: 'green', T3: 'cloth', T4: 'sage', T5: 'rust' }
  for (const [L, x, y, f, t] of [['G', 596, 419, 'S'], ['G', 537, 765, 'E'], ['F', 572, 296, 'N'], ['F', 170, 904, 'S'], ['F', 683, 760, 'W', 1]]) {
    const w = on(L, x, y, f)                                           // hand spray, valve and paper holder beside every toilet
    w.disc('metal', 30, 48, 2.2, 1, 2.5); w.b('metal', 29, 31, 2, 6, 47, 49, .4); w.pipe('plate', .55, [[30, 5, 47], [33, 9, 26], [30, 8, 22], [27, 5, 40], [27, 5, 52]]); w.b('plate', 25.8, 28.2, 3, 6.4, 50, 60, .9); w.b('metal', 26, 28, 1, 4, 53, 55)
    w.disc('metal', 17, 22, 1.6, 1, 3); w.pipe('plate', .5, [[17, 3, 22], [15, 6, 28], [11, 7, 40]])
    w.b('metal', -38, -26, 1, 2, 74, 76); w.b('metal', -38, -37, 2, 8, 72, 74); const q = w.span(-37, -27, 2, 11); put(L, 'plate', shape('b', ...q, 63 + base[L], 72 + base[L], 3))
  }
  for (const [L, x, y, f, len, t] of [['G', 528, 340, 'E', 48, 'T1'], ['G', 683, 845, 'W', 50, 'T2'], ['F', 223, 850, 'W', 50, 'T3'], ['F', 652, 718, 'N', 46, 'T4'], ['F', 528, 368, 'E', 48, 'T5']]) {
    const w = on(L, x, y, f), h = len / 2; for (const u of [-h, h]) w.b('metal', u - 1, u + 1, 1, 7, 139, 141); w.b('metal', -h, h, 6, 7.2, 139.4, 140.6)
    w.b(TOWEL[t], -15, 13, 5, 8.2, 98, 141.4, 1.2); w.b('pure', -15.1, 13.1, 4.9, 8.3, 104, 106)
  }
  for (const [L, x, y, f] of [['G', 685, 419, 'S'], ['G', 537, 862, 'E'], ['F', 690, 419, 'S'], ['F', 23, 850, 'E'], ['F', 543, 862, 'E']]) {
    const w = on(L, x, y, f)                                           // two taps, spout and a hand shower
    for (const u of [-6, 6]) { w.disc('metal', u, 103, 2.3, 7, 10, 18); w.b(u < 0 ? 'red' : 'blueDot', u - .5, u + .5, 10, 10.1, 102.5, 103.5) }
    w.b('metal', -1.6, 1.6, 6, 18, 97, 99.5, .6); w.b('metal', 13, 15.5, 1, 5, 138, 141, .5); w.b('metal', 12.8, 15.7, 4, 7, 140, 160, 1); w.disc('metal', 14.2, 160, 4.6, 5, 7.5, 20); w.pipe('metal', .6, [[2, 6, 98], [6, 9, 72], [12, 9, 74], [14.2, 6, 139]])
    if (L !== 'F' || x !== 543) { const s = f === 'S' ? -1 : 1, u = L === 'F' && x === 690 ? 23 : 28 * s; w.b('glass', u - 10, u + 10, 1, 12, 118, 119); w.up('plate', u - 5, 6, 2.8, 119, 136); w.up('hole', u - 5, 6, 1.2, 136, 139); w.up('blue', u + 2, 6, 2.6, 119, 133); w.b('cloth', u + 5.5, u + 9.5, 3, 9, 119, 121.5, .8) }
  }
  for (const [L, x, y] of [['G', 660, 395], ['G', 556, 838], ['F', 655, 400], ['F', 62, 885]]) {                                   // bucket and mug
    const c = (m, r, z0, z1) => put(L, m, shape('c', x - r, x + r, y - r, y + r, z0 + base[L], z1 + base[L])); c('blue', 13, .5, 29); c('hole', 11.6, 29, 29.1); c('blue', 13.8, 27.5, 28.9)
    put(L, 'pot', shape('c', x + 5, x + 14, y - 5, y + 5, 25 + base[L], 36 + base[L]))
  }
  for (const [L, x, y, dz = 0, len] of FT) if (!len) { box(L, 'metal', x - 6, x + 6, y - 6, y + 6, .4 + dz, .8 + dz); for (const k of [-3, 0, 3]) box(L, 'hole', x - 4.5, x + 4.5, y + k - .6, y + k + .6, .8 + dz, .9 + dz) }
  for (const [L, x0, x1, y0, y1] of BS) {                              // the small new basins from the plumbing plan
    const back = L === 'G' && y0 < 400 ? 'N' : 'S', w = on(L, (x0 + x1) / 2, back === 'N' ? y0 : y1, back), D = back === 'N' ? 24 : 28
    w.b('ceramic', -20, 20, 0, D, 72, 84, 3); w.b('grey', -15.5, 15.5, 7, D - 3, 83.9, 84.1, 0); w.b('ceramic', -7, 7, 0, 13, 50, 73, 3); w.disc('hole', 0, 80, .8, 6.9, 7)
    w.up('metal', 0, 4, 1.3, 84, 97); w.b('metal', -1, 1, 3, 14, 95, 97, .5); w.b('metal', -.8, .8, 2, 6, 97, 98.6, .4)
    const top = L === 'G' && y0 > 800 ? 154 : 166; w.b('hole', -21, 21, 1, 2.2, 112, top); w.b('mirror', -20, 20, 2.1, 2.6, 113, top - 1);          // stays below the window sill w.up('plate', 15, 5, 2.6, 84, 96); w.up('metal', 15, 5, .7, 96, 100)
    solid(L, ...w.span(-20, 20, 0, D), 50, 84)
  }
  for (const [L, y] of [['G', 364], ['F', 748]]) { const w = on(L, 23, y, 'E'); w.up('plate', 25, 14, 2.8, 81, 95); w.up('metal', 25, 14, .7, 95, 99); w.up('metal', -24, 14, 3.2, 81, 90); w.b('blue', -25, -24.2, 13, 14, 86, 99); w.b('red', -23.5, -22.7, 14.4, 15.2, 86, 98) }

  // ---- kitchen
  const K = (m, x0, x1, y0, y1, z0, z1, r) => put('G', m, shape('b', x0, x1, y0, y1, z0, z1, r)), C = (m, x, y, r, z0, z1) => put('G', m, shape('c', x - r, x + r, y - r, y + r, z0, z1))
  K('tile', 113, 114, 907, 1219, 88, 102); K('tile', 113, 422, 1218, 1219, 88, 102); K('tile', 248, 513, 718, 719, 88, 145)
  C('metal', 330, 745, 8.5, 88, 108); C('hole', 330, 745, 8, 108, 110); K('hole', 337, 343, 744, 746, 92, 108, .6)                          // kettle
  for (let i = 0; i < 5; i++) { C('glass', 352 + i * 7.4, 728, 3, 88, 98); C(['rust', 'leaf', 'wood', 'cane', 'dark'][i], 352 + i * 7.4, 728, 2.7, 88.3, 95); C('metal', 352 + i * 7.4, 728, 3.1, 98, 100) }     // spice jars
  K('metal', 432, 460, 731, 749, 89, 107, 2); K('hole', 436, 456, 735, 738, 107, 107.1); K('hole', 436, 456, 742, 745, 107, 107.1)            // toaster
  K('cane', 115, 117.5, 925, 953, 88, 126, 1); K('dark', 118, 128, 958, 970, 88, 110, 1); for (let i = 0; i < 4; i++) K('hole', 119 + i * 2.2, 120.4 + i * 2.2, 962, 964, 110, 118)      // cutting board, knives
  C('metal', 138, 1036, 11, 90, 104); C('metal', 138, 1036, 11.6, 104, 105); C('hole', 138, 1036, 1.8, 105, 108); K('hole', 148, 153, 1034, 1038, 99, 101)     // pot on the hob
  C('cane', 146, 1128, 13, 88, 95); for (const [x, y, m] of [[141, 1124, 'rust'], [150, 1125, 'cane'], [146, 1133, 'red'], [147, 1127, 'leaf']]) put('G', m, shape('e', x - 4, x + 4, y - 4, y + 4, 93, 101))
  K('metal', 326, 368, 1172, 1206, 89, 90); for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(.1, .1, .008, 24); g.rotateZ(Math.PI / 2 - .12); put('G', 'ceramic', g.translate((332 + i * 5) / 100, 1.005, -11.92)) } for (const y of [1171, 1206]) K('metal', 326, 368, y, y + 1, 90, 98)       // dish rack
  C('leaf', 252, 1212, 2.6, 88, 103); C('plate', 252, 1212, 1, 103, 107)
  { const w = on('G', 372, 1218, 'S'); w.b('plate', 13, 41, 0, 22, 116, 162, 2); w.b('screenLit', 16, 38, 22, 22.2, 136, 156); w.b('grey', 25, 29, 22, 25, 124, 128, .5) }     // water purifier, right of its socket
  C('grey', 200, 1130 + 12, 11, .5, 32); C('hole', 200, 1142, 11.4, 32, 35)                          // bin

  // ---- small things around the house
  box('G', 'dark', 308, 388, 166, 214, .4, 1.6); box('G', 'cane', 312, 384, 170, 210, 1.6, 1.9)                                             // door mat
  { const w = on('G', 285, 223, 'S'); plate(w, -3.4, 3.4, 116, 124); w.disc('metal', 0, 120, 1.5, 1.2, 2, 18) }                            // door bell
  { const w = on('G', 23, 456, 'E'); w.disc('hole', 0, 185, 13.4, 0, 3, 36); w.disc('pure', 0, 185, 12.4, 2.9, 3.2, 36); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; w.disc('hole', Math.sin(a) * 10.6, 185 + Math.cos(a) * 10.6, i % 3 ? .45 : .9, 3.1, 3.4, 8) } w.b('hole', -.5, .5, 3.3, 3.6, 185, 194); w.b('hole', 0, 7, 3.3, 3.6, 184.6, 185.4); w.disc('red', 0, 185, .9, 3.3, 3.9) }   // clock

  // ---- skirting along every tiled-floor room, stopping at the doors
  for (const [, L, rects, finish] of rooms) if (finish === 'floor') for (const [x0, x1, y0, y1] of rects) for (const [key, ax, ay, bx, by, t = .23] of data.walls[L]) {
    const al = ay === by, c = al ? ay : ax, lo = al ? x0 : y0, hi = al ? x1 : y1
    for (const [edge, s] of al ? [[y0, 1], [y1, -1]] : [[x0, 1], [x1, -1]]) {
      if (Math.abs(c + s * t * 50 - edge) > 1.6) continue
      const gaps = data.doors.filter(d => d.w === key).map(d => [d.c - d.s / 2 - .5, d.c + d.s / 2 + .5]).sort((p, q) => p[0] - q[0])
      let u = Math.max(lo, (al ? ax : ay) - 12); const end = Math.min(hi, (al ? bx : by) + 12), p = c + s * t * 50
      const seg = (a, b) => { if (b - a > 3) box(L, 'skirt', ...(al ? [a, b, Math.min(p, p + s * 1.1), Math.max(p, p + s * 1.1)] : [Math.min(p, p + s * 1.1), Math.max(p, p + s * 1.1), a, b]), .4, 9) }
      for (const [a, b] of gaps) { if (b < u || a > end) continue; seg(u, Math.min(a, end)); u = Math.max(u, b) }
      seg(u, end)
    }
  }
  return { boards, lamps }
}
