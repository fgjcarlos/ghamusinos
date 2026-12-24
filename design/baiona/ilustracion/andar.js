// Pieces of the drawn walk, in the same hand as the poster. Needs pincel.js, escena.js and perfil.js.
// World units come from perfil.js (y grows down, sea level is 0). The page draws 900 units per screen height.
/* the ghamusino on the move, facing left; f is 0..1 of a full stride, null when it stands */
function ghamusinoAnda(c, f, pose) {
  const q = pel(c), bote = f == null ? 0 : Math.sin(f * 4 * Math.PI) * 1.7, corpoY = bote
  const pata = (hx, fase, atras, lonxe) => {
    const hy = -57 + corpoY; let fx = hx - 1, fy = 0
    if (f != null) { const t = (f + fase) % 1, A = 25; if (t < 0.6) fx = hx - A / 2 - 3 + A * (t / 0.6); else { const u = (t - 0.6) / 0.4, e = u * u * (3 - 2 * u); fx = hx + A / 2 - 3 - A * e; fy = -13 * Math.sin(Math.PI * u) } }
    const dx = fx - hx, dy = fy - hy, l = Math.hypot(dx, dy), a = 31, b = 31, d = Math.min(l, a + b - 0.5), h = Math.sqrt(Math.max(0, a * a - d * d / 4)) * (atras ? 0.75 : -0.6)
    const jx = (hx + fx) / 2 - dy / l * -h, jy = (hy + fy) / 2 + dx / l * -h, cor = lonxe ? '#A8472E' : PEL
    q(cinta([[hx, hy], [jx, jy], [fx, fy - 3]], (t) => (atras ? 17 : 14) - (atras ? 9.5 : 6.5) * Math.min(1, t * 1.4)), { cor, s: 5, filo: 0, luz: lonxe ? null : '#F08E58', al: 0.5 })
    const mx = jx + (fx - jx) * 0.35, my = jy + (fy - jy) * 0.35
    q(cinta([[mx, my], [(mx + fx) / 2, (my + fy) / 2], [fx, fy - 1]], (t) => 8 + t), { cor: lonxe ? '#122F39' : '#1B414C', sombra: '#0B222B', luz: lonxe ? null : '#6B98A0', s: 3, filo: 0 })
    c.fillStyle = lonxe ? '#0F2831' : '#163641'; c.fill(forma([[fx + 5, fy, 1], [fx + 4, fy - 6], [fx - 4, fy - 6], [fx - 9, fy, 1]]).p)
  }
  pata(50, 0.5, true, true); pata(-18, 0.25, false, true)
  c.save(); c.translate(0, corpoY)
  const w = f == null ? 0 : Math.sin(f * 2 * Math.PI) * 5
  q(cinta([[54, -70], [74, -74], [88, -90], [86 + w * 0.4, -110], [92 + w, -128]], (t) => 11 - 5.5 * t), { s: 4 })
  c.save(); c.translate(5 + w, -36)
  q(forma([[86, -86, 1], [75, -102], [79, -124], [93, -140, 1], [102, -120], [99, -98]]), { cor: C.toxo, sombra: '#B5651F', luz: '#FFF2CC', s: 6 })
  q(forma([[79, -116], [81, -128], [93, -141, 1], [100, -126], [99, -114], [93, -119], [88, -113]]), { cor: '#FFF3DC', sombra: '#E0A873', s: 4 }); c.restore()
  c.save(); c.translate(-13, -112); c.scale(0.86, 0.86); c.rotate(f == null ? 0 : -0.03 + Math.sin(f * 4 * Math.PI + 1) * 0.02); c.translate(10, 116); cabezaTras(c, q); c.restore()
  q(forma([[-34, -72], [-37, -94], [-33, -116], [-14, -128], [2, -112], [6, -94], [22, -87], [46, -89], [64, -76], [64, -56], [50, -45], [28, -49], [2, -44], [-22, -48]]), { s: 14 })
  q(forma([[-33, -112, 1], [-38, -92], [-35, -68], [-22, -52, 1], [-21, -74], [-22, -96]]), { cor: '#FBE3BF', sombra: '#DD9A66', luz: null, s: 6, filo: 0 })
  q(forma([[38, -78], [54, -80], [65, -66], [60, -46], [44, -40], [34, -54]]), { s: 9, luz: '#F39A62', filo: 0, al: 0.6, as: 0.5 })
  c.save(); c.translate(-13, -112); c.scale(0.86, 0.86); c.rotate(f == null ? 0 : -0.03 + Math.sin(f * 4 * Math.PI + 1) * 0.02); c.translate(10, 116); cabeza(c, q, pose); c.restore()
  c.restore()
  pata(48, 0, true, false); pata(-20, 0.75, false, false)
}

/* the Virxe da Rocha: granite robes, a crown and a boat for a lookout */
function virxe(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s)
  const G = { cor: '#CBD2C8', sombra: '#4C707B', luz: '#FFF0D2', s: 18, o: [-0.7, 0.4], as: 0.85, al: 0.85, filo: 1.3 }
  const barca = () => {
    corpo(c, forma([[52, -190, 1], [76, -185], [108, -192, 1], [101, -176], [86, -170], [68, -171], [57, -178]]), { ...G, s: 7 })
    c.strokeStyle = '#4C707B'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(79, -187); c.lineTo(79, -226); c.stroke()
    corpo(c, forma([[81, -224, 1], [92, -208], [98, -194, 1], [82, -192, 1]]), { ...G, cor: '#FFF6E4', s: 5 })
    c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(56 + i * 9.6, -190); c.lineTo(56 + i * 9.6, -197) } c.moveTo(54, -197); c.lineTo(106, -198); c.stroke()
  }
  corpo(c, cinta([[14, -192], [38, -176], [66, -174]], (t) => 21 - 10 * t), G); barca()
  corpo(c, forma([[-46, 2, 1], [-40, -58], [-34, -120], [-36, -168], [-24, -204], [0, -214], [22, -204], [32, -170], [32, -120], [40, -58], [48, 2, 1]]), G)
  for (const [a, b, d] of [[-6, -20, 0], [6, 2, 1], [16, 24, 1], [-16, -34, 0]]) { const v = cinta([[a, -158], [(a + b) / 2 + 3, -80], [b, 0]], (t) => 1 + 3.4 * t); c.fillStyle = rgba(d ? '#2F5966' : '#5E808A', 0.55); c.fill(v.p) }
  corpo(c, forma([[-30, -204, 1], [-44, -150], [-50, -74], [-56, -6, 1], [-36, -14], [-28, -90], [-18, -160], [-8, -196, 1]]), { ...G, cor: '#B2C0BB' })
  corpo(c, cinta([[-24, -176], [-14, -154], [6, -160]], (t) => 17 - 8 * t), { ...G, s: 7 }); corpo(c, elipse(8, -161, 6, 4.4, -0.3), { ...G, cor: '#FFF6E4', s: 3 })
  corpo(c, forma([[-22, -206], [-20, -238], [0, -252], [20, -238], [23, -206], [0, -198]]), { ...G, cor: '#B2C0BB', s: 9 })
  corpo(c, elipse(4, -226, 13, 16.5), { cor: '#FFF6E4', sombra: '#8FA9AF', luz: null, s: 8, o: [-0.7, 0.4] })
  c.strokeStyle = rgba('#4C707B', 0.8); c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(3, -228); c.lineTo(6, -228); c.moveTo(11, -228); c.lineTo(14, -228); c.moveTo(6, -217); c.quadraticCurveTo(8.500, -215.500, 11, -217); c.stroke()
  corpo(c, forma([[-17, -246, 1], [-21, -266, 1], [-10, -257, 1], [0, -272, 1], [10, -257, 1], [21, -266, 1], [18, -246, 1], [0, -242]]), { cor: C.toxo, sombra: '#A9601F', luz: '#FFF0B0', s: 5, o: [-0.7, 0.4], filo: 1 })
  c.restore()
}

