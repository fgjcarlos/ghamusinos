// The bay of Baiona, drawn from scratch. Each entry of CAPAS is one transparent layer, back to front. Needs pincel.js.
const C = {
  creme: '#FBF0D9', pesego: '#F6C391', sol: '#F5B23E', toxo: '#EDB233', barro: '#CC6240', tella: '#D26A45', tellaS: '#8E3A2C',
  mar: '#1E5664', marF: '#0F3947', noite: '#0C2630', brétema: '#C9D6C8', cal: '#FAEFDC', calS: '#8FA9AF', pedra: '#B4C2BE', pedraS: '#54727B',
}
const HZ = 828
// Views of the same world. `cadrado` is the first illustration; the home uses the wide one and the tall one.
const VISTAS = {
  cadrado: { x0: 0, x1: 1225, y0: 0, sol: [683, 254], brillo: 470, illas: [0, 1],
    nubes: [[640, 330, 250, 17, 0.95], [800, 303, 130, 9, 0.8], [165, 112, 250, 26, 0.8], [455, 78, 180, 13, 0.7], [300, 134, 130, 8, 0.6], [930, 150, 190, 14, 0.7], [470, 640, 330, 12, 0.6], [210, 690, 260, 10, 0.55], [640, 706, 200, 8, 0.5]],
    gaivotas: [[764, 432, 17, -0.1], [673, 560, 24, 0.08], [716, 590, 14, -0.12], [560, 520, 11, 0]],
    barcos: [[214, 898, 30, 1], [90, 872, 17, -1, 1], [262, 972, 58, -1], [372, 1112, 66, -1, 1], [142, 1062, 104, 1]], plantas: [0, 0] },
  ancho: { x0: -800, x1: 1460, y0: 0, sol: [700, 300], brillo: 300, illas: [-120, 1.05],
    nubes: [[655, 384, 270, 18, 0.95], [830, 352, 140, 9, 0.8], [-560, 96, 300, 26, 0.7], [-120, 70, 240, 15, 0.7], [330, 120, 200, 13, 0.7], [960, 130, 210, 14, 0.7], [1330, 170, 200, 14, 0.6], [330, 668, 360, 12, 0.6], [-420, 640, 300, 10, 0.5], [640, 716, 200, 8, 0.5]],
    gaivotas: [[590, 520, 24, 0.08], [646, 556, 14, -0.12], [480, 486, 12, 0], [820, 500, 16, -0.1]],
    barcos: [[196, 900, 30, 1], [-250, 878, 20, -1, 1], [236, 978, 60, -1], [352, 1116, 68, -1, 1], [-70, 1052, 112, 1], [-420, 960, 46, -1]], plantas: [-560, 0] },
  alto: { x0: 325, x1: 1225, y0: -676, sol: [640, 420], brillo: 430, illas: [175, 1.1],
    nubes: [[600, 474, 230, 16, 0.95], [735, 446, 120, 8, 0.8], [520, -560, 260, 24, 0.7], [960, -590, 220, 16, 0.65], [1080, -330, 240, 18, 0.65], [420, 250, 200, 13, 0.6], [560, 664, 260, 11, 0.6]],
    gaivotas: [[520, 580, 24, 0.08], [576, 612, 14, -0.12], [800, 330, 17, -0.1]],
    barcos: [[372, 878, 26, 1], [398, 1100, 88, 1]], plantas: [330, 60] },
}
let V = VISTAS.cadrado

/* ---------- sky ---------- */
function ceo(c) {
  c.fillStyle = grad(c, 0, V.y0, 0, HZ + 10, [0, '#A3C8C8'], [0.3, '#CBDDCF'], [0.62, '#F4E7C6'], [0.85, '#F9D3A2'], [1, '#F5B885']); c.fillRect(V.x0, V.y0, V.x1 - V.x0, HZ + 10 - V.y0)
  const [sx, sy] = V.sol
  const todo = recta([[V.x0, V.y0], [V.x1, V.y0], [V.x1, HZ + 10], [V.x0, HZ + 10]])
  gran(c, todo, (k) => { mancha(k, sx, sy, 520, 520, '#FFF3CF', 0.85); mancha(k, sx, 800, 760, 200, '#FFDDA6', 0.7); mancha(k, V.x0, V.y0, 700, 260, '#83B2B8', 0.5) }, 0.35)
  for (const [r, a] of [[232, 0.16], [176, 0.22]]) { c.fillStyle = rgba('#FFE6A8', a); c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill() }
  const s = elipse(sx, sy, 124, 124)
  c.fillStyle = grad(c, sx - 43, sy - 124, sx + 37, sy + 124, '#FFD873', '#F6B441', '#F0913C'); c.fill(s.p)
  gran(c, s, (k) => { borde(k, s, -10, -22, 26, '#E8743A', 0.6); mancha(k, sx - 43, sy - 64, 90, 80, '#FFF0B8', 0.7) })
  for (const n of V.nubes) nube(c, ...n)
  for (const g of V.gaivotas) gaivota(c, ...g)
}
function nube(c, x, y, w, h, a, cor = '#FFF6E2', som = '#EDBE97') { // long flat-bottomed cloud
  const r = semilla(x * 7 + y), n = 7, pts = [[x - w / 2, y, 1]]
  for (let i = 1; i < n; i++) { const t = i / n; pts.push([x - w / 2 + w * t, y - h * Math.sin(Math.PI * t) ** 0.8 * (0.6 + r() * 0.6)]) }
  pts.push([x + w / 2, y, 1], [x + w * 0.2, y + h * 0.2], [x - w * 0.2, y + h * 0.16])
  const f = forma(pts); c.save(); c.globalAlpha = a
  corpo(c, f, { cor, sombra: som, s: h * 0.6, o: [0.1, 0.8], as: 0.7 }); c.restore()
}
function gaivota(c, x, y, s, r) {
  c.save(); c.translate(x, y); c.rotate(r); c.scale(s / 20, s / 20)
  c.fillStyle = '#FFF8EA'; c.fill(new Path2D('M-22-5C-15-12-6-9 0 0C6-9 15-13 23-8C15-8 7-3 2 5C0 7-3 6-3 4C-7-3-14-6-22-5Z'))
  c.fillStyle = '#2E5A66'; c.fill(new Path2D('M-22-5C-15-12-9-10-5-6C-11-8-16-7-22-5ZM23-8C16-13 9-11 5-7C11-10 16-9 23-8Z')); c.restore()
}

