// Personajes articulados de la introducción, calcados de la ilustración familiar del BFA.
// Medidas de la ilustración original: el piso está en y = 1777. Cada pieza gira sobre su articulación.
import { box, F, g, L, oval, pivot } from './pen'

export const FLOOR = 1777

export interface Foot { x: number; lift: number; pitch: number; dir: number }
export interface Pose {
  y: number; lean: number; head: number; face: [number, number]; eye: number; mouth: number; breath: number
  hat: number; hatY: number; hair: number; knee: number; feet: Foot[]
}
export interface FarmerPose extends Pose { grip: [number, number]; arm: number[]; wheat: number }
export interface GirlPose extends Pose { arm: number; load: number; fronds: number }
export interface BoyPose extends Pose { armL: number[]; armR: number[] }
export interface MotherPose extends Pose { skirt: number; crate: number; crateY: number; veg: number; inCrate?: (() => void) | null }

interface Build { l1: number; l2: number; r: number[]; pants: string; c1: string; c2: string; shaft: number; boot: number; ankle?: number }

function capsule(c: string, x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, a = Math.atan2(y1 - y0, x1 - x0), b = Math.acos(Math.max(-1, Math.min(1, (r0 - r1) / d)))
  g.fillStyle = c; g.beginPath(); g.arc(x0, y0, r0, a + b, a - b + Math.PI * 2); g.arc(x1, y1, r1, a - b, a + b); g.closePath(); g.fill()
}

// Dos huesos que alcanzan un punto. side: hacia qué lado se dobla la articulación
function reach(x0: number, y0: number, x1: number, y1: number, l1: number, l2: number, side: number) {
  const dx = x1 - x0, dy = y1 - y0
  let d = Math.hypot(dx, dy)
  const max = (l1 + l2) * .9995, gap = Math.max(0, d - max)
  if (gap) { x1 = x0 + dx / d * max; y1 = y0 + dy / d * max; d = max }
  d = Math.max(d, Math.abs(l1 - l2) + 1)
  const a = Math.atan2(dy, dx) - side * Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
  return { jx: x0 + l1 * Math.cos(a), jy: y0 + l1 * Math.sin(a), x: x1, y: y1, gap }
}

// ── Pierna con bota ──
function leg(hip: [number, number], foot: Foot, k: Build & { knee: number }) {
  const alto = k.ankle ?? 49, ty = FLOOR - alto - foot.lift
  const h = reach(hip[0], hip[1], foot.x, ty, k.l1, k.l2, k.knee)
  const heel = h.gap ? Math.min(.9, h.gap / 45) * k.knee : 0       // al quedar atrás, el talón se despega solo
  capsule(k.pants, hip[0], hip[1], k.r[0], h.jx, h.jy, k.r[1])
  const m = .55, mx = h.jx + (h.x - h.jx) * m, my = h.jy + (h.y - h.jy) * m
  capsule(k.pants, h.jx, h.jy, k.r[1], mx, my, k.r[2])
  const e = k.boot, a = Math.atan2(h.y - h.jy, h.x - h.jx) - Math.PI / 2
  g.save(); g.translate(h.x, h.y)
  g.save(); g.rotate(foot.pitch + heel); g.scale(foot.dir * e, e)
  F(k.c2, 'M-33 -14L31 -14L31 2L63 2C86 5 98 22 98 44L-31 44Z')
  F(k.c1, 'M38 44C38 17 53 3 63 3C86 5 98 22 98 44Z')
  F('#6B4522', 'M-31 41L98 41L98 49L24 49C16 40 0 40 -6 49L-31 49Z')
  g.restore()
  g.rotate(a)
  g.scale(e, e)
  F(k.c2, `M-34 ${-k.shaft + 40}L34 ${-k.shaft + 40}L31 6C20 14 -20 14 -33 6Z`)
  F(k.c1, `M-42 ${-k.shaft}L42 ${-k.shaft}L42 ${-k.shaft + 47}L-41 ${-k.shaft + 47}Z`)
  g.restore()
}