/* ---------- more of the hill ---------- */
const GR = { cor: '#CBD2C8', sombra: '#4C707B', luz: '#FFF0D2', s: 10, o: [-0.7, 0.4], as: 0.8, al: 0.8, filo: 1.1 } // dressed granite, lit from the right
function eucalipto(c, x, y, h, d, s) {
  const r = semilla(s), inc = (r() - 0.5) * h * 0.12, t = cinta([[x, y], [x + inc * 0.2, y - h * 0.4], [x + inc, y - h * 0.9]], (q) => h * (0.04 - 0.024 * q), 7)
  corpo(c, t, { cor: mix('#E4D9C0', '#A08F7E', d), sombra: mix('#A9A08E', '#47424A', d), luz: null, s: h * 0.02, as: 0.8, filo: 0 })
  const osc = mix('#6E9C92', '#1C4B4C', d), med = mix('#93B7A2', '#3F7A70', d), cla = mix('#CFDCAE', '#9CC09A', d)
  ;[[0.1, 0.56, 0.09], [-0.1, 0.62, 0.1], [0.12, 0.74, 0.11], [-0.09, 0.8, 0.12], [0.02, 0.92, 0.12]].forEach(([a, b, q], i) => {
    const px = x + inc * b + a * h, py = y - b * h, rx = q * h * (0.95 + r() * 0.3), ry = rx * 1.15, p = []
    c.strokeStyle = mix('#A9A08E', '#47424A', d); c.lineWidth = h * 0.012; c.beginPath(); c.moveTo(x + inc * (b - 0.1), y - (b - 0.1) * h); c.lineTo(px, py); c.stroke()
    for (let k = 0; k < 9; k++) { const g = k / 9 * Math.PI * 2; p.push([px + Math.cos(g) * rx * (0.88 + r() * 0.24), py + Math.sin(g) * ry * (0.88 + r() * 0.24)]) }
    corpo(c, forma(p), { cor: i % 2 ? med : mix(osc, med, 0.5), sombra: osc, luz: cla, s: rx * 0.7, o: [-0.6, 0.8], as: 0.85, al: 0.65, filo: Math.max(0.6, rx * 0.04) })
  })
}
function carballo(c, x, y, h, d, s) {
  const r = semilla(s), tr = mix('#7C6E60', '#2C2A30', d)
  for (const p of [[[x, y], [x - h * 0.02, y - h * 0.3], [x + h * 0.03, y - h * 0.6]], [[x, y - h * 0.24], [x - h * 0.14, y - h * 0.48]], [[x, y - h * 0.28], [x + h * 0.15, y - h * 0.5]]]) { c.fillStyle = tr; c.fill(cinta(p, (q) => h * (p.length > 2 ? 0.085 - 0.04 * q : 0.04 - 0.02 * q), 6).p) }
  const osc = mix('#5F8F6B', '#173F3C', d), med = mix('#8DB077', '#3B7354', d), cla = mix('#D5D88E', '#A9BE6E', d)
  ;[[-0.2, 0.55, 0.19], [0.22, 0.57, 0.18], [0, 0.6, 0.23], [-0.14, 0.76, 0.19], [0.13, 0.79, 0.2]].forEach(([a, b, q], i) => {
    const R = q * h, p = []; for (let k = 0; k < 10; k++) { const g = k / 10 * Math.PI * 2; p.push([x + a * h + Math.cos(g) * R * (0.92 + r() * 0.2), y - b * h + Math.sin(g) * R * 0.86 * (0.92 + r() * 0.2)]) }
    corpo(c, forma(p), { cor: i > 2 ? mix(med, cla, 0.2) : med, sombra: osc, luz: cla, s: R * 0.6, o: [-0.6, 0.8], as: 0.8, al: 0.7, filo: Math.max(0.7, R * 0.03) })
  })
}
function bloque(c, x, y, w, h, p = 0.16, o = {}) { // dressed stone: front, side to the light and top
  const q = w * p, F = recta([[x - w / 2, y], [x + w / 2, y], [x + w / 2, y - h], [x - w / 2, y - h]]), L = recta([[x + w / 2, y], [x + w / 2 + q, y - q * 0.45], [x + w / 2 + q, y - h - q * 0.45], [x + w / 2, y - h]]), T = recta([[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2 + q, y - h - q * 0.45], [x - w / 2 + q, y - h - q * 0.45]])
  c.fillStyle = grad(c, 0, y - h, 0, y, o.cor || '#A7B6B2', '#7E969B'); c.fill(F.p); gran(c, F, (k) => mancha(k, x - w / 2, y, w * 0.9, h * 1.2, '#45697A', 0.6))
  c.fillStyle = '#E9DFC6'; c.fill(L.p); c.fillStyle = '#F6EBD2'; c.fill(T.p)
}
function cabalo(c, x, y, s, pace, tom) { // the wild ponies of the hill; pace = grazing
  c.save(); c.translate(x, y); c.scale(s, Math.abs(s))
  const cor = ['#7A4B34', '#5A3B30', '#8F6340'][tom], q = (f, m = {}) => corpo(c, f, { cor, sombra: '#2B2226', luz: '#E9A86C', s: 8, o: [s > 0 ? -0.6 : 0.6, 0.7], as: 0.75, al: 0.7, filo: 0.9, ...m }), cr = { cor: '#2E2428', sombra: '#15181C', luz: '#8C6248', s: 4 }
  for (const p of [[[-18, -34], [-20, -16], [-17, 0]], [[24, -36], [30, -18], [25, 0]]]) q(cinta(p, (t) => 10 - 5 * t), { cor: mix(cor, '#1C1A1E', 0.45), luz: null, filo: 0 })
  q(forma([[38, -54], [50, -44], [51, -20], [44, -8, 1], [41, -28]]), cr)
  q(forma([[-34, -52], [-20, -61], [4, -57], [26, -62], [41, -52], [40, -36], [26, -28], [0, -25], [-22, -27], [-37, -38]]))
  for (const p of [[[-28, -36], [-29, -17], [-27, 0]], [[33, -40], [39, -20], [34, 0]]]) q(cinta(p, (t) => 12 - 6.5 * t), { s: 4, filo: 0 })
  if (pace) { q(forma([[-22, -60], [-44, -49], [-60, -28], [-51, -20], [-38, -30], [-24, -32]])); q(forma([[-59, -34], [-70, -17], [-73, -5], [-65, -1], [-54, -11], [-47, -24]]), { s: 5 }); q(forma([[-14, -61, 1], [-34, -57], [-54, -40], [-60, -30, 1], [-46, -42], [-30, -50]]), cr) }
  else { q(forma([[-20, -58], [-30, -76], [-40, -91], [-54, -84], [-47, -66], [-38, -42], [-22, -34]])); q(forma([[-41, -95], [-49, -90], [-63, -77], [-71, -67], [-66, -60], [-56, -63], [-45, -72], [-37, -82]]), { s: 5 }); q(forma([[-43, -102, 1], [-32, -88], [-18, -66], [-10, -58, 1], [-26, -62], [-39, -80], [-48, -88]]), cr); c.fillStyle = '#15181C'; c.fill(elipse(-54, -81, 1.7, 1.7).p) }
  c.restore()
}
function horreo(c, x, y, s) { // granary on stilts
  c.save(); c.translate(x, y); c.scale(s, s)
  for (const a of [-44, -15, 15, 44]) { bloque(c, a, 0, 8, 25, 0.35); c.fillStyle = '#5F808A'; c.fill(elipse(a + 1, -25, 9, 2.6).p); c.fillStyle = '#EFE3CB'; c.fill(elipse(a + 1, -26.500, 9, 2.2).p) }
  const f = recta([[-53, -28], [53, -28], [53, -62], [-53, -62]]); c.fillStyle = grad(c, -53, 0, 53, 0, '#8A5E45', '#B98258'); c.fill(f.p); gran(c, f, (k) => mancha(k, -50, -28, 70, 30, '#3F2C2E', 0.7))
  c.strokeStyle = rgba('#3F2C2E', 0.6); c.lineWidth = 1.2; for (let i = -50; i < 53; i += 4.2) { c.beginPath(); c.moveTo(i, -29); c.lineTo(i, -61); c.stroke() }
  for (const a of [-53, -2, 47]) { c.fillStyle = '#B9C5BF'; c.fillRect(a, -62, 6, 34) } c.fillStyle = '#DAD9C8'; c.fillRect(-55, -31, 110, 4)
  const t = recta([[-61, -60], [61, -60], [49, -86], [-49, -86]]); c.fillStyle = grad(c, 0, -86, 0, -60, '#E58A5C', C.tella); c.fill(t.p); gran(c, t, (k) => mancha(k, -50, -62, 70, 24, C.tellaS, 0.7))
  c.strokeStyle = rgba(C.tellaS, 0.35); c.lineWidth = 1; for (let i = -46; i < 50; i += 6) { c.beginPath(); c.moveTo(i, -86); c.lineTo(i * 1.24, -60); c.stroke() }
  c.fillStyle = '#C9CFC4'; c.fillRect(-49, -104, 4, 18); c.fillRect(-54, -99, 14, 4); c.fill(recta([[44, -86], [54, -86], [49, -104]]).p); c.restore()
}
function fonte(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s)
  corpo(c, forma([[-22, 0, 1], [-22, -44], [-14, -60], [0, -65], [14, -60], [22, -44], [22, 0, 1]]), GR); corpo(c, forma([[-13, -16, 1], [-13, -42], [0, -51], [13, -42], [13, -16, 1]]), { ...GR, cor: '#9DB1AF', s: 5 })
  c.fillStyle = '#2F4F58'; c.fillRect(-2, -35, 4, 5); c.strokeStyle = '#D9F0EE'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -30); c.lineTo(0, -15); c.stroke()
  bloque(c, 0, 2, 54, 15, 0.12); c.fillStyle = '#5FB0B4'; c.fill(recta([[-22, -14.500], [26, -14.500], [30, -17], [-18, -17]]).p); c.restore()
}
function fito(c, x, y) { // the survey pillar of the summit
  pena(c, [[x - 58, y + 8, 1], [x - 50, y - 12], [x - 22, y - 24, 1], [x + 20, y - 22], [x + 48, y - 10, 1], [x + 58, y + 8, 1]], { s: 8, o: [-0.6, 0.6] })
  bloque(c, x, y - 18, 30, 16, 0.3, { cor: '#C9CDBF' }); const f = recta([[x - 9, y - 38], [x + 13, y - 38], [x + 13, y - 92], [x - 9, y - 92]]); c.fillStyle = grad(c, x - 9, 0, x + 13, 0, '#9FB3B4', '#FFF8E8'); c.fill(f.p); gran(c, f, (k) => mancha(k, x - 9, y - 40, 12, 40, '#5E808A', 0.6)); c.fillStyle = '#FFF8E8'; c.fill(elipse(x + 2, y - 92, 11, 3).p); c.fillStyle = C.barro; c.fillRect(x - 9, y - 82, 22, 6)
}
function muro(c, a, b, s) { const r = semilla(s); for (const [f, h] of [[0, 9], [9, 9], [18, 7]]) for (let x = a + (f % 2) * 7; x < b;) { const w = 12 + r() * 13, y = solo(x + w / 2) + 7 - f; corpo(c, forma([[x, y], [x + 1, y - h], [x + w - 2, y - h - r() * 2], [x + w, y - 1]]), { cor: mix('#B9C4BC', '#7F989B', r()), sombra: '#3F6470', luz: '#FBE9C8', s: 4, o: [-0.6, 0.6], filo: 0.7 }); x += w + 0.8 } }