/* ---------- islands and sea ---------- */
function illas(c) {
  c.save(); c.translate(V.illas[0], HZ * (1 - V.illas[1])); c.scale(V.illas[1], V.illas[1])
  const d = (pts, a, b) => {
    const f = forma(pts); c.fillStyle = grad(c, 0, 720, 0, HZ, a, b); c.fill(f.p)
    gran(c, f, (k) => { borde(k, f, -12, 4, 12, '#6C98A2', 0.55); borde(k, f, -5, 7, 5, '#FCE3BC', 0.75); mancha(k, (f.b[0] + f.b[2]) / 2, HZ, 220, 34, '#F8D3A8', 0.9) })
  }
  d([[352, HZ + 4, 1], [366, 806], [392, 796], [430, 802], [462, 816], [492, HZ + 4, 1]], '#BCCBC2', '#EFD0AC')
  d([[272, HZ + 4, 1], [282, 792], [300, 772], [322, 767], [346, 783], [372, 806], [404, HZ + 4, 1]], '#9DB9B8', '#E6C7A6')
  d([[36, HZ + 4, 1], [44, 786], [60, 758], [84, 750], [108, 764], [132, 778], [158, HZ + 4, 1]], '#94B3B5', '#E2C4A5')
  d([[140, HZ + 4, 1], [156, 772], [172, 738], [196, 726], [222, 734], [244, 756], [272, 776], [298, 806], [322, HZ + 4, 1]], '#86A9AE', '#DDBFA2')
  c.fillStyle = '#FFF6E2'; c.fillRect(194.5, 716, 4, 12); c.fillStyle = C.barro; c.fillRect(194.5, 712, 4, 4); c.restore() // the lighthouse of the Cíes
}
function mar(c) {
  const f = recta([[V.x0, HZ], [V.x1, HZ], [V.x1, H], [V.x0, H]])
  c.fillStyle = grad(c, 0, HZ, 0, 1190, [0, '#E3B791'], [0.035, '#94AFA6'], [0.16, '#4B8389'], [0.45, C.mar], [1, C.marF]); c.fillRect(V.x0, HZ, V.x1 - V.x0, H - HZ)
  gran(c, f, (k) => { mancha(k, V.brillo + 70, 850, 420, 80, '#FFDDA8', 0.55); mancha(k, V.x0, 1150, 700, 200, '#0B2F3D', 0.7) })
  const r = semilla(5)
  for (let i = 0; i < 9; i++) { // long swells, wider towards the viewer
    const y = HZ + 12 + i * i * 3.6 + i * 12, amp = 1.8 + i * 1.7, l = 80 + i * 34, ph = r() * 400, pts = []
    for (let x = V.x0 - 60; x <= V.x1 + l; x += l) pts.push([x, y + Math.sin((x + ph) / l * 2.1) * amp])
    const b = forma([...pts, [V.x1 + 60, y + 14 + i * 5, 1], [V.x0 - 60, y + 14 + i * 5, 1]])
    gran(c, b, (k) => { k.fillStyle = grad(k, 0, y - amp, 0, y + 12 + i * 5, rgba(i < 4 ? '#F5D9AE' : '#6FA9AA', 0.5 - i * 0.02), rgba('#6FA9AA', 0)); k.fillRect(V.x0 - 60, y - 20, V.x1 - V.x0 + 120, 60 + i * 6) }, 0.7)
  }
  for (let i = 0; i < (V.x0 < 0 ? 480 : 300); i++) { // glitter: lens-shaped dashes, dense under the light
    const t = r() ** 1.5, y = HZ + 5 + t * 330, x = V.brillo + (r() + r() + r() - 1.5) * ((V.x0 < 0 ? 420 : 240) + t * 520), w = (3 + t * 26) * (0.5 + r()), h = 0.7 + t * 2.1
    c.fillStyle = rgba(r() < 0.7 ? '#FFE9C2' : '#F6C084', (0.9 - t * 0.5) * (0.45 + r() * 0.5))
    c.fill(new Path2D(`M${x - w} ${y}Q${x} ${y - h * 2} ${x + w} ${y}Q${x} ${y + h} ${x - w} ${y}Z`))
  }
}