// ── Manos (muñeca en 0,0; dedos hacia abajo; pulgar hacia +x) ──
const HAND = 'M-22 -12L22 -12C26 5 40 14 62 20C72 24 68 36 58 36C46 36 36 32 28 30L40 88C42 99 31 101 27 93L20 78L22 104C22 113 11 113 9 105L3 84L5 102C4 110 -5 108 -8 100L-20 62C-26 40 -26 15 -22 -12Z'
function hand(c: string, x: number, y: number, a: number, flip: number, e: number, fist: boolean) {
  g.save(); g.translate(x, y); g.rotate(-a); g.scale(flip * e, e)
  if (fist) {
    F(c, 'M-24 -10L24 -10C31 0 33 12 31 20C34 26 33 32 30 36C33 42 31 48 27 51C26 60 16 62 8 61L-10 61C-24 60 -30 46 -30 30C-30 12 -28 0 -24 -10Z')
    L('rgba(150,80,50,.45)', 2.5, 'M30 20L10 21M29 36L10 36M26 50L10 49')
  } else F(c, HAND)
  g.restore()
}
const tip = (x: number, y: number, a: number, l: number): [number, number] => [x + Math.sin(a) * l, y + Math.cos(a) * l]

const eyes = (list: number[][], open: number) => list.forEach(([x, y, rx, ry, a]) => {
  oval('#1C211C', x, y, rx + (1 - open) * 2, Math.max(ry * open, 1.8), a)
  if (open > .6) oval('rgba(255,255,255,.85)', x + rx * .3, y - ry * .38, rx * .28, ry * .22)
})