/* the panel of Outeiro dos Lameiros: rings and four-legged animals pecked in granite */
function petroglifos(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s)
  const m = [[-196, 16, 1], [-190, -44], [-160, -104, 1], [-90, -138], [10, -150], [96, -142, 1], [160, -104], [194, -46, 1], [204, 16, 1]], f = forma(m)
  pena(c, [[-250, 14, 1], [-240, -30], [-206, -56, 1], [-160, -50], [-130, 14, 1]], { s: 14, o: [-0.6, 0.6], cor: '#91A7A6' })
  corpo(c, f, { cor: '#B3BFB9', sombra: '#456873', luz: '#FFE9C4', s: 26, o: [-0.6, 0.6], as: 0.8, al: 0.85, filo: 1.8, extra: (k) => { mancha(k, -170, 10, 130, 90, '#345B67', 0.7); mancha(k, 40, -90, 160, 70, '#F3E3C2', 0.45) } })
  const r = semilla(17); c.save(); c.clip(f.p); for (let i = 0; i < 240; i++) { c.fillStyle = rgba(r() < 0.6 ? '#3A636E' : '#FFF1D6', 0.3); c.fill(elipse(-190 + r() * 390, -145 + r() * 160, 0.5 + r() * 1.2, 0.5 + r()).p) }
  for (const [a, b] of [[-150, -84], [150, -84], [-100, -128]]) for (let i = 0; i < 26; i++) { c.fillStyle = rgba(C.toxo, 0.75); c.fill(elipse(a + (r() - 0.5) * 30, b + (r() - 0.5) * 16, 0.8 + r() * 1.7, 0.7 + r()).p) }
  c.restore(); c.lineCap = c.lineJoin = 'round'
  const grava = (d, w) => { for (const [e, cor] of [[1.5, rgba('#FFF3D8', 0.8)], [0, rgba('#2C5663', 0.92)]]) { c.save(); c.translate(-e * 0.7, e); c.strokeStyle = cor; c.lineWidth = w; d(); c.restore() } }
  const aneis = (a, b, R, n, g) => grava(() => { for (let i = 1; i <= n; i++) { c.beginPath(); c.arc(a, b, R * i / n, g + 0.22, g + 6.06); c.stroke() } c.beginPath(); c.moveTo(a, b); c.lineTo(a + Math.cos(g) * R * 1.35, b + Math.sin(g) * R * 1.35); c.stroke(); c.beginPath(); c.arc(a, b, 1.2, 0, 7); c.stroke() }, 3.2)
  aneis(-92, -66, 40, 4, 0.7); aneis(118, -78, 31, 3, 2.4); aneis(14, -122, 15, 2, 1.2); aneis(-150, -26, 15, 2, -0.6)
  const res = (a, b, k, e, cornos) => grava(() => { c.save(); c.translate(a, b); c.scale(k * e, k); c.lineWidth /= k; c.stroke(new Path2D('M-20-14C-8-18 8-18 20-14M-19-14L-21 0M-13-15L-13 0M14-15L13 0M19-14L21 0M-20-14L-29-24L-37-21M20-14L25-9' + (cornos ? 'M-29-24L-31-36M-30-30L-37-37M-28-25L-22-36M-25-31L-19-31' : 'M-29-24L-28-29'))); c.restore() }, 3)
  res(-8, -70, 1.05, 1, 1); res(46, -92, 0.72, 1, 0); res(52, -44, 0.95, 1, 1); res(-22, -28, 0.8, 1, 0); res(120, -22, 0.85, -1, 0); res(38, -14, 0.6, 1, 0); res(-96, -8, 0.62, -1, 0)
  c.restore()
  pena(c, [[x + 176, y + 12, 1], [x + 186, y - 22], [x + 214, y - 34, 1], [x + 240, y - 20], [x + 250, y + 12, 1]], { s: 10, o: [-0.6, 0.6] })
}
/* the wayside cross of A Santísima Trindade under its canopy */
function cruceiro(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s)
  bloque(c, 0, 6, 186, 13, 0.1); bloque(c, 2, -7, 152, 12, 0.1); const b = -19
  const col = (a, e, y0, h, w) => { bloque(c, a, y0, w * 1.7, 7, 0.2); corpo(c, recta([[a - w / 2, y0 - 7], [a + w / 2, y0 - 7], [a + w / 2 - 0.6, y0 - h], [a - w / 2 + 0.6, y0 - h]]), { ...GR, cor: e ? '#8FA5A6' : '#CBD2C8', s: 5 }); bloque(c, a, y0 - h, w * 1.7, 6, 0.2) }
  col(-42, 1, b - 8, 142, 9); col(66, 1, b - 8, 142, 9)
  bloque(c, 6, b - 3, 48, 13, 0.16); bloque(c, 6, b - 16, 30, 11, 0.16) // the cross itself
  corpo(c, recta([[2, b - 27], [11, b - 27], [10, b - 92], [3, b - 92]]), { ...GR, s: 4 }); bloque(c, 6.500, b - 92, 17, 7, 0.2)
  corpo(c, recta([[3, b - 99], [10, b - 99], [10, b - 132], [3, b - 132]]), { ...GR, s: 3 }); corpo(c, recta([[-9, b - 114], [22, b - 114], [22, b - 121], [-9, b - 121]]), { ...GR, s: 3 })
  col(-62, 0, b, 146, 11); col(64, 0, b + 2, 148, 11)
  bloque(c, 2, b - 150, 152, 13, 0.1)
  const F = recta([[-84, b - 162], [78, b - 162], [8, b - 214]]), L = recta([[78, b - 162], [100, b - 172], [8, b - 214]])
  c.fillStyle = grad(c, -84, 0, 78, 0, '#8FA6A8', '#C9D0C6'); c.fill(F.p); gran(c, F, (k) => mancha(k, -70, b - 160, 120, 40, '#456873', 0.65)); c.fillStyle = '#F7EAD0'; c.fill(L.p)
  c.strokeStyle = rgba('#456873', 0.35); c.lineWidth = 1; for (const q of [0.3, 0.6]) { c.beginPath(); c.moveTo(-84 + 92 * q, b - 162 - 52 * q); c.lineTo(78 - 70 * q, b - 162 - 52 * q); c.stroke() }
  c.fillStyle = '#DAD9C8'; c.fillRect(6, b - 236, 4.500, 24); c.fillRect(-1, b - 229, 18, 4.500); c.restore()
}
function monumento(c, x, y) { // the Virxe on her rocks
  const p = (l, o) => pena(c, l.map(([a, b, k]) => [x + a, y + b, k]), { o: [-0.6, 0.6], ...o })
  p([[-120, 12, 1], [-112, -22], [-84, -46, 1], [-44, -50], [-10, -30, 1], [0, 14, 1]], { plano: [[x - 84, y - 50, 1], [x - 96, y - 20, 1], [x - 84, y + 20, 1], [x - 130, y + 20, 1], [x - 130, y - 50, 1]] })
  p([[10, 12, 1], [20, -40], [56, -58, 1], [100, -44], [128, -12, 1], [134, 16, 1]], { cor: '#9DB1AF', plano: [[x + 56, y - 62, 1], [x + 44, y - 20, 1], [x + 56, y + 20, 1], [x, y + 20, 1], [x, y - 62, 1]], fendas: [[[x + 100, y - 44], [x + 88, y - 22], [x + 96, y + 8]]] })
  virxe(c, x, y - 50, 1.05)
  p([[-74, 14, 1], [-66, -34], [-40, -62, 1], [4, -66], [42, -56, 1], [66, -26], [72, 14, 1]], { cor: '#B4C2BD', plano: [[x - 40, y - 66, 1], [x - 52, y - 30, 1], [x - 34, y + 20, 1], [x - 90, y + 20, 1], [x - 90, y - 60, 1]], fendas: [[[x + 42, y - 56], [x + 26, y - 34], [x + 34, y - 10], [x + 22, y + 10]], [[x + 26, y - 34], [x + 4, y - 26]]] })
}