/* ---------- hill ---------- */
const CRISTA = [[700, 850], [752, 806], [800, 762], [842, 700], [872, 640], [908, 588], [942, 540], [962, 482], [1000, 424], [1040, 366], [1066, 306], [1098, 256], [1134, 232], [1172, 244], [1212, 270], [1262, 302], [1330, 326], [1400, 376], [1500, 440, 1]]
const LOMA2 = [[640, 1230], [700, 1090], [770, 960], [850, 858], [950, 772], [1060, 716], [1160, 664], [1245, 606], [1340, 556], [1500, 500, 1]]
const LOMA3 = [[780, 1240], [838, 1130], [900, 1056], [990, 1000], [1090, 960], [1180, 902], [1260, 856], [1360, 818], [1500, 790, 1]]
const yDe = (pts, x) => { const s = mostrar(pts, 10); for (let i = 1; i < s.length; i++) if (s[i][0] >= x) return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (x - s[i - 1][0]) / (s[i][0] - s[i - 1][0] || 1); return s.at(-1)[1] }
function monte(c) {
  // distant hills behind the village
  const lonxe = forma([[560, 836, 1], [620, 812], [690, 780], [760, 716], [830, 668], [900, 640], [1000, 700], [1000, 860, 1]])
  corpo(c, lonxe, { cor: grad(c, 0, 640, 0, 836, '#A9C0B0', '#EBCFA6'), sombra: '#7FA39F', luz: '#FBE6BC', s: 18, as: 0.4 })
  const f = forma([...CRISTA, [1500, 1290, 1], [430, 1290, 1], [446, 1180, 1], [470, 1080], [500, 1010], [548, 950], [610, 900]])
  c.fillStyle = grad(c, 860, 300, 1080, 1100, [0, '#A5B57E'], [0.3, '#7C9C72'], [0.6, '#547F66'], [1, '#2F5F57']); c.fill(f.p)
  gran(c, f, (k) => {
    borde(k, f, 34, 16, 26, '#F3D689', 0.8)
    mancha(k, 1280, 500, 240, 330, '#2F665C', 0.85); mancha(k, 1500, 560, 200, 300, '#2F665C', 0.8); mancha(k, 520, 1180, 260, 160, '#1C4A4A', 0.75)
    mancha(k, 640, 1010, 180, 90, '#A7B878', 0.5, -0.5)
  })
  // folds of the slope: each one lit on its left edge
  const dobra = (pts, a = 0.7) => { const g = forma(pts); gran(c, g, (k) => { const [x0, , x1] = g.b; k.fillStyle = grad(k, x0, 0, x1, 0, rgba('#234F4B', a), rgba('#234F4B', 0)); k.fillRect(x0, g.b[1], x1 - x0, g.b[3] - g.b[1]) }, 0.65) }
  dobra([[1136, 240, 1], [1150, 330], [1122, 420], [1150, 520], [1126, 640], [1150, 740, 1], [1240, 700, 1], [1240, 300, 1]], 0.75)
  dobra([[1052, 372, 1], [1060, 440], [1040, 520], [1066, 600], [1046, 720, 1], [1130, 700], [1110, 560], [1096, 450]], 0.5)
  dobra([[944, 560, 1], [958, 630], [940, 700], [960, 780, 1], [1036, 740], [1010, 640]], 0.45)
  dobra([[610, 960, 1], [590, 1040], [560, 1120], [548, 1210, 1], [700, 1200], [720, 1060], [690, 960]], 0.4)
  dobra([[1336, 340, 1], [1350, 420], [1326, 520], [1350, 640, 1], [1500, 640, 1], [1500, 450, 1]], 0.6)
  herba(c, f, 520, 21, (x, y) => mix('#C9CC8A', '#6F9A78', Math.min(1, y / 1100)))
  // the path
  const cam = [[772, 846], [806, 806], [866, 776], [930, 748], [958, 712], [926, 676], [922, 636], [986, 604], [1036, 574], [1022, 534], [996, 500], [1030, 464], [1084, 436], [1092, 402], [1066, 370], [1082, 334], [1120, 308], [1132, 276], [1134, 236]]
  const som = cinta(cam.map(([x, y]) => [x + 1.5, y + 3]), (t) => 13 - 9.5 * t); c.fillStyle = rgba('#1E4A45', 0.4); c.fill(som.p)
  const v = cinta(cam, (t) => 10.5 - 7.6 * t); c.fillStyle = grad(c, 0, 850, 0, 240, '#F0B036', '#FFDF8C'); c.fill(v.p)
  // summit post
  c.fillStyle = C.cal; c.fillRect(1131, 216, 6, 19); c.fillStyle = C.calS; c.fillRect(1134.4, 216, 2.6, 19)
  bosque(c, CRISTA, [[812, 100], [838, 116], [866, 104], [902, 96], [884, 122]], 0.32, 31)
  bosque(c, CRISTA, [[1004, 96], [1026, 112], [1052, 92], [1082, 78]], 0.18, 32)
  arbores(c, [[1150, 560, 84], [1184, 540, 92], [1212, 560, 80], [1168, 590, 90]], 0.3, 33)
  bosque(c, CRISTA, [[1290, 84], [1312, 98], [1392, 92], [1420, 108]], 0.24, 35); arbores(c, [[1300, 560, 92], [1340, 530, 84], [1400, 560, 100], [1440, 530, 92]], 0.34, 36)
  arbores(c, [[962, 802, 104], [992, 790, 126], [1022, 770, 108], [900, 834, 112], [868, 850, 96]], 0.5, 34)
}
function loma2(c) {
  const f = forma([...LOMA2, [1500, 1290, 1], [620, 1290, 1]])
  c.fillStyle = grad(c, 820, 760, 1040, 1230, '#6E9468', '#3D6D59', '#1D4B49'); c.fill(f.p)
  gran(c, f, (k) => { borde(k, f, 26, 22, 22, '#DCCB7E', 0.75); mancha(k, 1260, 920, 300, 260, '#173F41', 0.8); mancha(k, 760, 1230, 200, 170, '#123A3F', 0.8) })
  herba(c, f, 330, 22, () => '#86A873')
  arbores(c, [[1070, 740, 148], [1106, 722, 172], [1142, 716, 140], [1196, 690, 178], [1228, 680, 150]], 0.62, 41)
  arbores(c, [[1290, 652, 168], [1330, 622, 150], [1392, 640, 178], [1440, 610, 160]], 0.62, 44)
  arbores(c, [[832, 912, 84], [806, 938, 74]], 0.62, 42)
}
function loma3(c) {
  const f = forma([...LOMA3, [1500, 1290, 1], [760, 1290, 1]])
  c.fillStyle = grad(c, 900, 1000, 1080, 1250, '#34645A', '#1B4648', '#102F39'); c.fill(f.p)
  gran(c, f, (k) => { borde(k, f, 20, 20, 18, '#A9B270', 0.7) })
  herba(c, f, 220, 23, () => '#5F8A6B')
  arbores(c, [[1210, 924, 236], [1168, 942, 212], [1112, 966, 226], [1064, 984, 188], [956, 1034, 232], [990, 1022, 176]], 0.92, 43)
  arbores(c, [[1286, 900, 226], [1330, 878, 200], [1398, 886, 240], [1446, 862, 210]], 0.92, 45)
}
function herba(c, f, n, s, cor) { // short lit strokes that follow the slope
  const r = semilla(s); c.save(); c.clip(f.p); c.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const x = f.b[0] + r() * (f.b[2] - f.b[0]), y = f.b[1] + r() * (f.b[3] - f.b[1]), l = 5 + r() * 13
    c.strokeStyle = rgba(cor(x, y), 0.12 + r() * 0.32); c.lineWidth = 0.8 + r() * 1.1
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y - l * 0.45, x + l, y - l * 0.6); c.stroke()
  }
  c.restore()
}

/* ---------- trees: stone pines ---------- */
const bosque = (c, liña, xs, d, s) => arbores(c, xs.map(([x, h]) => [x, yDe(liña, x) + 7, h]), d, s)
function arbores(c, l, d, s) { [...l].sort((a, b) => a[1] - b[1]).forEach(([x, y, h], i) => piñeiro(c, x, y, h, d, s * 100 + i)) }
function piñeiro(c, x, y, h, d, s) { // d: 0 far (pale, warm) to 1 near (dark, saturated)
  const r = semilla(s), inc = (r() - 0.35) * h * 0.16, cx = x + inc, cy = y - h
  const tr = mix('#6C7F70', '#122C34', Math.min(1, d + 0.15)), luzT = mix('#E8C48C', '#C77B4C', d)
  const osc = mix('#5E8A70', '#123A3D', d), med = mix('#83A577', '#2F6654', d), cla = mix('#C6CB8A', '#8FAE6B', d), bri = mix('#FBE7A6', '#EBCB74', d)
  const g = (h * 0.055) * (0.9 + r() * 0.3)
  const pol = (pts, a, b) => { const t = cinta(pts, (q) => a + (b - a) * q, 6); c.fillStyle = tr; c.fill(t.p); c.save(); c.clip(t.p); borde(c, t, a * 0.26, 0, 0, luzT, 0.85 - d * 0.3); c.restore() }
  pol([[x, y], [x + inc * 0.15, y - h * 0.35], [cx - inc * 0.2, y - h * 0.62], [cx, cy + h * 0.12]], g * 1.35, g * 0.7)
  pol([[x + inc * 0.35, y - h * 0.5], [cx - h * 0.09, y - h * 0.66], [cx - h * 0.2, cy + h * 0.2]], g * 0.6, g * 0.3)
  pol([[x + inc * 0.5, y - h * 0.56], [cx + h * 0.1, y - h * 0.7], [cx + h * 0.19, cy + h * 0.17]], g * 0.6, g * 0.3)
  const w = h * (0.34 + r() * 0.06)
  const copa = (px, py, rx, ry, cor, so, lu, al) => {
    const n = 9, pts = []
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.2, k = 0.9 + r() * 0.2, sy = Math.sin(a); pts.push([px + Math.cos(a) * rx * k, py + (sy > 0 ? sy * 0.55 : sy) * ry * k]) }
    corpo(c, forma(pts), { cor, sombra: so, luz: lu, s: ry * 0.75, as: 0.85, al, filo: Math.max(0.7, ry * 0.05) })
  }
  copa(cx + w * 0.3, cy + h * 0.13, w * 0.62, h * 0.11, osc, mix(osc, '#0A2229', 0.4), med, 0.5)
  copa(cx - w * 0.42, cy + h * 0.14, w * 0.58, h * 0.11, mix(osc, med, 0.5), osc, cla, 0.6)
  copa(cx + w * 0.42, cy + h * 0.04, w * 0.56, h * 0.13, med, osc, cla, 0.6)
  copa(cx - w * 0.22, cy + h * 0.03, w * 0.66, h * 0.16, mix(med, cla, 0.25), osc, bri, 0.75)
  copa(cx + w * 0.12, cy - h * 0.05, w * 0.5, h * 0.11, mix(med, cla, 0.45), med, bri, 0.8)
}