// ══ Agricultor ══
export function pitchfork() {   // punta inferior del mango en 0,0
  g.fillStyle = '#845028'; g.beginPath(); box(-14, -770, 28, 770, 12); g.fill()
  g.fillStyle = '#262D22'
  g.beginPath(); box(-22, -850, 44, 92, 6); box(-87, -862, 173, 20, 8)
  for (const x of [-78, -22, 27, 77]) box(x - 9, -1011, 18, 160, 9)
  g.fill()
}
const K_FARMER: Build = { l1: 181, l2: 183, r: [44, 34, 31], pants: '#304767', c1: '#E7AE47', c2: '#D18D3C', shaft: 112, boot: 1 }
export function farmer(p: FarmerPose) {
  const C = 405, py = 1365 + p.y
  const k = { ...K_FARMER, knee: p.knee }
  leg([350, py], { ...p.feet[0], x: C + p.feet[0].x }, k)
  leg([460, py], { ...p.feet[1], x: C + p.feet[1].x }, k)
  // mano que lleva el trinche: el punto viene del mundo, se pasa al marco del torso
  const cos = Math.cos(-p.lean), sen = Math.sin(-p.lean)
  const toTorso = (x: number, y: number): [number, number] => { const dx = x - C, dy = y - py; return [C + dx * cos - dy * sen, 1365 + dx * sen + dy * cos] }
  const [hx, hy] = toTorso(p.grip[0], p.grip[1])
  const Bi = reach(300, 1012, hx, hy, 166, 150, -1)
  const a2 = Math.atan2(Bi.x - Bi.jx, Bi.y - Bi.jy)
  g.save(); g.translate(0, p.y); g.translate(C, 1365); g.rotate(p.lean); g.scale(1 / p.breath, p.breath); g.translate(-C, -1365)
  F('#A2A4A1', 'M322 952C290 968 273 988 268 1012L306 1150L311 1226L345 1240L470 1240L487 1226L492 1150L516 1012C512 985 500 970 478 960Z')
  // mangas
  const D = [497, 1012], [dx, dy] = tip(D[0], D[1], p.arm[0], 166), [mx, my] = tip(dx, dy, p.arm[1], 128)
  capsule('#A2A4A1', 300, 1012, 36, Bi.jx, Bi.jy, 30)
  capsule('#A2A4A1', D[0], D[1], 36, dx, dy, 30)
  // overol
  F('#292F25', 'M368 915L432 915L432 1000L420 1062L376 1000Z')
  F('#A2A4A1', 'M338 1004L374 988L420 1062L436 988L462 1000L455 1064L356 1064Z')
  F('#304767', 'M307 968L329 955L340 1000L361 1057L451 1057L461 946L487 954L481 1000L474 1060L480 1185L488 1226L486 1310L506 1372C500 1400 480 1404 462 1404L420 1372L392 1372L350 1404C325 1404 306 1396 306 1372L316 1300L311 1226L336 1185L345 1085Z')
  F('#3E5977', 'M375 1095L451 1095L451 1140C451 1186 375 1186 375 1140Z')
  // cuello y camisa
  F('#D98F6E', 'M375 890L376 950C378 966 425 966 428 950L430 890Z')
  F('#CBCBCB', 'M334 937L367 914L376 938L420 1064C408 1045 392 1008 374 989L341 1016Z')
  F('#CBCBCB', 'M430 925C441 919 450 927 456 936L478 1000C466 1001 452 996 443 992L420 1064L427 985Z')
  // cabeza
  pivot(403, 950, p.head, () => {
    const [fx, fy] = p.face, ear = Math.round(fx) / 2
    F('#D58765', `M${360 - ear} 834C338 838 334 862 344 882C350 893 362 896 374 893L376 840Z`)
    F('#E8A885', 'M364 806L476 792L477 880C474 906 455 926 430 926C404 925 384 912 375 893L366 868Z')
    F('#BA795B', 'M368 826C400 812 440 803 474 801L474 808C440 812 400 824 370 836Z')
    F('#6E492E', `M${352 - ear} 832L371 827L374 871C370 874 366 873 364 870L363 852Z`)
    F('#6E492E', 'M467 802L477 802L477 852L470 838Z')
    g.save(); g.translate(fx, fy)
    F('#513019', 'M386 819L412 814L413 823L387 828Z'); F('#513019', 'M440 811L464 809L465 817L442 820Z')
    eyes([[400, 846, 7.5, 11.5, -.12], [452, 838, 7.5, 11.5, -.12]], p.eye)
    L('#CF8463', 4, 'M428 865C433 869 441 868 446 863')
    pivot(436, 892, 0, () => F('#FBFDF9', 'M413 887C430 888 446 884 458 877C459 894 448 905 434 905C422 905 415 897 413 887Z'), 1, p.mouth)
    pivot(452, 890, p.wheat, () => {
      L('#D9A93F', 2.5, 'M440 891C465 889 490 887 520 886M520 886C532 880 542 876 552 876M520 887C532 888 542 890 548 895M515 884C524 876 532 872 540 869')
      for (const [x, y, a] of [[486, 878, .55], [488, 896, -.55], [502, 876, .5], [504, 895, -.5], [517, 878, .42], [518, 892, -.42], [530, 885, 0]]) oval('#EFC14B', x, y, 10.5, 5, a)
    })
    g.restore()
    g.save(); g.translate(0, p.hatY)
    pivot(420, 806, p.hat, () => {
      F('#D48C3A', 'M328 816L354 804L372 824L352 838L341 868L311 861C318 846 324 832 328 816Z')
      F('#B67B32', 'M462 800L512 808C500 822 488 836 477 850L470 826Z')
      F('#E5AD48', 'M328 804C324 770 335 750 356 744C390 732 440 730 456 743C464 750 467 762 470 772L472 786L330 818Z')
      F('#D48C3A', 'M328 804C324 770 335 750 356 744C346 757 345 778 349 796L330 812Z')
      F('#292D26', 'M328 803C370 776 430 763 469 769L479 783C430 778 378 790 326 819Z')
      F('#E5AD48', 'M350 808C390 788 440 778 479 782L512 808L472 804C436 803 400 812 372 823C356 827 346 818 350 808Z')
    })
    g.restore()
  })
  // brazos por delante
  const cuff = (x0: number, y0: number, a: number, c: string) => { g.save(); g.translate(x0, y0); g.rotate(-a); F(c, 'M-34 -10C-15 -17 15 -17 33 -10L31 22C12 27 -12 27 -32 20Z'); g.restore() }
  const [d2, e2] = tip(dx, dy, p.arm[1], 22)
  capsule('#E5987A', d2, e2, 23, mx, my, 20); hand('#E5987A', mx, my, p.arm[2], -1, 1, false); cuff(dx, dy, p.arm[1], '#CBCBCB')
  const [wx, wy] = tip(Bi.jx, Bi.jy, a2, 126)
  const [f2, h2] = tip(Bi.jx, Bi.jy, a2, 22)
  capsule('#E5987A', f2, h2, 23, wx, wy, 20); hand('#E5987A', wx, wy, a2, 1, .95, true); cuff(Bi.jx, Bi.jy, a2, '#CBCBCB')
  g.restore()
}

