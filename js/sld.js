// ตารางโหลด → สรุปตู้ย่อย → ออกแบบตู้ MDB และวาด Single line diagram (ฟังก์ชันล้วน ไม่มี DOM)
import { breakerFor, cableFor, groundFor } from './calc.js';
import { METER, TX_STD } from './data.js';

const SQ3 = Math.sqrt(3);
const xe = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = x => Math.round(x * 10) / 10;

export function phaseOf(row, system) { return system === 1 ? 'L' : (row.ph === 'L' ? 'A' : row.ph); }

// CB อัตโนมัติจากโหลดของวงจร (×1.25, ขั้นต่ำ 16 A)
export function autoCb(va, ph) {
  const i = ph === 'ABC' ? va / (SQ3 * 400) : va / 230;
  return Math.max(16, breakerFor(i, true).at || 16);
}
// จัดเฟสอัตโนมัติ: วงจร 3φ กระจายเท่ากัน, วงจร 1φ ใส่เฟสที่โหลดน้อยสุดโดยเรียงจากโหลดมากไปน้อย
export function balancePhases(rows) {
  const load = { A: 0, B: 0, C: 0 };
  rows.forEach(r => { if (r.ph === 'ABC') { const v = (Number(r.va) || 0) / 3; load.A += v; load.B += v; load.C += v; } });
  const order = rows.map((r, i) => i).filter(i => rows[i].ph !== 'ABC').sort((a, b) => (Number(rows[b].va) || 0) - (Number(rows[a].va) || 0));
  const out = rows.map(r => ({ ...r }));
  for (const i of order) {
    const ph = ['A', 'B', 'C'].reduce((m, p) => (load[p] < load[m] ? p : m), 'A');
    out[i].ph = ph; load[ph] += Number(out[i].va) || 0;
  }
  return out;
}
export function lightestPhase(rows) {
  const load = { A: 0, B: 0, C: 0 };
  rows.forEach(r => { const v = Number(r.va) || 0; if (r.ph === 'ABC') { load.A += v / 3; load.B += v / 3; load.C += v / 3; } else if (load[r.ph] !== undefined) load[r.ph] += v; });
  return ['A', 'B', 'C'].reduce((m, p) => (load[p] < load[m] ? p : m), 'A');
}

// s = { panel, system: 1|3, df, rows: [{name, va, cb ('auto' หรือ A), ph}] }
export function summarize(s) {
  const system = Number(s.system) === 3 ? 3 : 1;
  const df = (Number(s.df) || 100) / 100;
  const sum = { A: 0, B: 0, C: 0, L: 0 };
  const rows = s.rows.map((x, i) => {
    const qty = x.qty === undefined || x.qty === '' ? 1 : Math.max(0, Number(x.qty) || 0);
    const unit = Number(x.va) || 0, va = qty * unit, ph = phaseOf(x, system);
    const isAuto = x.cb === 'auto' || x.cb === '' || x.cb == null;
    const cb = isAuto ? autoCb(va, ph) : Number(x.cb);
    if (ph === 'ABC') { sum.A += va / 3; sum.B += va / 3; sum.C += va / 3; } else sum[ph] += va;
    const cab = cableFor(cb, 'iec01', 40, 1, ph === 'ABC' ? 3 : 1);
    return { no: i + 1, name: x.name, qty, unit, va, cb, cbAuto: isAuto, ph, poles: ph === 'ABC' ? '3P' : '1P', cable: cab.size, ground: groundFor(cb) };
  });
  const total = system === 3 ? sum.A + sum.B + sum.C : sum.L;
  const demand = total * df;
  const iMax = system === 3 ? Math.max(sum.A, sum.B, sum.C) * df / 230 : demand / 230;
  const avg = (sum.A + sum.B + sum.C) / 3;
  const unbalance = system === 3 && avg ? (Math.max(sum.A, sum.B, sum.C) - avg) / avg * 100 : 0;
  const mainAt = breakerFor(iMax, true).at;
  const feeder = cableFor(mainAt || 0, 'iec01', 40, 1, system);
  return { name: s.panel || 'LP', system, df: df * 100, sum, total, demand, iMax, unbalance, mainAt, feeder: feeder.size, ground: groundFor(mainAt || 0), rows };
}