/* ---------- village and castle ---------- */
function casa(c, x, y, wf, wl, h, { cal = C.cal, t = C.tella, v = 2, porta = 0, ch = 1 } = {}) {
  // x, y: nearest bottom corner. Gable to the left (lit), long side to the right (shade).
  const k = 0.2, q = 0.13, tel = wf * 0.4
  const A = [x, y], B = [x - wf, y - wf * k], D = [x + wl, y - wl * q], up = ([a, b], m) => [a, b - m]
  const cu = [x - wf / 2, y - wf * k / 2 - h - tel], cu2 = [cu[0] + wl, cu[1] - wl * q]
  const fr = recta([A, B, up(B, h), cu, up(A, h)]), la = recta([A, D, up(D, h), up(A, h)])
  c.fillStyle = grad(c, x - wf, y - h, x, y, '#FFF8E8', cal); c.fill(fr.p)
  gran(c, fr, (g) => { mancha(g, x - wf * 0.4, y, wf, h * 0.6, '#E2B78F', 0.7) })
  c.fillStyle = grad(c, x, 0, x + wl, 0, '#A3B7B8', '#7C99A1'); c.fill(la.p)
  gran(c, la, (g) => { g.fillStyle = grad(g, 0, y - h - wl * q, 0, y - h * 0.4, rgba('#3E6470', 0.75), rgba('#3E6470', 0)); g.fillRect(la.b[0], la.b[1], 400, 400); mancha(g, x + wl, y, wl * 0.8, h * 0.5, '#D9BF9F', 0.5) })
  c.fillStyle = '#E9DCC4'; c.fill(recta([A, up(A, h), [x + 2.2, y - h - 0.3], [x + 2.2, y - 0.3]]).p) // corner stones
  // openings, in perspective on each wall
  const oco = (o, dx, dy, a, b, w2, h2, cor) => { const s = dy / dx, p = (u, m) => [o[0] + u, o[1] + u * s - m]; c.fillStyle = cor[1]; c.fill(recta([p(a - 1, b - 1), p(a + w2 + 1, b - 1), p(a + w2 + 1, b + h2 + 1), p(a - 1, b + h2 + 1)]).p); c.fillStyle = cor[0]; c.fill(recta([p(a, b), p(a + w2, b), p(a + w2, b + h2), p(a, b + h2)]).p) }
  for (let i = 0; i < v; i++) oco(A, wl, -wl * q, wl * (i + 0.5) / v - 3, h * 0.42, 6, h * 0.3, [i % 3 === 1 || casa.acesa ? '#FFCB6B' : '#173F4C', '#C9D2CB'])
  if (porta) oco(A, -wf, -wf * k, -wf * 0.42, 0, 7, h * 0.48, ['#1F5664', '#DCC6A4']); else oco(A, -wf, -wf * k, -wf * 0.62, h * 0.38, 6, h * 0.3, ['#1F5664', '#DCC6A4'])
  // roof with a small overhang
  const e = 3, T = recta([[x - 1, y - h + e], [x + wl + e, y - h - wl * q + e - 1], [cu2[0] + e, cu2[1] - 1.5], [cu[0] - e, cu[1] - 1.5]])
  c.fillStyle = grad(c, cu[0], cu[1], x + wl * 0.6, y - h, mix(t, '#F7B27A', 0.45), t, mix(t, C.tellaS, 0.35)); c.fill(T.p)
  gran(c, T, (g) => { mancha(g, x + wl, y - h - 4, wl * 0.8, tel * 1.1, C.tellaS, 0.75) })
  c.save(); c.clip(T.p); c.strokeStyle = rgba(C.tellaS, 0.28); c.lineWidth = 0.9
  for (let u = 4; u < wl + 10; u += 5.5) { c.beginPath(); c.moveTo(cu[0] + u, cu[1] - u * q - 2); c.lineTo(x + u, y - h - u * q + 5); c.stroke() }
  c.restore()
  c.fillStyle = '#F3BE93'; c.fill(recta([[x - 1, y - h + e], [cu[0] - e, cu[1] - 1.5], [cu[0] - e + 1.5, cu[1] - 4], [x + 2.5, y - h + 0.5]]).p)
  c.fillStyle = C.tellaS; c.fill(recta([[cu[0] - e, cu[1] - 1.5], [x - wf - e, y - wf * k - h + 3], [x - wf - e, y - wf * k - h + 0.4], [cu[0] - e, cu[1] - 4.5]]).p)
  if (ch) { const a = cu[0] + wl * 0.6, b = cu[1] - wl * 0.6 * q; c.fillStyle = C.cal; c.fillRect(a, b - 9, 4, 13); c.fillStyle = C.calS; c.fillRect(a + 4, b - 9, 4, 14); c.fillStyle = C.tellaS; c.fillRect(a - 1, b - 11, 10, 2.4) }
}
function torre(c, x, y, a, b, h, { ameas = 3, cor = '#F3E6CD' } = {}) { // battlemented tower; x, y: nearest bottom corner
  const F = recta([[x, y], [x - a, y - a * 0.16], [x - a, y - h - a * 0.02], [x, y - h]]), L = recta([[x, y], [x + b, y - b * 0.12], [x + b, y - h - b * 0.02], [x, y - h]])
  const m = 5.5
  for (let i = 0; i < ameas; i++) {
    const u = a / ameas, w = b / ameas; c.fillStyle = cor; c.fillRect(x - a + i * u, y - h - m - 1, u * 0.6, m + 3); c.fillStyle = '#7F9CA3'; c.fillRect(x + i * w + w * 0.3, y - h - m - 1, w * 0.62, m + 3)
  }
  c.fillStyle = grad(c, x - a, 0, x, 0, '#FFF6E3', cor); c.fill(F.p); gran(c, F, (g) => mancha(g, x - a * 0.4, y, a, h * 0.7, '#CDA682', 0.6))
  c.fillStyle = grad(c, 0, y - h, 0, y, '#86A2A8', '#5F808A'); c.fill(L.p); gran(c, L, (g) => mancha(g, x + b, y - h, b * 1.2, h * 0.7, '#35596A', 0.6))
}
function pena(c, pts, { plano, fendas = [], ...o } = {}) { // granite block: planos in shade and cracks
  const f = forma(pts); corpo(c, f, { cor: '#A9B9B4', sombra: '#39616D', luz: '#FBE3BD', s: 15, as: 0.8, al: 0.8, filo: 1.1, ...o })
  if (plano) { const q = forma(plano); c.save(); c.clip(f.p); c.fillStyle = rgba('#54757F', 0.55); c.fill(q.p); gran(c, q, (k) => borde(k, q, -14, -16, 14, '#234D5B', 0.8)); borde(c, q, 1, 0.6, 0, '#D8D9C8', 0.35); c.restore() }
  c.save(); c.clip(f.p); c.lineCap = 'round'
  for (const g of fendas) for (const [d, k] of [[1.1, rgba('#FBE9CC', 0.55)], [0, rgba('#264E5B', 0.8)]]) { const v = cinta(g.map(([x, y]) => [x + d, y + d]), (t) => 1.9 - 1.4 * t, 6); c.fillStyle = k; c.fill(v.p) }
  c.restore()
}
function vila(c) {
  // rocks and foam along the shore below the slope
  pena(c, [[462, 1100, 1], [468, 1084], [482, 1076, 1], [498, 1084], [506, 1102, 1]], { s: 6, plano: [[484, 1074, 1], [480, 1088, 1], [488, 1106, 1], [512, 1106, 1], [506, 1078, 1]] })
  pena(c, [[424, 1158, 1], [432, 1134], [452, 1120, 1], [476, 1128], [492, 1160, 1]], { s: 9, cor: '#9DB1AF', plano: [[454, 1118, 1], [446, 1138, 1], [458, 1164, 1], [500, 1164, 1], [490, 1122, 1]] })
  c.strokeStyle = rgba('#FFF3DA', 0.7); c.lineCap = 'round'; c.lineWidth = 1.8; for (const [a, b, l] of [[440, 1103, 44], [402, 1160, 58], [462, 1052, 26]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + l / 2, b + 3, a + l, b); c.stroke() }
  // Monterreal: headland, rocks and wall
  c.fillStyle = rgba('#0B2F3D', 0.45); c.fill(elipse(440, 985, 122, 10).p)
  pena(c, [[330, 976, 1], [348, 944], [372, 926], [388, 898], [420, 882], [480, 872], [560, 868], [640, 880], [640, 960], [580, 976, 1], [460, 984]], { s: 30, o: [0.7, 0.5] })
  // curtain wall with battlements
  const m = recta([[452, 896], [452, 852], [600, 838], [600, 896]])
  for (let i = 0; i < 13; i++) { c.fillStyle = '#C9CDBF'; c.fillRect(456 + i * 11, 846.5 - i * 1.04, 6.4, 8) }
  c.fillStyle = grad(c, 452, 0, 600, 0, '#DAD6C2', '#9FB3B0'); c.fill(m.p); gran(c, m, (k) => { mancha(k, 520, 900, 110, 34, '#56757D', 0.8) })
  c.strokeStyle = rgba('#56757D', 0.3); c.lineWidth = 0.9; for (const [a, b, l] of [[470, 868, 12], [492, 878, 16], [500, 860, 10], [528, 866, 14], [476, 884, 9]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(a + l, b - l * 0.09); c.stroke() }
  torre(c, 432, 906, 30, 26, 92)
  c.fillStyle = '#1F4E5B'; c.fill(new Path2D('M413 846q0-7 4-7t4 7v9l-8-1z')); c.fillRect(443, 858, 2.4, 12)
  c.strokeStyle = '#2E4F58'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(432, 808); c.lineTo(432, 778); c.stroke() // flag
  c.fillStyle = C.barro; c.fill(new Path2D('M432 779c8-4 12 4 22 0v11c-10 4-14-4-22 0z'))
  pena(c, [[350, 980, 1], [354, 952], [372, 934, 1], [392, 914], [418, 908, 1], [438, 922], [450, 946], [456, 982, 1]], { plano: [[418, 906, 1], [410, 938, 1], [426, 960, 1], [420, 990, 1], [470, 990, 1], [460, 900, 1]], fendas: [[[372, 934], [384, 948], [380, 964], [390, 982]]] })
  pena(c, [[426, 988, 1], [434, 954], [452, 926, 1], [482, 902], [506, 906, 1], [530, 926], [540, 950, 1], [548, 984, 1]], { cor: '#9FB2AF', plano: [[506, 902, 1], [492, 936, 1], [512, 958, 1], [500, 992, 1], [560, 992, 1], [556, 910, 1]], fendas: [[[452, 926], [464, 944], [458, 966], [468, 986]], [[464, 944], [480, 950], [492, 936]]] })
  pena(c, [[530, 988, 1], [538, 956], [554, 930, 1], [580, 914], [600, 922, 1], [616, 944], [622, 972, 1], [580, 984, 1]], { cor: '#90A7A7', plano: [[600, 918, 1], [582, 946, 1], [596, 990, 1], [640, 990, 1], [636, 920, 1]], fendas: [[[554, 930], [566, 950], [560, 982]]] })
  pena(c, [[316, 986, 1], [324, 970], [340, 962, 1], [358, 966], [370, 986, 1]], { s: 7, plano: [[342, 960, 1], [338, 974, 1], [346, 990, 1], [376, 990, 1], [370, 962, 1]] })
  // pier
  const p1 = recta([[396, 1016], [506, 991], [514, 1001], [402, 1030]]), p2 = recta([[402, 1030], [514, 1001], [508, 1016], [402, 1046]])
  c.fillStyle = grad(c, 396, 0, 520, 0, '#F6E5C8', '#C9CDBD'); c.fill(p1.p); c.fillStyle = '#5B7F88'; c.fill(p2.p); gran(c, p2, (k) => mancha(k, 440, 1046, 90, 16, '#173F4C', 0.8))
  c.fillStyle = C.cal; c.fillRect(403, 1000, 5, 20); c.fillStyle = C.barro; c.fillRect(402, 996, 7, 6)
  pena(c, [[500, 1012, 1], [508, 996], [526, 988, 1], [544, 996], [552, 1016, 1]], { s: 7, cor: '#9DB1AF', plano: [[526, 986, 1], [522, 1000, 1], [530, 1020, 1], [560, 1020, 1], [552, 990, 1]] })
  c.strokeStyle = rgba('#FFF3DA', 0.8); c.lineCap = 'round'; for (const [a, b, l, g] of [[312, 984, 60, 2], [392, 989, 80, 2.4], [350, 995, 34, 1.4]]) { c.lineWidth = g; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + l / 2, b + 3, a + l, b); c.stroke() }
  // trees and shade behind the houses
  arbores(c, [[600, 846, 76], [760, 812, 84]], 0.5, 51)
  // bell tower
  const tx = 676, ty = 830
  torre(c, tx, ty, 15, 15, 88, { ameas: 0 }); c.fillStyle = '#1F4E5B'; c.fill(new Path2D(`M${tx - 11} ${ty - 66}v-9q3.500-7 7 0v10z`)); c.fill(new Path2D(`M${tx + 4} ${ty - 66}v-9q3.500-7 7 0v8z`))
  c.fillStyle = '#F0A877'; c.fill(recta([[tx - 17, ty - 88], [tx, ty - 86], [tx, ty - 116]]).p); c.fillStyle = '#A94A34'; c.fill(recta([[tx, ty - 86], [tx + 17, ty - 88], [tx, ty - 116]]).p)
  c.fillStyle = '#2E4F58'; c.fillRect(tx - 0.7, ty - 126, 1.4, 11); c.fillRect(tx - 3, ty - 123, 6, 1.3)
  const casas = [
    [588, 838, 26, 44, 26], [650, 832, 28, 42, 28, { t: '#C65C3C' }], [716, 824, 28, 46, 40], [772, 812, 24, 34, 26, { t: '#D9764C' }],
    [566, 868, 30, 46, 30, { t: '#DB7A50' }], [628, 864, 30, 52, 42, { cal: '#F7D9B4' }], [700, 856, 32, 50, 34, { t: '#C65C3C', cal: '#F6DDBB' }], [762, 844, 26, 40, 30],
    [588, 906, 36, 58, 34, { v: 2, porta: 1 }], [668, 900, 36, 60, 46, { v: 3, t: '#DB7A50', porta: 1 }], [752, 888, 34, 52, 38, { v: 2, porta: 1, t: '#C65C3C' }],
  ]
  for (const [x, y, a, b, h, o] of casas) casa(c, x, y, a, b, h, o)
  // hedges settle the houses on the ground
  const r = semilla(61)
  for (let i = 0; i < 26; i++) { const x = 552 + i * 10.4, y = 913 - (i > 11 ? (i - 11) * 1.7 : 0) + r() * 6, s = 6 + r() * 8; corpo(c, elipse(x, y, s * 1.2, s * 0.8), { cor: '#4F7D61', sombra: '#1B4A4A', luz: '#DCCB7E', s: s * 0.7, filo: 0.6 }) }
}