// ══ Hoja dentada (zanahoria y apio) ══
function frond(c: string, x0: number, y0: number, x1: number, y1: number, w: number, turn = 0) {
  const a = Math.atan2(y1 - y0, x1 - x0) + turn, l = Math.hypot(x1 - x0, y1 - y0)
  g.save(); g.translate(x0, y0); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0)
  const n = 5
  for (const s of [-1, 1]) {
    const pts: number[][] = []
    for (let i = 0; i < n; i++) { const u = i / n, an = w * Math.sin(Math.PI * Math.min(1, .22 + u * .8)); pts.push([l * (u + .16), s * an], [l * (u + .15), s * an * .62]) }
    if (s < 0) { pts.forEach(q => g.lineTo(q[0], q[1])); g.lineTo(l, 0) } else pts.reverse().forEach(q => g.lineTo(q[0], q[1]))
  }
  g.closePath(); g.fill(); g.restore()
}

// ══ Niña ══
const K_GIRL: Build = { l1: 131, l2: 132, r: [29, 26, 25], pants: '#544250', c1: '#A3A038', c2: '#827831', shaft: 98, boot: .82, ankle: 40 }
export function girl(p: GirlPose) {
  const C = 722, py = 1474 + p.y, k = { ...K_GIRL, knee: p.knee }
  leg([689, py], { ...p.feet[0], x: C + p.feet[0].x }, k)
  leg([753, py], { ...p.feet[1], x: C + p.feet[1].x }, k)
  g.save(); g.translate(C, 1470 + p.y); g.rotate(p.lean); g.scale(1 / p.breath, p.breath); g.translate(-C, -1470)
  F('#544250', 'M661 1430L780 1430L783 1474C783 1500 760 1503 750 1503L735 1496L707 1496L690 1503C672 1503 660 1494 660 1474Z')
  F('#CC933A', 'M676 1232C695 1242 725 1244 741 1232C760 1238 776 1248 786 1260L803 1318L782 1327L782 1400L779 1446C750 1470 690 1469 660 1447L655 1400L657 1348L640 1300L645 1250Z')
  F('#E0997A', 'M686 1195L738 1200L741 1230C730 1257 694 1257 679 1231L686 1222Z')
  // cabeza con coleta
  pivot(712, 1218, p.head, () => {
    const [fx, fy] = p.face, ear = Math.round(fx) / 2
    pivot(655, 1068, p.hair, () => F('#835726', 'M672 1050C632 1043 610 1070 606 1110C605 1140 606 1160 603 1182C599 1200 594 1214 586 1228C598 1222 606 1214 611 1203C609 1215 605 1225 599 1233C626 1229 641 1206 651 1185L680 1080Z'))
    F('#9A632D', 'M664 1052C692 1045 720 1045 738 1055C758 1068 769 1092 768 1130L700 1150L656 1160C638 1158 631 1145 627 1130C620 1100 630 1065 664 1052Z')
    F('#D88468', `M${668 - ear} 1156C652 1144 636 1153 638 1170C640 1186 656 1190 672 1182Z`)
    F('#E8A885', 'M686 1097C712 1091 745 1093 760 1112C768 1130 772 1150 773 1170C772 1196 755 1218 722 1218C694 1216 675 1192 668 1160C674 1140 682 1120 686 1097Z')
    g.save(); g.translate(fx, fy)
    F('#9A632D', 'M679 1127L704 1121L705 1129L680 1136Z'); F('#9A632D', 'M732 1114L756 1110L757 1118L734 1122Z')
    eyes([[695, 1152, 7, 10.5, -.1], [747, 1140, 7, 10.5, -.1]], p.eye)
    L('#CF8463', 3.5, 'M722 1163C727 1167 733 1166 738 1162')
    pivot(733, 1184, 0, () => F('#FBFDF9', 'M711 1179C728 1179 743 1176 755 1170C757 1186 748 1199 733 1199C721 1198 713 1190 711 1179Z'), 1, p.mouth)
    g.restore()
    F('#9A632D', 'M664 1052C692 1045 720 1045 738 1055C756 1066 767 1088 768 1118C757 1102 740 1095 715 1095L687 1098C681 1120 671 1146 656 1156C640 1160 631 1145 627 1130C620 1100 630 1065 664 1052Z')
    L('#F1D155', 10, 'M648 1073C656 1068 662 1060 671 1057')
  })
  // brazos con las zanahorias
  g.save(); g.translate(0, p.load)
  pivot(715, 1290, p.arm, () => {
    F('#E0997A', 'M770 1300L798 1306C807 1335 808 1355 808 1387C795 1382 783 1370 780 1356Z')
    const m = p.fronds
    L('#7F8236', 12, 'M836 1320C838 1285 834 1258 822 1235'); frond('#847F34', 832, 1245, 780, 1182, 26, m)
    L('#9CA641', 11, 'M845 1330C850 1300 848 1270 846 1245'); frond('#9CA641', 847, 1290, 829, 1178, 24, m * 1.1)
    frond('#8E9238', 858, 1312, 876, 1232, 20, m * .8)
    L('#9CA641', 10, 'M855 1335C870 1310 884 1285 900 1250'); frond('#9CA641', 884, 1290, 910, 1200, 28, m * 1.2)
    frond('#A2AC40', 905, 1262, 966, 1238, 18, m)
    L('#B6C94B', 10, 'M862 1345C880 1320 890 1300 905 1270M866 1350C890 1330 930 1310 950 1306M870 1354C900 1338 940 1338 960 1334')
    frond('#B6C94B', 884, 1300, 916, 1224, 25, m * .9); frond('#B6C94B', 888, 1330, 918, 1282, 15, m)
    frond('#B6C94B', 928, 1312, 984, 1290, 16, m * 1.2); frond('#B6C94B', 944, 1336, 1008, 1332, 18, m * 1.3)
    F('#C86335', 'M808 1387C806 1350 815 1311 838 1310C849 1310 847 1325 840 1342L812 1402Z')
    F('#DC753D', 'M814 1384C821 1350 836 1327 852 1327C863 1327 866 1340 866 1352C850 1372 830 1387 812 1402Z')
    F('#DC753D', 'M818 1420L836 1420L813 1478C807 1466 809 1455 812 1445Z')
    F('#E8A885', 'M858 1366L884 1340C896 1336 910 1338 906 1348L897 1354C902 1360 898 1368 893 1370C896 1378 890 1384 882 1383L864 1384Z')
    F('#E2984A', 'M864 1350C876 1351 875 1375 864 1386C845 1406 826 1413 816 1421L771 1477C774 1455 790 1426 800 1410C812 1385 835 1360 864 1350Z')
    L('#6B4522', 4, 'M826 1381C832 1375 838 1378 841 1385')
    F('#E8A885', 'M620 1318L664 1312C672 1375 705 1404 745 1405L770 1405C785 1402 795 1392 801 1390C803 1395 797 1401 787 1407C797 1412 806 1418 816 1428C823 1435 818 1441 812 1438C820 1446 812 1451 800 1447C785 1443 770 1436 755 1431C720 1433 690 1431 665 1413C640 1396 622 1360 620 1318Z')
  })
  g.restore()
  F('#CC933A', 'M660 1240L645 1250C625 1265 610 1300 611 1348L668 1348L690 1280Z'); F('#CC933A', 'M762 1240L786 1260L803 1318L778 1328L755 1290Z')
  g.restore()
}