/* ---------- the walk ---------- */
const teclaH = (l, h) => { let i = 1; while (i < l.length - 1 && h > l[i][0]) i++; const a = l[i - 1], b = l[i], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0]))); return a.slice(1).map((v, k) => typeof v === 'string' ? mix(v, b[k + 1], t) : v + (b[k + 1] - v) * t) }
/** Lays the light of each hour on what the canvas already holds; horaX gives the hour at a unit x. The land cools at dusk, the sky takes the fire. */
function luzHoras(c, x0, x1, horaX) {
  const w = c.canvas.width, h = c.canvas.height, orix = lenzo(w, h); orix.getContext('2d').drawImage(c.canvas, 0, 0)
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0)
  const T = [[9, '#FFFFFF', '#FFE9B0', 0], [15, '#FFFFFF', '#FFE9B0', 0], [17, '#FBE2C2', '#FFC36B', 0.3], [18.3, '#C9BCC6', '#FF9F5A', 0.34], [19.3, '#9DA2C2', '#FF8E55', 0.36]]
  for (const [modo, k] of [['multiply', 0], ['soft-light', 1]]) { const g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 6; i++) { const v = teclaH(T, horaX(x0 + (x1 - x0) * i / 6)); g.addColorStop(i / 6, k ? rgba(v[1], v[2]) : v[0]) } c.globalCompositeOperation = modo; c.fillStyle = g; c.fillRect(0, 0, w, h) }
  c.globalCompositeOperation = 'destination-in'; c.drawImage(orix, 0, 0); c.restore()
}
const sitio = (id) => xDe(DATOS.puntos.find((p) => p.id === id).d)
const FITOS = { virxe: sitio('virxe-da-rocha'), cume: xDe(8430), lameiros: sitio('outeiro-dos-lameiros'), trindade: sitio('santisima-trindade') }
/** Everything that stands along the path, the same on every run: [x, kind, height, seed, back row]. */
const COUSAS = (() => {
  const r = semilla(2027), o = [], m = (d, t, ...a) => o.push([xDe(d), t, ...a])
  m(5050, 'fonte'); m(15500, 'fonte'); m(12300, 'horreo', 1.15); m(13420, 'horreo', 1.05); m(4200, 'horreo', 1.1); m(8230, 'cabalo', 1.15, 1, 0); m(8650, 'cabalo', -1.1, 0, 1); m(8760, 'cabalo', 1.2, 1, 2); m(7700, 'cabalo', 1.05, 0, 1)
  o.push([FITOS.cume, 'fito'], [FITOS.virxe, 'virxe'], [FITOS.lameiros, 'lameiros'], [FITOS.trindade, 'trindade'])
  const oco = { fonte: 46, horreo: 95, cabalo: 80, fito: 90, virxe: 175, lameiros: 275, trindade: 150 }, fixos = [...o]
  const libre = (x, w) => !(x > FITOS.lameiros - 1120 && x < FITOS.lameiros - 500) && fixos.every((f) => Math.abs(f[0] - x) > oco[f[1]] + w)
  for (let x = T0 + 20; x < XF + 1250;) {
    const d = dX(x), alt = -solo(x) / PA, a = r(), h = r(), s = Math.floor(r() * 1e5), vila = d < 370 || (d > 13230 && d < 13620) || d > 14150
    if (vila) { if (a < 0.74) { if (libre(x + 20, 70)) o.push([x, 'casa', h, s]); x += 98 + r() * 26 } else { if (libre(x, 45)) o.push([x, a < 0.88 ? 'pino' : 'carballo', 120 + h * 50, s]); x += 66 + r() * 20 } continue }
    const claro = Math.sin(x / 190) + Math.sin(x / 83 + 2) < -0.75 // clearings
    if (alt > 425) { if (libre(x, 20) && a < 0.2) o.push([x, 'penedo', 1 + h, s]); else if (a < 0.28 && libre(x, 30)) o.push([x, 'pino', 84 + h * 30, s]); x += 74 + r() * 50; continue }
    if (!claro && libre(x, 34)) { const euc = d > 2300 && d < 6600, t = a < (euc ? 0.4 : 0.72) ? 'pino' : a < (euc ? 0.78 : 0.76) ? 'eucalipto' : 'carballo'; o.push([x, t, (t === 'eucalipto' ? 190 : t === 'pino' ? 142 : 126) + h * 52, s, r() < 0.42]) } else if (claro && a < 0.24 && libre(x, 40)) o.push([x, 'penedo', 0.8 + h * 0.8, s])
    x += 36 + r() * 30
  }
  return o.sort((p, q) => p[0] - q[0])
})()
const CASAS = [['#D26A45'], ['#C65C3C'], ['#DB7A50']], CALES = [C.cal, C.cal, '#F7D9B4', '#F3E6CD']
function cousa(c, [x, t, h, s, tras], y) {
  if (t === 'pino') piñeiro(c, x, y, h, tras ? 0.34 : 0.6, s); else if (t === 'eucalipto') eucalipto(c, x, y, h, tras ? 0.25 : 0.55, s); else if (t === 'carballo') carballo(c, x, y, h, tras ? 0.3 : 0.6, s)
  else if (t === 'casa') { c.save(); c.translate(x + 30, y); c.scale(1.5, 1.5); casa.acesa = dX(x) > 13800; casa(c, 0, 0, 36 + (s % 5), 54 + (s % 16), 38 + (s % 3) * 8, { t: CASAS[s % 3][0], cal: CALES[s % 4], v: 2 + (s % 2), porta: 1 }); casa.acesa = false; c.restore() }
  else if (t === 'penedo') { const k = 1.5 * h, p = (l) => l.map(([a, b, z]) => [x + a * k, y + b * k, z]); pena(c, p([[-34, 6, 1], [-30, -16], [-12, -32, 1], [12, -30], [30, -14, 1], [35, 6, 1]]), { s: 12, o: [-0.6, 0.6], cor: s % 2 ? '#A9B9B4' : '#97ACAC', plano: p([[-12, -34, 1], [-18, -10, 1], [-8, 10, 1], [-40, 10, 1], [-40, -34, 1]]), fendas: [p([[12, -30], [8, -14], [14, 4]])] }) }
  else if (t === 'fonte') fonte(c, x, y, 1.15); else if (t === 'horreo') horreo(c, x, y, h); else if (t === 'cabalo') cabalo(c, x, y, h, s, tras); else if (t === 'fito') fito(c, x, y)
  else if (t === 'virxe') monumento(c, x, y); else if (t === 'lameiros') petroglifos(c, x, y, 1.05); else if (t === 'trindade') cruceiro(c, x, y, 1.12)
}
/** The ground of the walk between x0 and x1: what stands along the path, the bank under it and its plants. */
function chanPaseo(c, x0, x1) {
  const r = semilla(303), ve = (x, m = 270) => x > x0 - m && x < x1 + m, longo = XF + 2500, pts = []
  for (let x = x0 - 60; x <= x1 + 60; x += 20) pts.push([x, solo(x)])
  const fondo = Math.max(...pts.map((p) => p[1])) + 420, corta = (off) => forma([...pts.map(([x, y]) => [x, y + off(x)]), [x1 + 60, fondo, 1], [x0 - 60, fondo, 1]]), aqui = COUSAS.filter((o) => ve(o[0]))
  for (const o of aqui) if (o[4] === true) cousa(c, o, solo(o[0]) - 11)
  corpo(c, corta((x) => -14 - 8 * Math.sin(x / 61) - 5 * Math.sin(x / 23)), { cor: '#7FA075', sombra: '#2F6157', luz: '#E9DB94', s: 9, as: 0.4, filo: 1 })
  for (const [a, b] of [[12450, 13000], [9350, 9750], [3300, 3700]]) if (xDe(b) > x0 - 40 && xDe(a) < x1 + 40) muro(c, xDe(a), xDe(b), a)
  for (const o of aqui) if (o[4] !== true) cousa(c, o, solo(o[0]) + 5)
  // the bank: lit lip, folds, then deep shade where the numbers sit
  const f = corta(() => 2); c.fillStyle = '#4E7E62'; c.fill(f.p)
  gran(c, f, (k) => { for (let i = 0; i < 9; i++) { k.fillStyle = rgba('#123B41', 0.19); k.fill(corta((x) => 34 + i * 23 + 7 * Math.sin(x / 90 + i)).p) } borde(k, f, 0, 26, 15, '#D9CF85', 0.85) }, 0.7)
  c.save(); c.clip(f.p); c.lineCap = 'round'
  for (let i = 0; i < longo * 0.36; i++) { const x = T0 + r() * longo, q = r() ** 1.4, l = 6 + r() * 13, a = r(), b = r(); if (!ve(x, 30)) continue; const y = solo(x) + 10 + q * 190; c.strokeStyle = rgba(mix('#C9CC8A', '#3F7560', Math.min(1, q * 1.5)), 0.2 + a * 0.35); c.lineWidth = 0.8 + b; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y - l * 0.35, x + l, y - l * 0.35); c.stroke() }
  c.restore()
  for (let i = 0; i < longo / 47; i++) { // stones, gorse and ferns; the high ground is all gorse and granite
    const x = T0 + 10 + i * 47 + r() * 30, q = r(), t = r(), u = r(), y = solo(x) + 40 + q * 120, k = 0.7 + q * 0.75, alto = -solo(x) / PA > 425
    if (!ve(x, 130)) continue
    if (t < (alto ? 0.42 : 0.3)) pena(c, [[-26, 8, 1], [-22, -8], [-8, -19, 1], [10, -17], [24, -2, 1], [26, 9, 1]].map(([a, b, z]) => [x + a * k, y + b * k, z]), { cor: mix('#A9B9B4', '#5E7F85', q), s: 7 * k, o: [-0.6, 0.6], plano: [[-8, -21, 1], [-13, -4, 1], [-6, 12, 1], [-32, 12, 1], [-32, -20, 1]].map(([a, b, z]) => [x + a * k, y + b * k, z]) })
    else if (t < (alto ? 0.9 : 0.58)) toxo(c, x, y + 14, 34 + u * 26 + q * 12, 700 + i)
    else for (const g of [-2.4, -0.75, -1.3 - u * 0.3]) fento(c, x, y + 26, (44 + u * 18) * k, g, mix('#2B6257', '#143F45', q), mix('#8DB072', '#3F7560', q))
  }
  for (let i = 0; i < longo * 0.4; i++) { const x = T0 + r() * longo, l = 5 + r() * 13, v = (r() - 0.4) * 9, t = r(), y = solo(x) + 6 + r() * 6; if (!ve(x, 20)) continue; c.fillStyle = mix('#3E7059', '#D3CD86', t * t); c.fill(new Path2D(`M${x - 1.2} ${y}Q${x + v * 0.2} ${y - l * 0.6} ${x + v} ${y - l}Q${x + v * 0.4 + 1.2} ${y - l * 0.5} ${x + 1.3} ${y}Z`)) }
}
/** Hills behind, y 0 on the horizon. They sink on the coast and at the summit, so the sea shows. */
function serra(c, S, alturas, cores, medio) {
  const a = [[S.x0 - 10, alturas[0][1]], ...alturas.map(([d, y]) => [xDe(d) * S.f, y]), [S.x0 + S.w + 10, alturas.at(-1)[1]]], p = mostrar(a, 12).filter((_, i) => i % 3 === 0).map(([x, y]) => [x, y + (medio ? 11 * Math.sin(x / 71) + 6 * Math.sin(x / 29) : 9 * Math.sin(x / 90))])
  const f = forma([...p, [S.x0 + S.w + 10, 360, 1], [S.x0 - 10, 360, 1]]); c.fillStyle = grad(c, 0, medio ? -190 : -120, 0, medio ? 240 : 120, ...cores); c.fill(f.p)
  gran(c, f, (k) => { borde(k, f, -18, 22, 17, medio ? '#F5E3A6' : '#FFF1CB', 0.7); if (medio) for (let x = S.x0; x < S.x0 + S.w; x += 620) mancha(k, x, 190, 460, 190, '#3F7566', 0.5) })
  if (!medio) return
  herba(c, f, 900, 92, () => '#D9D898')
  const r = semilla(93), l = []; for (let x = S.x0 + 20; x < S.x0 + S.w; x += 24 + r() * 50) { const y = yDe(a, x); if (y < 4 && Math.sin(x / 130) > -0.55) l.push([x, y + 10 + r() * 74, 44 + r() * 30]) }
  arbores(c, l, 0.22, 94)
}
const medioPaseo = (c) => serra(c, MEDIO, [[-600, 60], [100, 44], [700, -10], [1500, -80], [3000, -140], [5000, -118], [6500, -150], [7500, -90], [8150, 6], [8900, 12], [9700, -84], [11500, -124], [13000, -90], [13900, -20], [14500, 46], [15600, 58]], ['#B3C69B', '#86A883', '#5B8B74'], true)
const lonxePaseo = (c) => serra(c, LONXE, [[-2000, 40], [300, 24], [1500, -50], [4000, -100], [6500, -120], [7800, -40], [8400, 6], [9000, 4], [10200, -70], [12500, -96], [13900, -30], [14700, 24], [15600, 34]], ['#A7C4BE', '#DCDDBF'], false)