/* ---------- boats ---------- */
function barco(c, x, y, s, { e = 1, vela = '#FFF6E4', casco = C.barro } = {}) {
  c.save(); c.translate(x, y); c.scale(s * e / 100, s / 100)
  const dib = (k) => {
    const v1 = forma([[-3, -148, 1], [22, -104], [50, -54], [62, -26, 1], [30, -20], [-1, -22, 1], [3, -80]]), v2 = forma([[-9, -138, 1], [-30, -86], [-58, -24, 1], [-34, -22], [-10, -28, 1], [-14, -80]])
    const L = e > 0 ? 1 : -1
    corpo(k, v2, { cor: vela, sombra: '#E2A878', s: 16, o: [0.8 * L, 0.3], as: 0.6 }); corpo(k, v1, { cor: grad(k, -5, 0, 62, 0, vela, '#C9D3CB'), sombra: '#5F8790', s: 26, o: [0.8 * L, 0.2], as: 0.7 })
    k.fillStyle = '#3A2A2A'; k.fillRect(-7.5, -152, 3.4, 150)
    const h = forma([[-72, -20, 1], [-40, -11], [0, -8], [44, -12], [78, -26, 1], [66, 4], [44, 16, 1], [-44, 16, 1], [-62, 2]])
    corpo(k, h, { cor: casco, sombra: casco === C.barro ? '#6B2A26' : '#0F3947', luz: casco === C.barro ? '#F5A874' : '#A9CBC4', s: 14, o: [0.5 * L, 0.8] })
    k.save(); k.clip(h.p); k.strokeStyle = C.cal; k.lineWidth = 3.4; k.beginPath(); k.moveTo(-74, -13); k.quadraticCurveTo(0, 2, 80, -19); k.stroke(); k.restore()
  }
  // broken reflection
  const t = lenzo(c.canvas.width, c.canvas.height), k = t.getContext('2d'); k.setTransform(c.getTransform()); k.transform(1, 0, 0, -0.62, 0, 26); dib(k)
  k.globalCompositeOperation = 'destination-out'; k.setTransform(c.getTransform()); for (let i = 0; i < 16; i++) { k.fillStyle = `rgba(0,0,0,${0.35 + i * 0.045})`; k.fillRect(-120, 19 + i * 7, 240, 3 + i * 0.35) }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.4; c.drawImage(t, 0, 0); c.restore()
  dib(c)
  c.strokeStyle = rgba('#FFF3DA', 0.75); c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-70, 17); c.quadraticCurveTo(0, 22, 74, 16); c.moveTo(56, 25); c.lineTo(100, 24); c.moveTo(-96, 24); c.lineTo(-62, 25); c.stroke()
  c.restore()
}
function barcos(c) { for (const b of V.barcos) barcoN(c, b) }
const barcoN = (c, [x, y, s, e, azul]) => barco(c, x, y, s, azul ? { e, casco: '#3C7F88' } : { e })