// แผ่นงาน Excel ตารางโหลด (มีสูตร SUM ให้แก้ต่อใน Excel ได้)
export function loadSheet(p, project, dateStr) {
  const three = p.system === 3;
  // A ลำดับ | B วงจร | C จำนวน | D VA/จุด | E เฟส | F ขั้ว | G VA รวม | H CB | I สาย | J สายดิน | K-M เฟส A-C
  const head = ['ลำดับ', 'รายละเอียดวงจร', 'จำนวน', 'VA/จุด', 'เฟส', 'ขั้ว', 'โหลดรวม (VA)', 'CB (AT)', 'ขนาดสาย (mm²)', 'สายดิน (mm²)', ...(three ? ['เฟส A (VA)', 'เฟส B (VA)', 'เฟส C (VA)'] : [])];
  const R0 = 8;
  const rows = [
    [{ v: 'ตารางโหลด (Load Schedule)', s: 't' }],
    [{ v: 'โปรเจค', s: 'b' }, project],
    [{ v: 'ตู้', s: 'b' }, p.name],
    [{ v: 'ระบบไฟฟ้า', s: 'b' }, three ? '3 เฟส 4 สาย 400/230 V' : '1 เฟส 2 สาย 230 V'],
    [{ v: 'วันที่', s: 'b' }, dateStr],
    [],
    head.map(h => ({ v: h, s: 'h' })),
  ];
  p.rows.forEach((x, i) => {
    const r = R0 + i;
    rows.push([x.no, x.name, x.qty, x.unit, x.ph, x.poles, { f: `C${r}*D${r}`, v: x.va }, x.cb, x.cable ?? '–', x.ground ?? '–',
      ...(three ? ['A', 'B', 'C'].map(ph => ({ f: `IF(E${r}="${ph}",G${r},IF(E${r}="ABC",G${r}/3,0))`, v: x.ph === ph ? x.va : x.ph === 'ABC' ? x.va / 3 : 0 })) : [])]);
  });
  const last = R0 + Math.max(p.rows.length, 1) - 1, T = last + 1;
  rows.push([null, { v: 'รวม', s: 'b' }, null, null, null, null, { f: `SUM(G${R0}:G${last})`, v: p.total, s: 'bn' }, null, null, null,
    ...(three ? ['K', 'L', 'M'].map((c, k) => ({ f: `SUM(${c}${R0}:${c}${last})`, v: p.sum['ABC'[k]], s: 'bn' })) : [])]);
  rows.push([]);
  rows.push([null, { v: 'Demand factor (%)', s: 'b' }, null, null, null, null, p.df]);
  const D = T + 2;
  rows.push([null, { v: 'โหลดหลังคิด DF (kVA)', s: 'b' }, null, null, null, null, { f: `G${T}*G${D}/100/1000`, v: p.demand / 1000, s: 'bn' }]);
  rows.push([null, { v: three ? 'กระแสเฟสสูงสุด (A)' : 'กระแสโหลด (A)', s: 'b' }, null, null, null, null,
    { f: three ? `MAX(K${T}:M${T})*G${D}/100/230` : `G${T}*G${D}/100/230`, v: p.iMax, s: 'bn' }]);
  if (three) rows.push([null, { v: 'ความไม่สมดุลเฟส (%)', s: 'b' }, null, null, null, null, { f: `IF(AVERAGE(K${T}:M${T})=0,0,(MAX(K${T}:M${T})-AVERAGE(K${T}:M${T}))/AVERAGE(K${T}:M${T})*100)`, v: p.unbalance, s: 'bn' }]);
  rows.push([null, { v: 'เบรกเกอร์เมนตู้ (AT)', s: 'b' }, null, null, null, null, p.mainAt ?? '–']);
  rows.push([null, { v: 'สายป้อนตู้ (mm²)', s: 'b' }, null, null, null, null, p.feeder ?? '–']);
  rows.push([]);
  rows.push([null, 'หมายเหตุ: ขนาดสาย/สายดินคำนวณจากค่าตัวอย่าง ต้องตรวจกับ วสท. 022001-22 ตารางที่ 5-20 และ 4-2 ก่อนใช้งานจริง']);
  return { name: p.name, rows, cols: [7, 28, 8, 9, 7, 7, 13, 9, 13, 11, ...(three ? [12, 12, 12] : [])] };
}

function mainCable(at) {
  for (let n = 1; n <= 8; n++) {
    const c = cableFor(at / n, 'cv', 40, 1, 3);
    if (c.size) return { n, size: c.size };
  }
  return { n: null, size: null };
}