const CEOS = {
  mañá: { c: ['#8FC0C8', '#C4DDD3', '#F2EBCB', '#FCE3B4'], m: ['#D9D5B4', '#8DB8B4', '#4F939B', '#2C6F7D', '#174B5A'], n: [], i: ['#6C98A2', '#FFF0CB'] },
  día: { c: ['#79B4C6', '#B0D5D7', '#DFEBDA', '#F1EFD6'], m: ['#C9DDCF', '#7FBDBE', '#3F929E', '#22707F', '#15505F'], n: [['#FFFDF3', '#BFD6D4'], [420, 200, 330, 40, 0.95], [1050, 130, 260, 28, 0.9], [760, 330, 210, 18, 0.8], [1640, 250, 340, 38, 0.9], [1300, 420, 260, 16, 0.7], [180, 400, 240, 18, 0.7]] },
  tarde: { c: ['#8DB3B2', '#CBCFB2', '#F1D79F', '#F8C27C'], m: ['#E9BE8A', '#A9A78F', '#5F8B8D', '#2F6773', '#184856'], n: [['#FFF0D0', '#E9A97C'], [500, 260, 380, 22, 0.85], [1180, 180, 300, 18, 0.8], [820, 420, 340, 14, 0.75], [1620, 370, 360, 20, 0.8]] },
  solpor: { c: ['#7C9FAB', '#B9B4A8', '#F0AE82', '#F2805A'], m: ['#EE8A66', '#A5747A', '#5B6680', '#30506C', '#1A3B50'], n: [['#F9C9A0', '#C96F62'], [460, 330, 460, 20, 0.85], [1150, 250, 380, 16, 0.8], [760, 470, 420, 13, 0.8], [1560, 440, 440, 18, 0.85], [1320, 560, 300, 8, 0.7]] },
}
function ceoPaseo(c, nome) { // 2000 x 1300, horizon at 640; the sun is drawn by the page
  const K = CEOS[nome], HX = 640, todo = recta([[0, 0], [2000, 0], [2000, HX], [0, HX]])
  c.fillStyle = grad(c, 0, 0, 0, HX, [0, K.c[0]], [0.42, K.c[1]], [0.78, K.c[2]], [1, K.c[3]]); c.fillRect(0, 0, 2000, HX + 2)
  gran(c, todo, (k) => { mancha(k, 200, 0, 900, 240, K.c[0], 0.6); mancha(k, 1700, 40, 700, 220, K.c[0], 0.4); mancha(k, 1300, HX, 900, 170, K.c[3], 0.6) }, 0.4)
  if (K.n.length) for (const n of K.n.slice(1)) nube(c, ...n, ...K.n[0])
  const [t0, t1, fío] = { mañá: ['#86A9AE', '#E9CFAA', '#FFF0CB'], día: ['#7FA8B2', '#D5DDCB', '#FFFFF0'], tarde: ['#92A09C', '#EDBF8B', '#FFE7B0'], solpor: ['#7D7F90', '#D98872', '#FFC493'] }[nome]
  for (const l of [[[640, 3], [660, -20], [700, -31], [745, -22], [800, 3]], [[545, 3], [558, -46], [590, -74], [622, -62], [668, -24], [700, 3]], [[272, 3], [282, -48], [306, -82], [334, -88], [368, -66], [398, -36], [420, 3]], [[392, 3], [412, -64], [432, -106], [462, -120], [494, -108], [520, -80], [556, -44], [594, 3]], [[985, 3], [992, -22], [1012, -40], [1036, -44], [1062, -30], [1090, -10], [1112, 3]]]) {
    const f = forma(l.map(([x, y], n) => n && n < l.length - 1 ? [x, HX + y] : [x, HX + y, 1])); c.fillStyle = grad(c, 0, f.b[1], 0, HX, t0, t1); c.fill(f.p); gran(c, f, (k) => { borde(k, f, 10, 3, 9, mix(t0, '#3F6470', 0.5), 0.35); borde(k, f, -5, 7, 5, fío, 0.75) })
  }
  if (nome !== 'mañá') { /* the lighthouse only shows while the coast is open */ } else { c.fillStyle = '#FFF6E2'; c.fillRect(460, HX - 131, 4.500, 13); c.fillStyle = C.barro; c.fillRect(460, HX - 135, 4.500, 4.500) }
  c.fillStyle = grad(c, 0, HX, 0, 1150, [0, K.m[0]], [0.05, K.m[1]], [0.2, K.m[2]], [0.5, K.m[3]], [1, K.m[4]]); c.fillRect(0, HX, 2000, 660)
  for (let j = 0; j < 8; j++) { const y = HX + 10 + j * j * 4 + j * 14, l = 90 + j * 34, p = []; for (let x = -60; x <= 2100 + l; x += l) p.push([x, y + Math.sin((x + j * 130) / l * 2.1) * (2 + j * 1.6)]); const b = forma([...p, [2100, y + 24 + j * 5, 1], [-60, y + 24 + j * 5, 1]]), u = mix(K.m[1], '#FFF3D0', 0.35); gran(c, b, (k) => { k.fillStyle = grad(k, 0, y - 4, 0, y + 14 + j * 5, rgba(u, 0.5), rgba(u, 0)); k.fillRect(-60, y - 20, 2200, 80) }, 0.7) }
  for (const b of [[700, HX + 74, 34, 1], [880, HX + 34, 18, -1, 1], [1120, HX + 92, 46, -1], [1390, HX + 48, 24, 1, 1], [420, HX + 40, 20, 1]]) barcoN(c, b)
}
const SOIS = [['#FFE38F', '#F9C04E', '#F0953F', '#FFF0BE'], ['#FFF6D2', '#FFE28C', '#F6BE58', '#FFF8DC'], ['#FFC765', '#F58B3E', '#DB5F3A', '#FFD08A']] // morning, midday, sunset
function solPaseo(c, i) { const [a, b, s, h] = SOIS[i]; for (const [q, o] of [[150, 0.2], [108, 0.28]]) { c.fillStyle = rgba(h, o); c.beginPath(); c.arc(0, 0, q, 0, 7); c.fill() } const f = elipse(0, 0, 70, 70); c.fillStyle = grad(c, -30, -70, 20, 70, a, b); c.fill(f.p); gran(c, f, (k) => { borde(k, f, 8, -12, 14, s, 0.5); mancha(k, -20, -30, 50, 44, '#FFF6CF', 0.7) }) }
function brilloPaseo(c, cor) { const r = semilla(8); for (let j = 0; j < 300; j++) { const t = r() ** 1.5, y = 4 + t * 300, x = (r() + r() + r() - 1.5) * (110 + t * 520), w = (3 + t * 24) * (0.5 + r()), h = 0.7 + t * 2; c.fillStyle = rgba(cor, (0.95 - t * 0.55) * (0.4 + r() * 0.55)); c.fill(new Path2D(`M${x - w} ${y}Q${x} ${y - h * 2} ${x + w} ${y}Q${x} ${y + h} ${x - w} ${y}Z`)) } }