/* ---------- foreground ---------- */
function fento(c, x, y, l, ang, cor, luz) { // arching fern frond with separate leaflets
  const cx = Math.cos(ang), sy = Math.sin(ang), eixo = mostrar([[0, 0], [cx * 0.4, sy * 0.52], [cx * 0.85, sy * 0.84], [cx * 1.28, sy * 0.8]].map(([a, b]) => [x + a * l, y + b * l]), 7), n = eixo.length
  for (let i = 3; i < n; i++) {
    const [a, b] = eixo[i - 1], [px, py] = eixo[i], d = Math.atan2(py - b, px - a), t = i / n, w = l * 0.25 * Math.min(1, t * 3.2) * (1 - t) ** 0.62 + 3, g = l * 0.017 * (1.15 - t * 0.6)
    for (const s of [-1, 1]) {
      const q = d + s * (1.12 - t * 0.35), ux = Math.cos(q), uy = Math.sin(q), ex = px + ux * w, ey = py + uy * w + w * 0.12
      c.fillStyle = mix(uy < 0 ? luz : cor, '#D8C878', uy < 0 ? t * 0.35 : 0)
      c.fill(new Path2D(`M${px} ${py}Q${px + ux * w * 0.45 - uy * g * 1.9} ${py + uy * w * 0.45 + ux * g * 1.9} ${ex} ${ey}Q${px + ux * w * 0.45 + uy * g * 1.9} ${py + uy * w * 0.45 - ux * g * 1.9} ${px} ${py}Z`))
    }
  }
  const v = cinta(eixo.filter((_, i) => i % 3 === 0), (t) => 3 - 2.4 * t, 4); c.fillStyle = mix(luz, '#D8C878', 0.3); c.fill(v.p)
}
function toxo(c, x, y, s, sem) { // gorse: spiny sprays with blossom towards the light
  const r = semilla(sem)
  for (let i = 0; i < 34; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.3, l = s * (0.55 + r() * 0.5), ex = x + Math.cos(a) * l * 0.95, ey = y + Math.sin(a) * l, cv = (r() - 0.5) * 14
    const v = cinta([[x + (r() - 0.5) * s * 0.7, y + 6], [(x + ex) / 2 + cv, (y + ey) / 2], [ex, ey]], (t) => 3.6 - 3 * t, 6); c.fillStyle = mix('#123A3D', '#4E8061', r()); c.fill(v.p)
    c.strokeStyle = mix('#1B4A48', '#7FA56C', r()); c.lineWidth = 1
    for (let j = 0; j < 9; j++) { const t = 0.3 + j * 0.075, px = x + (ex - x) * t + cv * (1 - t), py = y + (ey - y) * t, b = a + (j % 2 ? 0.8 : -0.8); c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(b) * 8, py + Math.sin(b) * 8); c.stroke() }
    if (r() < 0.85) for (let j = 0; j < 7; j++) { const t = 0.62 + r() * 0.4, z = 2 + r() * 2.7, px = x + (ex - x) * t + (r() - 0.5) * 9, py = y + (ey - y) * t + (r() - 0.5) * 7; c.fillStyle = '#C9801F'; c.fill(elipse(px + 0.8, py + 1.1, z, z * 0.85).p); c.fillStyle = r() < 0.45 ? '#FFDD78' : C.toxo; c.fill(elipse(px, py, z, z * 0.8, r() * 3).p) }
  }
}
function primeiro(c) {
  const f = forma([[V.x0 - 20, 1160, 1], ...(V.x0 < 0 ? [[-600, 1178], [-330, 1186], [-100, 1176]] : []), [90, 1172], [240, 1180], [420, 1184], [600, 1196], [760, 1222], [900, 1226], [1500, 1200, 1], [1500, 1300, 1], [V.x0 - 20, 1300, 1]])
  c.fillStyle = grad(c, 0, 1160, 0, H, '#174550', C.noite); c.fill(f.p); gran(c, f, (k) => { borde(k, f, 4, 12, 9, '#7FA06C', 0.6) })
  const r = semilla(71)
  for (let i = 0; i < (V.x0 < 0 ? 430 : 230); i++) { const x = Math.min(0, V.x0) + r() * (900 - Math.min(0, V.x0)), y = 1186 + (x > 420 ? (x - 420) * 0.09 : 0) + r() * 26, l = 9 + r() * 24, v = (r() - 0.35) * 14; c.fillStyle = mix('#1D4F52', '#86A76B', r() ** 2.2); c.fill(new Path2D(`M${x - 1.5} ${y}Q${x + v * 0.2} ${y - l * 0.6} ${x + v} ${y - l}Q${x + v * 0.4 + 1.4} ${y - l * 0.5} ${x + 1.6} ${y}Z`)) }
  const [a, b] = V.plantas
  toxo(c, a + 50, 1290, 158, 81); toxo(c, a + b + 388, 1282, 74, 83)
  for (const [g, l, m] of [[-2.05, 190, 0.35], [-0.95, 200, 0.35], [-2.62, 176, 0], [-0.5, 184, 0], [-1.34, 186, 0.1]]) fento(c, a + 218, 1290, l, g, mix('#1F5652', '#12363F', m), mix('#6E9F68', '#2B6257', m))
  for (const [g, l] of [[-2.4, 96], [-0.75, 104], [-1.3, 108]]) fento(c, a + b + 506, 1292, l, g, '#174549', '#3F7560')
  if (V.x0 < 0) { toxo(c, 330, 1290, 104, 85); for (const [g, l] of [[-2.3, 120], [-0.8, 130], [-1.3, 126]]) fento(c, 470, 1294, l, g, '#1B4E4C', '#4A8062'); toxo(c, -90, 1300, 70, 86) }
}
function rocha(c) {
  toxo(c, 872, 1262, 84, 91)
  pena(c, [[834, 1300, 1], [842, 1250], [862, 1212, 1], [900, 1178], [944, 1162, 1], [1000, 1164], [1044, 1184, 1], [1080, 1300, 1]], { cor: '#8FA7A8', s: 30, filo: 1.7, plano: [[946, 1158, 1], [928, 1204, 1], [958, 1240, 1], [940, 1310, 1], [1090, 1310, 1], [1060, 1160, 1]], fendas: [[[862, 1212], [886, 1226], [882, 1250], [900, 1280]]] })
  const b = forma([[926, 1300, 1], [944, 1244], [976, 1200, 1], [1020, 1164], [1066, 1147, 1], [1130, 1136], [1186, 1116, 1], [1270, 1098], [1390, 1106, 1], [1500, 1078, 1], [1500, 1300, 1]])
  corpo(c, b, { cor: '#A9BAB6', sombra: '#3A636E', luz: '#FFE9C4', s: 40, as: 0.7, al: 0.85, filo: 2, extra: (k) => { mancha(k, 1225, 1290, 220, 110, '#2C5561', 0.85); mancha(k, 1010, 1280, 90, 60, '#4D737B', 0.6) } })
  const fa = recta([[976, 1200], [1010, 1226], [1000, 1262], [1030, 1300], [900, 1300], [920, 1230]]); c.save(); c.clip(b.p); c.fillStyle = rgba('#FFE9C4', 0.28); c.fill(fa.p); gran(c, fa, (k) => mancha(k, 990, 1300, 90, 80, '#3A636E', 0.8)); c.restore()
  const r = semilla(93); c.save(); c.clip(b.p)
  for (let i = 0; i < 260; i++) { c.fillStyle = rgba(r() < 0.6 ? '#3A636E' : '#FFF1D6', 0.25 + r() * 0.3); c.fill(elipse(940 + r() * 300, 1115 + r() * 170, 0.5 + r() * 1.3, 0.5 + r()).p) }
  for (const [x, y, s] of [[1196, 1140, 15], [1210, 1150, 9], [1036, 1180, 11], [1050, 1172, 6]]) for (let i = 0; i < 26; i++) { const q = r() * 7, d = r() ** 0.6 * s; c.fillStyle = rgba(r() < 0.7 ? C.toxo : '#F7D98B', 0.8); c.fill(elipse(x + Math.cos(q) * d * 1.3, y + Math.sin(q) * d * 0.6, 0.8 + r() * 1.7, 0.7 + r() * 1.1).p) }
  // petroglyph: concentric rings with a groove, dark cut and lit lower lip
  c.translate(1140, 1212); c.rotate(-0.1); c.scale(1, 0.72); c.lineCap = 'round'
  for (const [d, cor] of [[1.6, rgba('#FFF1D6', 0.75)], [0, rgba('#34606B', 0.85)]]) { c.strokeStyle = cor; c.lineWidth = 3.4; for (const q of [11, 22, 33, 44]) { c.beginPath(); c.arc(d, d, q, 0.62, 6.6); c.stroke() } c.beginPath(); c.moveTo(d, d); c.lineTo(48 + d, 26 + d); c.stroke(); c.fillStyle = cor; c.fill(elipse(d, d, 3.6, 3.6).p) }
  c.restore()
}

