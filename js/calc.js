// ฟังก์ชันคำนวณล้วน (ไม่มี DOM) — ทดสอบด้วย tests/calc.test.mjs
import { CB_STD, WIRE_SIZES, AMPACITY, GROUP_F, GROUND, R20, HUNTER, DRAIN, RAIN_LEADER } from './data.js';

export const ceilPick = (list, x) => list.find(v => v >= x);
export const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

export function current(kw, pf, phase, v) {
  if (!(pf > 0) || !(v > 0)) return 0;
  return phase === 3 ? kw * 1000 / (Math.sqrt(3) * v * pf) : kw * 1000 / (v * pf);
}
export function breakerFor(i, continuous = true) {
  const d = i * (continuous ? 1.25 : 1);
  return { design: d, at: ceilPick(CB_STD, d) ?? null };
}
export function tempFactor(t, base = 40, rated = 70) {
  if (t >= rated) return 0;
  return Math.sqrt((rated - t) / (rated - base));
}
export function groupFactor(n) { return GROUP_F[Math.min(Math.max(n, 1), 9)]; }
export function cableFor(at, type = 'iec01', t = 40, circuits = 1, phase = 1) {
  const tbl = AMPACITY[type];
  const f = tempFactor(t, 40, tbl.rated) * groupFactor(circuits);
  const need = f > 0 ? at / f : Infinity;
  const vals = phase === 3 ? tbl.v3 : tbl.v2;
  const i = vals.findIndex(a => a >= need);
  return { factor: f, need, size: i >= 0 ? WIRE_SIZES[i] : null, amp: i >= 0 ? vals[i] : null, derated: i >= 0 ? vals[i] * f : null };
}
export function groundFor(at) {
  const row = GROUND.rows.find(r => r[0] >= at);
  return row ? row[1] : null;
}
export function fill(areaInner, wireODs) {
  const wires = wireODs.reduce((s, d) => s + Math.PI * d * d / 4, 0);
  const n = wireODs.length;
  return { wires, n, pct: areaInner > 0 ? wires / areaInner * 100 : 0, limit: n > 2 ? 40 : n === 2 ? 31 : 53 };
}
export function voltageDrop({ size, lenM, amps, phase, v, pf, x = 0.09 }) {
  const idx = WIRE_SIZES.indexOf(size);
  if (idx < 0) return null;
  const r = R20[idx] * 1.2 / 1000; // Ω/m ที่ ~70°C
  const xm = x / 1000;
  const sin = Math.sqrt(Math.max(0, 1 - pf * pf));
  const k = phase === 3 ? Math.sqrt(3) : 2;
  const vd = k * lenM * amps * (r * pf + xm * sin);
  return { vd, pct: vd / v * 100 };
}
export function lumens({ e, area, flux, cu, mf }) {
  const den = flux * cu * mf;
  const n = den > 0 ? Math.ceil(e * area / den) : 0;
  return { n, lux: area > 0 ? n * den / area : 0 };
}
export function hunterGpm(fu) {
  if (fu <= 0) return 0;
  const t = HUNTER;
  if (fu <= t[0][0]) return t[0][1] * fu / t[0][0];
  for (let i = 1; i < t.length; i++) {
    if (fu <= t[i][0]) {
      const [x0, y0] = t[i - 1], [x1, y1] = t[i];
      return y0 + (y1 - y0) * (fu - x0) / (x1 - x0);
    }
  }
  return t[t.length - 1][1];
}
export const gpmToLs = g => g * 0.0630902;
export function pipeFor(qLs, vmax, sizes) {
  const q = qLs / 1000;
  const dreq = vmax > 0 ? Math.sqrt(4 * q / (Math.PI * vmax)) * 1000 : 0;
  const pick = sizes.find(s => s[1] >= dreq);
  const v = pick ? q / (Math.PI * (pick[1] / 1000) ** 2 / 4) : 0;
  return { dreq, pick, v };
}
export function hazen({ qLs, dMm, lenM, c }) {
  const q = qLs / 1000, d = dMm / 1000;
  if (!(q > 0) || !(d > 0)) return 0;
  return 10.67 * lenM * q ** 1.852 / (c ** 1.852 * d ** 4.87);
}
export function pumpPower({ qLs, headM, eff }) {
  return eff > 0 ? 9.81 * (qLs / 1000) * headM / (eff / 100) : 0; // kW (น้ำ ρ=1000)
}
export function drainFor(role, dfu, slopeIdx = 1) {
  const sf = role === 'h' ? [1.2, 1, 0.85][slopeIdx] : 1;
  const row = DRAIN[role].find(x => x[1] * sf >= dfu);
  return row ? { size: row[0], cap: Math.round(row[1] * sf) } : null;
}
export function rainLeader(areaM2, mmPerHr) {
  const ft2 = areaM2 * 10.7639, inHr = mmPerHr / 25.4;
  const row = RAIN_LEADER.find(r => r[1] / inHr >= ft2);
  return { ls: areaM2 * mmPerHr / 3600, size: row ? row[0] : null };
}
export function pressureTank({ qLs, cyclesPerHr, pStartBar, pStopBar }) {
  const runMin = 60 / cyclesPerHr / 2;            // ใช้รอบละครึ่งของคาบ
  const drawdown = qLs * 60 * runMin / 4;          // ลิตร (เกณฑ์ประมาณ)
  const af = (pStopBar - pStartBar) / (pStopBar + 1.013);
  return { drawdown, af, volume: af > 0 ? drawdown / af : 0 };
}
export function capacitorKvar(kw, pf1, pf2) {
  if (!(pf1 > 0 && pf1 <= 1 && pf2 > 0 && pf2 <= 1)) return 0;
  return kw * (Math.tan(Math.acos(pf1)) - Math.tan(Math.acos(pf2)));
}
export function pullBox(sizesMm, straight) {
  const max = Math.max(...sizesMm, 0);
  if (straight) return 8 * max;
  const others = sizesMm.reduce((s, x) => s + x, 0) - max;
  return 6 * max + others;
}