// ══ Niño ══
const K_BOY: Build = { l1: 129, l2: 131, r: [30, 26, 25], pants: '#544250', c1: '#A3A038', c2: '#827831', shaft: 128, boot: .9, ankle: 44 }
export function boy(p: BoyPose) {
  const C = 1166, py = 1474 + p.y, k = { ...K_BOY, knee: p.knee }
  leg([1134, py], { ...p.feet[0], x: C + p.feet[0].x }, k)
  leg([1201, py], { ...p.feet[1], x: C + p.feet[1].x }, k)
  g.save(); g.translate(C, 1470 + p.y); g.rotate(p.lean); g.scale(1 / p.breath, p.breath); g.translate(-C, -1470)
  F('#544250', 'M1106 1420L1228 1420L1231 1474C1231 1498 1210 1503 1200 1503L1180 1496L1158 1496L1138 1503C1115 1503 1105 1494 1105 1474Z')
  const arm = (sx: number, sy: number, [a1, a2, a3]: number[], flip: number, c: string) => {
    const [ex, ey] = tip(sx, sy, a1, 100), [wx, wy] = tip(ex, ey, a2, 88)
    capsule(c, sx, sy, 20, ex, ey, 18); capsule(c, ex, ey, 18, wx, wy, 14); hand(c, wx, wy, a3, flip, .68, false)
    g.save(); g.translate(sx, sy); g.rotate(-a1); F('#518793', 'M-27 0C-27 -36 27 -36 27 0L33 82C12 88 -12 88 -33 82Z'); g.restore()
  }
  arm(1236, 1250, p.armR, -1, '#DE9072')
  F('#518793', 'M1138 1198C1140 1240 1198 1240 1205 1200C1225 1208 1242 1220 1250 1236L1236 1290L1226 1320L1226 1370L1230 1437C1190 1451 1130 1453 1103 1432L1102 1320L1090 1290L1092 1232C1105 1212 1125 1203 1138 1198Z')
  F('#45777F', 'M1219 1298C1212 1370 1180 1430 1104 1432C1130 1453 1190 1451 1230 1437L1226 1370L1226 1315Z')
  F('#FFFEFE', 'M1138 1197C1142 1192 1148 1188 1153 1186L1187 1186C1195 1189 1201 1195 1206 1200C1198 1241 1138 1241 1138 1197Z')
  F('#D98F6E', 'M1152 1172L1187 1170L1186 1205C1184 1217 1154 1217 1152 1205Z')
  pivot(1170, 1186, p.head, () => {
    const [fx, fy] = p.face, ear = Math.round(fx) / 2
    F('#825528', 'M1200 1080L1238 1090C1236 1106 1232 1112 1225 1119L1207 1138L1196 1130Z')
    F('#825528', 'M1100 1056L1116 1058L1106 1095L1099 1088Z')
    F('#E8A885', 'M1106 1056L1214 1070L1207 1136L1212 1150C1205 1171 1188 1185 1160 1185C1124 1184 1099 1166 1097 1130C1098 1105 1101 1085 1106 1056Z')
    F('#BE7D5E', 'M1107 1058C1130 1062 1140 1077 1148 1084C1160 1090 1190 1086 1211 1082L1210 1092C1185 1098 1160 1097 1145 1091C1128 1080 1115 1072 1105 1070Z')
    F('#D98F6E', `M${1210 - ear} 1119C1222 1103 1242 1105 1242 1125C1242 1146 1228 1156 1210 1152Z`)
    F('#C9785A', `M${1216 - ear} 1126C1224 1115 1234 1117 1234 1127C1234 1139 1226 1144 1216 1143Z`)
    g.save(); g.translate(fx, fy)
    F('#513019', 'M1111 1070L1137 1072L1138 1080L1112 1078Z'); F('#513019', 'M1168 1086L1193 1085L1194 1093L1172 1093Z')
    eyes([[1125, 1103, 7, 11, .1], [1176, 1112, 7, 11, .1]], p.eye)
    L('#CF8463', 3.5, 'M1130 1125C1135 1129 1143 1129 1148 1125')
    pivot(1138, 1148, 0, () => F('#FBFDF9', 'M1113 1133C1130 1142 1148 1145 1163 1145C1161 1159 1150 1164 1140 1164C1122 1164 1113 1150 1113 1133Z'), 1, p.mouth)
    g.restore()
    g.save(); g.translate(0, p.hatY)
    pivot(1180, 1070, p.hat, () => {
      F('#314867', 'M1108 1048C1118 1006 1145 991 1172 992C1216 994 1247 1025 1247 1060C1247 1076 1243 1089 1237 1098L1210 1084L1110 1062Z')
      F('#44767D', 'M1081 1060C1092 1038 1118 1030 1142 1031C1180 1032 1205 1060 1215 1080L1180 1084C1165 1087 1155 1087 1147 1081C1130 1065 1110 1056 1081 1060Z')
    })
    g.restore()
  })
  arm(1104, 1248, p.armL, 1, '#E5987A')
  g.restore()
}