/* ---------- the ghamusino ---------- */
const PEL = '#D4663F', pel = (c) => (f, m = {}) => corpo(c, f, { cor: PEL, sombra: '#7A2E2B', luz: '#FFC68A', s: 9, o: [0.7, 0.55], as: 0.8, al: 0.75, filo: 1.3, ...m })
function cabezaTras(c, corpiño) {
  // far ear and horns
  corpiño(forma([[-2, -146, 1], [14, -172], [38, -194], [62, -202, 1], [54, -174], [34, -150], [6, -132, 1]]), { cor: '#B9512F' })
  c.fillStyle = '#6B2828'; c.fill(forma([[8, -148, 1], [24, -170], [54, -194, 1], [44, -172], [22, -149]]).p)
  for (const [a, b] of [[4, 6], [-9, 0]]) {
    corpiño(cinta([[a, -148], [a - 1, -170], [a + 5 + b * 0.5, -186], [a + 3 + b, -204]], (t) => 8 - 3.6 * t), { cor: C.toxo, sombra: '#A9601F', luz: '#FFE9A8', s: 3 })
    c.fillStyle = '#FFF6E2'; c.fill(elipse(a + 3 + b, -205, 3.7, 4.6).p)
  }
}
function cabeza(c, corpiño, { parp = 0, orella = 0 } = {}) {
  // head: short muzzle, high forehead
  corpiño(forma([[-74, -124], [-70, -133], [-54, -141], [-42, -156], [-22, -163], [-2, -154], [7, -134], [0, -116], [-22, -110], [-44, -109], [-64, -112]]), { s: 11 })
  corpiño(forma([[-74, -122], [-60, -122], [-42, -120], [-26, -112, 1], [-44, -108], [-64, -111]]), { cor: '#FBE3BF', sombra: '#DD9A66', luz: null, s: 4, filo: 0 })
  c.fillStyle = '#102A33'; c.fill(forma([[-78, -127], [-74, -133], [-66, -132], [-67, -125], [-73, -121]]).p); c.fillStyle = '#9CC0C4'; c.fill(elipse(-73, -129.500, 2, 1.1, -0.4).p)
  c.strokeStyle = '#6B2828'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-68, -118); c.quadraticCurveTo(-57, -115, -48, -119); c.stroke()
  c.fillStyle = '#102A33'; c.fill(elipse(-37, -138, 5.4, 6.2, 0.1).p); c.fillStyle = '#FFF6E2'; c.fill(elipse(-39, -140.500, 1.9, 2).p)
  c.fillStyle = '#C2562F'; c.fill(new Path2D('M-44-139.5C-43-147-31-147-30.500-138.500C-35-141.500-40-141.500-44-139.500Z')); c.strokeStyle = '#7A2E2B'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-44, -139.500); c.quadraticCurveTo(-37, -142.500, -30, -138.500); c.moveTo(-43, -149); c.quadraticCurveTo(-36, -153, -29, -150); c.stroke() // half-closed, wary eyelid
  if (parp) { c.fillStyle = '#C2562F'; c.fill(elipse(-37, -138, 6.4, 7.2, 0.1).p); c.strokeStyle = '#6B2828'; c.lineWidth = 1.9; c.beginPath(); c.moveTo(-43, -137); c.quadraticCurveTo(-37, -132.5, -31, -136.5); c.stroke() }
  // near ear
  c.save(); c.translate(-23, -152); c.rotate(orella); c.translate(23, 152)
  corpiño(forma([[-33, -154, 1], [-50, -178], [-55, -204], [-50, -228, 1], [-32, -210], [-19, -182], [-13, -150, 1]]))
  const i = forma([[-29, -159, 1], [-42, -182], [-47, -214, 1], [-31, -197], [-20, -160, 1]]); c.fillStyle = '#8A3430'; c.fill(i.p); gran(c, i, (k) => mancha(k, -25, -164, 14, 30, '#F0A07A', 0.8)); c.restore()
}
function ghamusino(c, x, y, s, pose) { // sits looking at the bay; x, y: ground under the chest
  c.save(); c.translate(x, y); c.scale(s, s)
  const corpiño = pel(c)
  // tail
  corpiño(cinta([[44, -20], [66, -20], [84, -34], [86, -58], [80, -74], [86, -92]], (t) => 11 - 5.5 * t), { s: 4 })
  corpiño(forma([[86, -86, 1], [75, -102], [79, -124], [93, -140, 1], [102, -120], [99, -98]]), { cor: C.toxo, sombra: '#B5651F', luz: '#FFF2CC', s: 6 })
  corpiño(forma([[79, -116], [81, -128], [93, -141, 1], [100, -126], [99, -114], [93, -119], [88, -113]]), { cor: '#FFF3DC', sombra: '#E0A873', s: 4 })
  cabezaTras(c, corpiño)
  // far front leg, body, chest
  corpiño(cinta([[-12, -62], [-16, -30], [-15, 0]], (t) => 14 - 5 * t), { cor: '#A8472E', s: 5, filo: 0 })
  corpiño(forma([[-26, -128], [-36, -98], [-34, -66], [-22, -36], [-10, 0], [30, 3], [56, -2], [62, -26], [52, -56], [30, -84], [14, -112], [6, -136]]), { s: 15 })
  corpiño(forma([[-28, -116, 1], [-37, -96], [-35, -68], [-24, -44, 1], [-18, -70], [-16, -98]]), { cor: '#FBE3BF', sombra: '#DD9A66', luz: null, s: 6, filo: 0 })
  corpiño(forma([[16, -4], [10, -28], [22, -48], [44, -46], [60, -26], [56, -2], [36, 4]]), { s: 12, al: 0.9, luz: '#F39A62', filo: 0 })
  corpiño(forma([[4, 3, 1], [8, -8], [28, -10], [46, -4], [44, 4, 1]]), { cor: '#1B414C', sombra: '#0B222B', luz: '#6B98A0', s: 4 })
  corpiño(cinta([[-22, -64], [-27, -34], [-27, 0]], (t) => 15 - 5 * t), { s: 5 })
  corpiño(cinta([[-26.5, -22], [-27, -8], [-28, 2]], (t) => 10.500 + t), { cor: '#1B414C', sombra: '#0B222B', luz: '#6B98A0', s: 3 })
  corpiño(cinta([[-15.5, -20], [-15, -8], [-15.500, 1]], (t) => 9 + t), { cor: '#122F39', sombra: '#0B222B', luz: null, s: 3, filo: 0 })
  cabeza(c, corpiño, pose)
  c.restore()
}