// panels: ผลจาก summarize() ของแต่ละตู้ย่อย
export function designMDB(panels, opt = {}) {
  const system = Number(opt.system) === 1 ? 1 : 3;
  const coin = (Number(opt.coin) || 100) / 100;
  const kva = panels.reduce((a, p) => a + p.demand, 0) / 1000 * coin;
  const I = system === 3 ? kva * 1000 / (SQ3 * 400) : kva * 1000 / 230;
  const at = breakerFor(I, true).at;
  const mc = at ? mainCable(at) : { n: null, size: null };
  const meter = METER.find(m => m[1] >= I);
  const useTx = opt.supply === 'tx' || !meter;
  const tx = TX_STD.find(x => x >= kva * 1.25) ?? null;
  const feeders = panels.map(p => {
    const If = p.system === 3 ? p.demand / (SQ3 * 400) : p.demand / 230;
    const fat = breakerFor(If, true).at;
    const c = cableFor(fat || 0, 'iec01', 40, 1, p.system);
    return { name: p.name, kva: p.demand / 1000, system: p.system, I: If, at: fat, cable: c.size, ground: groundFor(fat || 0) };
  });
  for (let i = 0; i < (Number(opt.spare) || 0); i++) feeders.push({ name: 'SPARE', spare: true, system: 3, at: Number(opt.spareAt) || 32 });
  return { system, kva, I, at, cable: mc, ground: groundFor(at || 0), meter: meter ? meter[0] : null, useTx, tx, feeders, coin: coin * 100 };
}

const cableText = (sys, size, g, n = 1) => size ? `${n > 1 ? n + '×' : ''}${sys === 3 ? '4×' : '2×'}${size}${g ? ' + G' + g : ''} mm²` : 'เกินตาราง';

export function mdbSvg(d, info = {}) {
  const n = Math.max(1, d.feeders.length);
  const W = Math.max(760, 80 + n * 150), cx = W / 2;
  const fx = i => 40 + (W - 80) * (i + 0.5) / n;
  const H = 700;
  const t = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 13}" font-weight="${o.w || 400}" text-anchor="${o.a || 'middle'}" fill="${o.c || '#111827'}">${xe(s)}</text>`;
  const cb = (x, y) => `<rect x="${x - 9}" y="${y}" width="18" height="30" rx="2" fill="#fff" stroke="#111827" stroke-width="2"/><path d="M${x - 9} ${y + 30} L${x + 9} ${y}" stroke="#111827" stroke-width="1.5"/>`;
  let g = `<rect width="${W}" height="${H}" fill="#fff"/>`;
  g += t(cx, 28, 'SINGLE LINE DIAGRAM · ตู้ MDB', { size: 18, w: 700 });
  // แหล่งจ่าย
  if (d.useTx) {
    g += `<circle cx="${cx}" cy="70" r="16" fill="none" stroke="#111827" stroke-width="2"/><circle cx="${cx}" cy="92" r="16" fill="none" stroke="#111827" stroke-width="2"/>`;
    g += t(cx + 30, 76, `หม้อแปลง ${d.tx ?? '–'} kVA`, { a: 'start', w: 600 }) + t(cx + 30, 94, '22 kV / 400-230 V', { a: 'start', size: 12, c: '#4B5563' });
    g += `<line x1="${cx}" y1="108" x2="${cx}" y2="140" stroke="#111827" stroke-width="2"/>`;
  } else {
    g += `<rect x="${cx - 26}" y="56" width="52" height="40" rx="4" fill="#fff" stroke="#111827" stroke-width="2"/>` + t(cx, 81, 'kWh', { w: 700 });
    g += t(cx + 36, 72, `มิเตอร์ ${d.meter}`, { a: 'start', w: 600 }) + t(cx + 36, 90, d.system === 3 ? '3 เฟส 4 สาย' : '1 เฟส 2 สาย', { a: 'start', size: 12, c: '#4B5563' });
    g += `<line x1="${cx}" y1="96" x2="${cx}" y2="140" stroke="#111827" stroke-width="2"/>`;
  }
  g += t(cx + 14, 128, `สายเมน CV ${cableText(d.system, d.cable.size, d.ground, d.cable.n || 1)}`, { a: 'start', size: 12 });
  g += cb(cx, 140) + `<line x1="${cx}" y1="170" x2="${cx}" y2="210" stroke="#111827" stroke-width="2"/>`;
  g += t(cx + 18, 160, `MAIN CB ${d.system === 3 ? '3P' : '2P'} ${d.at ?? '–'} AT`, { a: 'start', w: 700 });
  // บัสบาร์
  g += `<line x1="40" y1="212" x2="${W - 40}" y2="212" stroke="#9A3412" stroke-width="6"/>`;
  g += t(44, 202, `MDB · ${d.system === 3 ? '400/230 V 3φ 4W' : '230 V 1φ 2W'} · โหลดรวม ${r1(d.kva)} kVA · ${r1(d.I)} A`, { a: 'start', size: 12, w: 600, c: '#9A3412' });
  // ตู้ย่อย
  d.feeders.forEach((f, i) => {
    const x = fx(i), col = f.spare ? '#6B7280' : '#111827';
    g += `<line x1="${x}" y1="212" x2="${x}" y2="270" stroke="${col}" stroke-width="2"/>` + cb(x, 270) + `<line x1="${x}" y1="${f.spare ? 330 : 366}" x2="${x}" y2="470" stroke="${col}" stroke-width="2" ${f.spare ? 'stroke-dasharray="6 5"' : ''}/>`;
    g += t(x, 322, `${f.system === 3 ? '3P' : '1P'} ${f.at ?? '–'} AT`, { w: 700, size: 13, c: col });
    if (!f.spare) {
      g += t(x, 342, `IEC01 ${cableText(f.system, f.cable, f.ground)}`, { size: 11 });
      g += t(x, 358, `${r1(f.I)} A`, { size: 11, c: '#4B5563' });
    }
    g += `<rect x="${x - 60}" y="470" width="120" height="52" rx="8" fill="${f.spare ? '#F3F4F6' : '#FFEDD5'}" stroke="${f.spare ? '#9CA3AF' : '#9A3412'}" stroke-width="2"/>`;
    g += t(x, 493, f.name, { w: 700, size: 14, c: f.spare ? '#4B5563' : '#7C2D12' });
    g += t(x, 512, f.spare ? 'สำรอง' : `${r1(f.kva)} kVA · ${f.system === 3 ? '3φ' : '1φ'}`, { size: 11, c: '#4B5563' });
  });
  // ตารางชื่อแบบ
  g += `<rect x="20" y="${H - 120}" width="${W - 40}" height="100" fill="none" stroke="#111827" stroke-width="1.5"/>`;
  g += t(36, H - 92, `โปรเจค: ${info.project || '-'}`, { a: 'start', w: 600 });
  g += t(36, H - 70, `วันที่: ${info.date || ''} · Coincidence factor ${r1(d.coin)}%`, { a: 'start', size: 12 });
  g += t(36, H - 48, 'แบบร่างอัตโนมัติจาก MEP Calc วสท. — ขนาดสาย/CB จากค่าตัวอย่าง ต้องให้วิศวกรผู้มีใบอนุญาตตรวจและลงนาม', { a: 'start', size: 12, c: '#92400E' });
  g += t(36, H - 28, 'อ้างอิง: วสท. 022001-22 บทที่ 3 (สายป้อน/ตัวนำประธาน), ตาราง 5-20, 5-27, 4-2', { a: 'start', size: 11, c: '#4B5563' });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Anuphan, Tahoma, sans-serif">${g}</svg>`;
}