/* ---------- the close: dusk over the bay, and the animal nobody has seen ---------- */
function peche(c, w, h, hx, sx, R) { // hx: horizon; the sun sits on it at sx with radius R
  c.fillStyle = grad(c, 0, 0, 0, hx, [0, '#1E4354'], [0.4, '#3F6473'], [0.66, '#A58A86'], [0.84, '#EDA077'], [1, '#F9BE77']); c.fillRect(0, 0, w, hx + 2)
  gran(c, recta([[0, 0], [w, 0], [w, hx], [0, hx]]), (k) => { mancha(k, sx, hx - R, Math.max(w * 0.5, 900), hx * 0.6, '#FFB872', w > 1000 ? 0.6 : 0.4); mancha(k, 0, 0, w * 0.7, hx * 0.5, '#183B4B', 0.55) }, 0.45)
  const r = semilla(31); for (let i = 0; i < w * hx / 14000; i++) { const y = r() * hx * 0.42; c.fillStyle = rgba('#FFF3D6', (0.75 - y / hx) * (0.4 + r() * 0.6)); c.fill(elipse(r() * w, y, 0.7 + r() * 1.1, 0.7 + r() * 1.1).p) }
  for (const [q, a] of [[1.7, 0.12], [1.32, 0.18]]) { c.fillStyle = rgba('#FFD08A', a); c.beginPath(); c.arc(sx, hx - R * 0.62, R * q, 0, 7); c.fill() }
  const f = elipse(sx, hx - R * 0.62, R, R); c.fillStyle = grad(c, 0, hx - R * 1.6, 0, hx + R * 0.3, '#FFDC84', '#F9A64C', '#EC6F45'); c.fill(f.p); gran(c, f, (k) => borde(k, f, -10, -26, 30, '#E2573A', 0.55))
  for (const n of [[sx - R * 0.7, hx - R * 0.8, R * 1.8, 11, 0.85], [sx + R, hx - R * 0.42, R * 1.4, 8, 0.8], [w * 0.2, hx - 110, w * 0.34, 12, 0.7], [w * 0.5, hx * 0.52, w * 0.22, 9, 0.4]]) nube(c, ...n, '#F7B98C', '#B4635F')
  c.fillStyle = grad(c, 0, hx, 0, h, [0, '#EC8B62'], [0.06, '#A9747A'], [0.2, '#5A657D'], [0.5, '#2C4D66'], [1, '#16374A']); c.fillRect(0, hx, w, h - hx)
  c.save(); c.translate(sx, hx); c.scale(R / 130, 1); brilloPaseo(c, '#FFD79A'); c.restore()
  const i = (x, a, b) => { const g = forma([[x - a, hx + 2, 1], [x - a * 0.86, hx - b * 0.7], [x - a * 0.4, hx - b], [x + a * 0.2, hx - b * 0.74], [x + a, hx + 2, 1]]); c.fillStyle = grad(c, 0, hx - b, 0, hx, '#6F7584', '#C98C7C'); c.fill(g.p); gran(c, g, (k) => borde(k, g, -5, 6, 6, '#FFC891', 0.7)) }
  i(w * 0.12, w * 0.06, h * 0.03); i(w * 0.25, w * 0.1, h * 0.052); i(w * 0.37, w * 0.05, h * 0.022)
}
function pecheTerra(c, w, h, cume) { // cume: [x, y] where it stands
  const [px, py] = cume, liña = [...(w > 1000 ? [[-20, py + 130, 1], [w * 0.15, py + 115], [px - 330, py + 62]] : [[-20, py + 104, 1], [px - 320, py + 46]]), [px - 150, py + 14], [px, py], [px + 130, py + 9], [px + 330, py + 52], [w + 20, py + 80, 1]], f = forma([...liña, [w + 20, h + 20, 1], [-20, h + 20, 1]])
  c.fillStyle = grad(c, 0, py, 0, h, '#2C5A58', '#143C45', '#0F2A30'); c.fill(f.p); gran(c, f, (k) => { borde(k, f, 0, 22, 14, '#F0A66B', 0.7) })
  herba(c, f, 420, 12, () => '#D9A46A'); const r = semilla(14), y = (x) => { const s = mostrar(liña, 12), i = Math.max(1, s.findIndex((q) => q[0] >= x)); return s[i][1] }
  for (let i = 0; i < w * 0.45; i++) { const x = r() * w, l = 6 + r() * 15, v = (r() - 0.4) * 10, b = y(x) + 4; c.fillStyle = mix('#1F4A4C', '#E0A56C', r() ** 3); c.fill(new Path2D(`M${x - 1.3} ${b}Q${x + v * 0.2} ${b - l * 0.6} ${x + v} ${b - l}Q${x + v * 0.4 + 1.3} ${b - l * 0.5} ${x + 1.4} ${b}Z`)) }
  pena(c, [[px + 190, py + 50, 1], [px + 200, py + 2], [px + 240, py - 22, 1], [px + 290, py - 12], [px + 318, py + 20, 1], [px + 326, py + 66, 1]], { s: 16, o: [0.5, 0.7], cor: '#7F8E95', sombra: '#2B4A58', luz: '#FFC48F' })
  for (const [a, s, q] of [[-300, 78, 1], [350, 84, 2], [-520, 90, 3], [560, 92, 4]]) if (px + a > -40 && px + a < w + 40) toxo(c, px + a, y(Math.max(1, Math.min(w, px + a))) + 34, s, 60 + q)
  for (const a of [-420, 450, -680, 690]) if (px + a > -80 && px + a < w + 80) for (const [g, l] of [[-2.4, 120], [-0.75, 126], [-1.32, 122]]) fento(c, px + a, y(Math.max(1, Math.min(w, px + a))) + 84, l, g, '#173F48', '#4E7F62')
}
/** Card of a place for the flight, 784 x 356. */
/* three more places of the route: a plain wayside cross, and the Pinta coming in */
function cruz(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); const p = (l, o = {}) => corpo(c, recta(l), { ...GR, s: 5, ...o })
  bloque(c, 0, 6, 120, 15, 0.12); bloque(c, 1, -9, 84, 14, 0.12); bloque(c, 2, -23, 48, 18, 0.16)
  p([[-5, -41], [9, -41], [7, -164], [-3, -164]]); bloque(c, 2, -164, 26, 11, 0.2)
  p([[-3, -175], [7, -175], [7, -226], [-3, -226]], { s: 4 }); p([[-23, -199], [27, -199], [27, -209], [-23, -209]], { s: 4 }); c.restore()
}
function carabela(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s)
  const vela = (pts) => corpo(c, forma(pts), { cor: '#FFF6E4', sombra: '#D99A6E', s: 20, o: [0.8, 0.3], as: 0.6 }), pau = (a, b, w, h) => { c.fillStyle = '#3A2A2A'; c.fillRect(a, b, w, h) }
  c.strokeStyle = rgba('#3A2A2A', 0.55); c.lineWidth = 1.2; for (const [a, b, d, e] of [[2, -196, -112, -52], [2, -196, 118, -44], [76, -150, 150, -52], [-76, -140, -124, -56]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke() }
  pau(0, -200, 5, 180); pau(74, -154, 4, 130); pau(-79, -146, 4, 110)
  vela([[-46, -176, 1], [4, -181], [50, -176, 1], [60, -124], [54, -66, 1], [2, -76], [-46, -66, 1], [-38, -120]])
  vela([[46, -138, 1], [76, -142], [106, -138, 1], [114, -102], [108, -62, 1], [78, -69], [52, -62, 1], [56, -100]])
  vela([[-60, -148, 1], [-68, -100], [-62, -54, 1], [-92, -58], [-126, -52, 1], [-96, -96]])
  c.fillStyle = C.barro; for (const [a, b] of [[4, -200], [77, -154]]) c.fill(forma([[a, b, 1], [a + 14, b + 2], [a + 28, b - 2, 1], [a + 16, b + 9], [a, b + 10, 1]]).p)
  const h = forma([[-132, -58, 1], [-84, -52, 1], [-78, -34, 1], [0, -28], [72, -34, 1], [80, -48, 1], [136, -54, 1], [112, -6], [84, 20, 1], [-92, 20, 1], [-118, -8]])
  corpo(c, h, { cor: '#9A5836', sombra: '#4A2726', luz: '#F2B27C', s: 16, o: [0.5, 0.8] })
  c.save(); c.clip(h.p); c.strokeStyle = rgba('#3A2222', 0.55); c.lineWidth = 2.4; for (const q of [-22, -8, 6]) { c.beginPath(); c.moveTo(-136, q - 12); c.quadraticCurveTo(0, q + 8, 140, q - 14); c.stroke() } c.restore()
  c.fillStyle = rgba('#FFF3D6', 0.75); for (const [a, b, w] of [[-20, 24, 104], [30, 31, 70], [-60, 34, 46]]) c.fill(elipse(a, b, w, 2.2).p); c.restore()
}
function mini(c, id) {
  const hora = { virxe: 'mañá', cosme: 'mañá', antonio: 'tarde', lameiros: 'tarde', trindade: 'solpor', pinta: 'mañá' }[id], i = ['mañá', 'tarde', 'solpor'].indexOf(hora)
  c.save(); c.scale(0.55, 0.55); c.translate(-560, -330); ceoPaseo(c, hora); c.translate(id === 'virxe' ? 1500 : 1560, id === 'trindade' ? 540 : 470); solPaseo(c, i); c.restore()
  if (id === 'pinta') carabela(c, 380, 286, 1.12)
  else {
    const s = forma([[-20, 230], [120, 214], [300, 236], [470, 206], [640, 190], [804, 210], [804, 400, 1], [-20, 400, 1]]); corpo(c, s, { cor: '#8FB089', sombra: '#4F8270', luz: '#F5E3A6', s: 18, o: [-0.5, 0.8] }); arbores(c, [[70, 246, 60], [110, 252, 70], [610, 226, 66], [660, 226, 78], [716, 232, 70]], 0.25, 77)
    if (id === 'trindade') { casa.acesa = true; for (const [x, y, k] of [[150, 322, 1.25], [250, 326, 1.4], [600, 322, 1.35], [712, 326, 1.2]]) { c.save(); c.translate(x, y); c.scale(k, k); casa(c, 0, 0, 38, 58, 42, { t: CASAS[x % 3][0], porta: 1 }); c.restore() } casa.acesa = false }
    else arbores(c, [[60, 322, 150], [122, 326, 176], [650, 322, 168], [722, 326, 150]], 0.55, 78)
    if (id === 'virxe') { c.save(); c.translate(390, 322); c.scale(0.8, 0.8); monumento(c, 0, 0); c.restore() } else if (id === 'lameiros') petroglifos(c, 385, 322, 1.12); else if (id === 'antonio') cruz(c, 390, 322, 1.1); else if (id === 'cosme') fonte(c, 390, 324, 2.7); else cruceiro(c, 410, 324, 1.05)
  }
  const f = forma([[-20, 318], [200, 322], [420, 318], [620, 324], [804, 318], [804, 400, 1], [-20, 400, 1]]); corpo(c, f, { cor: '#4E7E62', sombra: '#1F5450', luz: '#D9CF85', s: 9, o: [0, -0.9] })
}