// ══ Agricultora ══
const K_MOTHER: Build = { l1: 177, l2: 179, r: [37, 30, 27], pants: '#304767', c1: '#E7AE47', c2: '#D18D3C', shaft: 106, boot: .95, ankle: 47 }
export function mother(p: MotherPose) {
  const C = 1432, py = 1374 + p.y, k = { ...K_MOTHER, knee: p.knee }
  leg([1396, py], { ...p.feet[0], x: C + p.feet[0].x }, k)
  leg([1476, py], { ...p.feet[1], x: C + p.feet[1].x }, k)
  g.save(); g.translate(C, 1365 + p.y); g.rotate(p.lean); g.scale(1 / p.breath, p.breath); g.translate(-C, -1365)
  F('#304767', 'M1360 1230L1500 1230C1512 1270 1516 1320 1514 1380L1362 1385Z')
  g.save(); g.transform(1, 0, p.skirt, 1, -p.skirt * 1250, 0)
  F('#827C30', 'M1357 1235L1499 1235C1494 1330 1478 1440 1466 1533C1424 1537 1378 1536 1338 1530C1337 1440 1341 1330 1357 1235Z')
  g.restore()
  F('#518793', 'M1398 1004C1374 1014 1359 1030 1356 1056L1352 1130L1384 1120Z')
  F('#E09B72', 'M1418 990L1484 985L1470 1020L1450 1060L1400 1060Z')
  F('#F3F3EE', 'M1400 1046L1450 1050L1440 1080L1392 1080Z')
  F('#827C30', 'M1392 1010L1420 1002L1398 1070L1434 1073L1471 994L1493 1000L1492 1080L1502 1160L1499 1250L1357 1250L1370 1160L1380 1080Z')
  F('#528694', 'M1489 1003C1525 1015 1553 1060 1558 1105L1564 1186L1526 1184C1524 1150 1520 1125 1513 1106L1500 1145L1487 1090Z')
  // cabeza: ala trasera, pelo, cuello, cara, sombrero
  pivot(1452, 990, p.head, () => {
    const [fx, fy] = p.face
    g.save(); g.translate(0, p.hatY); pivot(1450, 870, p.hat, () => {
      F('#CB9239', 'M1316 863C1312 905 1335 950 1375 963L1400 900L1395 855Z'); F('#CB9239', 'M1530 930L1597 935C1580 960 1560 975 1540 982Z')
    }); g.restore()
    pivot(1450, 930, p.hair, () => {
      F('#A16A34', 'M1392 862C1384 890 1388 918 1381 930C1364 944 1364 960 1371 968C1349 980 1344 1006 1360 1018C1376 1029 1396 1022 1402 1012L1440 1000L1440 870Z')
      F('#A16A34', 'M1478 925C1500 918 1531 934 1536 955C1535 964 1531 970 1528 973C1552 981 1556 1006 1540 1018C1520 1030 1490 1021 1476 1000L1470 950Z')
    })
    F('#D58C66', 'M1433 960L1477 945L1478 1000L1450 1030L1418 1010C1430 1000 1434 985 1433 960Z')
    F('#E8A885', 'M1393 870L1450 862L1497 925L1484 936C1478 953 1460 973 1435 973C1404 971 1389 946 1391 915Z')
    F('#8A5122', 'M1386 858L1420 858L1428 872L1410 880C1400 886 1393 896 1390 908Z')
    F('#C47F60', 'M1418 862L1442 868C1462 895 1482 915 1497 925L1482 932C1456 906 1440 890 1416 878Z')
    g.save(); g.translate(fx, fy)
    F('#513019', 'M1406 872L1425 868L1426 875L1409 880Z')
    eyes([[1413, 893, 6.8, 10.5, .12], [1459, 903, 6.8, 10.5, .12]], p.eye)
    L('#CF8463', 3.5, 'M1419 915C1424 919 1430 919 1434 917')
    pivot(1428, 942, 0, () => {
      F('#CC4F5C', 'M1406 928C1420 935 1436 937 1449 934C1446 951 1434 957 1424 954C1413 951 1407 941 1406 928Z')
      F('#FFFEFE', 'M1411 932C1422 937 1435 938 1445 937C1438 945 1420 944 1411 932Z')
    }, 1, p.mouth)
    g.restore()
    g.save(); g.translate(0, p.hatY); pivot(1450, 870, p.hat, () => {
      F('#E6AD44', 'M1410 830C1420 800 1450 793 1480 798C1511 805 1526 830 1523 852L1597 935C1570 941 1540 937 1520 928C1480 908 1440 872 1408 860C1380 851 1345 858 1316 864C1350 845 1380 837 1410 830Z')
      F('#F0BF6B', 'M1316 864C1345 847 1385 838 1415 846C1450 858 1500 905 1540 924C1562 933 1580 936 1597 935C1572 945 1540 941 1515 931C1475 911 1440 871 1405 859C1375 853 1340 858 1316 864Z')
      F('#CB9239', 'M1427 811C1460 811 1490 824 1509 846C1480 831 1455 821 1427 817Z')
    }); g.restore()
  })
  // caja con la cosecha
  g.save(); g.translate(0, p.crateY)
  pivot(1410, 1220, p.crate, () => {
    pivot(1300, 1165, p.veg * .5, () => {
      F('#A4B846', 'M1260 1168C1257 1136 1285 1128 1300 1120C1316 1104 1346 1108 1351 1130L1356 1168Z')
      L('#7F9633', 3, 'M1275 1160C1278 1140 1296 1132 1312 1136C1330 1132 1346 1142 1350 1160M1286 1160C1292 1146 1310 1142 1326 1158M1300 1134C1306 1126 1320 1124 1330 1130')
    })
    pivot(1360, 1165, p.veg, () => {
      L('#B6C94B', 10, 'M1360 1155C1356 1120 1345 1095 1325 1078M1361 1150C1362 1110 1352 1085 1345 1068M1364 1150C1368 1115 1378 1090 1390 1070M1362 1150L1366 1105')
      frond('#B6C94B', 1340, 1092, 1296, 1054, 17); frond('#B6C94B', 1354, 1090, 1332, 1040, 14)
      frond('#B6C94B', 1376, 1100, 1398, 1040, 16); frond('#B6C94B', 1362, 1125, 1370, 1074, 13)
    })
    F('#DC7B44', 'M1348 1168C1348 1136 1358 1130 1370 1130C1382 1131 1386 1145 1386 1168Z')
    pivot(1420, 1168, p.veg * .7, () => {
      F('#81A440', 'M1382 1168C1378 1120 1400 1098 1425 1099C1451 1101 1457 1135 1451 1168Z')
      L('#5F8230', 3, 'M1418 1160C1416 1140 1417 1122 1420 1110M1417 1145L1402 1130M1418 1138L1434 1124')
    })
    pivot(1468, 1168, p.veg * 1.1, () => {
      F('#9CA641', 'M1444 1168C1442 1130 1458 1105 1478 1086L1488 1168Z')
      F('#DFB947', 'M1452 1168C1454 1130 1480 1072 1499 1070C1511 1075 1502 1130 1482 1168Z')
      for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) oval('#F0D27A', 1468 + i * 4 + j * 8 - 6, 1152 - i * 11 + j * 3, 2, 2)
      F('#A4B846', 'M1478 1168C1486 1138 1498 1125 1513 1124C1506 1140 1500 1150 1497 1168Z')
    })
    if (p.inCrate) p.inCrate()
    F('#5A3416', 'M1246 1164L1489 1164L1489 1250L1246 1250Z')
    F('#B6C94B', 'M1262 1187L1350 1187L1350 1193L1262 1193ZM1430 1187L1460 1187L1460 1193L1430 1193Z'); F('#E7B08F', 'M1294 1219L1370 1219L1370 1225L1294 1225Z')
    for (const y of [1160, 1193, 1225]) {
      const h = y === 1160 ? 27 : y === 1193 ? 26 : 30
      g.fillStyle = '#BF8243'; g.fillRect(1245, y, 140, h); g.fillStyle = '#B0713B'; g.fillRect(1385, y, 105, h)
      for (const x of [1254, 1384, 1415, 1479]) for (const nail of [y + 6, y + h - 6]) oval('#682F00', x, nail, 3, 3)
    }
    F('#E5987A', 'M1245 1181L1262 1181C1268 1184 1269 1192 1265 1196C1270 1201 1270 1207 1265 1210C1270 1215 1269 1222 1264 1224C1267 1231 1262 1235 1254 1234C1240 1230 1234 1215 1236 1200C1237 1190 1240 1184 1245 1181Z')
    F('#E5987A', 'M1527 1178L1561 1180C1557 1218 1532 1240 1500 1251C1480 1262 1465 1273 1441 1274C1425 1274 1418 1268 1423 1262C1414 1262 1417 1254 1424 1250L1446 1239C1435 1240 1425 1240 1419 1236C1420 1230 1440 1229 1470 1232C1500 1228 1524 1208 1527 1178Z')
  })
  g.restore()
  F('#528694', 'M1520 1130L1560 1130L1564 1186L1526 1184Z')
  g.restore()
}