export function mdbSheet(d, project, dateStr) {
  const rows = [
    [{ v: 'ตาราง MDB (Feeder schedule)', s: 't' }], [{ v: 'โปรเจค', s: 'b' }, project], [{ v: 'วันที่', s: 'b' }, dateStr], [],
    [{ v: 'แหล่งจ่าย', s: 'b' }, d.useTx ? `หม้อแปลง ${d.tx ?? '–'} kVA` : `มิเตอร์ ${d.meter}`],
    [{ v: 'โหลดรวม (kVA)', s: 'b' }, Math.round(d.kva * 100) / 100], [{ v: 'กระแส (A)', s: 'b' }, Math.round(d.I * 10) / 10],
    [{ v: 'Main CB (AT)', s: 'b' }, d.at ?? '–'], [{ v: 'สายเมน CV (mm²)', s: 'b' }, cableText(d.system, d.cable.size, d.ground, d.cable.n || 1)], [],
    ['ลำดับ', 'ตู้ย่อย', 'ระบบ', 'โหลด (kVA)', 'กระแส (A)', 'CB (AT)', 'สายป้อน IEC01', 'สายดิน (mm²)'].map(v => ({ v, s: 'h' })),
    ...d.feeders.map((f, i) => [i + 1, f.name, f.system === 3 ? '3φ' : '1φ', f.spare ? '' : Math.round(f.kva * 100) / 100, f.spare ? '' : Math.round(f.I * 10) / 10, f.at ?? '–', f.spare ? '' : cableText(f.system, f.cable, null), f.spare ? '' : (f.ground ?? '–')]),
    [], [null, 'หมายเหตุ: แบบร่างอัตโนมัติ ขนาดสาย/CB จากค่าตัวอย่าง ต้องให้วิศวกรตรวจก่อนใช้งานจริง'],
  ];
  return { name: 'MDB', rows, cols: [8, 22, 8, 12, 12, 10, 22, 12] };
}