/* ---------- light over everything ---------- */
function luz(c) {
  const t = recta([[V.x0, V.y0], [V.x1, V.y0], [V.x1, H], [V.x0, H]]), [sx, sy] = V.sol
  gran(c, t, (k) => { mancha(k, 760, 640, 520, 420, '#FFD694', 0.2); mancha(k, sx, sy, 420, 420, '#FFEFC4', 0.14); mancha(k, V.x1, H, 560, 300, '#08222C', 0.22); mancha(k, V.x0, H, 560, 260, '#08222C', 0.26) }, 0.25)
}
const BICHO = [1073, 1154, 0.94]
const CAPAS = {
  ceo: (c) => { ceo(c); illas(c); mar(c) }, barcos, monte: (c) => { monte(c); vila(c) }, lomas: (c) => { loma2(c); loma3(c) },
  chan: primeiro, bicho: (c) => ghamusino(c, ...BICHO), rocha,
}
const tela = () => { const l = lenzo((V.x1 - V.x0) * E, (H - V.y0) * E), c = l.getContext('2d'); c.scale(E, E); c.translate(-V.x0, -V.y0); return [l, c] }
/** One layer of the current view, with the common light laid on what it paints. */
function pintarCapa(nome, conLuz = true) {
  const [l, c] = tela(); CAPAS[nome](c)
  if (conLuz) { const [t, k] = tela(); luz(k); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.drawImage(t, 0, 0) }
  return l
}
