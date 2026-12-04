// ตู้ย่อยที่บันทึกต่อโปรเจค + หน้าไดอะแกรม MDB + หน้าพิมพ์ PDF + ส่งออก Excel
import { store, esc, fmt, ICON } from './ui.js';
import { summarize, loadSheet, designMDB, mdbSvg, mdbSheet } from './sld.js';
import { makeXlsx, download } from './xlsx.js';

const project = () => store.get('mep.project', 'โปรเจคทั่วไป');
const today = () => new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
const safe = s => String(s).replace(/[^\p{L}\p{M}\p{N} ._-]+/gu, ' ').trim().replace(/\s+/g, ' ') || 'file';
const loadState = () => store.get('mep.tool.load', null);

export function allPanels() { return store.get('mep.panels', {}); }
export function panelsOf(p = project()) { return Object.values(allPanels()[p] || {}); }
export function savePanel(s) {
  const all = allPanels(), p = project();
  (all[p] ||= {})[s.panel || 'LP'] = { at: Date.now(), state: JSON.parse(JSON.stringify(s)) };
  store.set('mep.panels', all);
}
export function deletePanel(name) { const all = allPanels(), p = project(); if (all[p]) { delete all[p][name]; store.set('mep.panels', all); } }

export function exportLoadXlsx(s) {
  const p = summarize(s);
  download(makeXlsx([loadSheet(p, project(), today())]), `ตารางโหลด ${safe(p.name)}.xlsx`);
}
function exportAllXlsx(d, sums) {
  download(makeXlsx([mdbSheet(d, project(), today()), ...sums.map(p => loadSheet(p, project(), today()))]), `MDB ${safe(project())}.xlsx`);
}

const PRINT_CSS = `<style>@page{size:A4 landscape;margin:12mm}@media print{.noprint{display:none!important}.app{padding:0!important;max-width:none!important}}
.sheetp{background:#fff;border-radius:12px;padding:16px;overflow-x:auto}.sheetp table{border-collapse:collapse;width:100%;font-size:12.5px}
.sheetp th,.sheetp td{border:1px solid #9CA3AF;padding:5px 6px;text-align:left}.sheetp th{background:#FFEDD5}.sheetp td.n{text-align:right}</style>`;

export function printLoad(app) {
  const s = loadState();
  app.className = 'app sys-e';
  if (!s) { app.innerHTML = '<div class="wrap"><div class="card">ยังไม่มีตารางโหลด — เปิดเครื่องมือตารางโหลดก่อน</div></div>'; return; }
  const p = summarize(s), three = p.system === 3;
  app.innerHTML = `${PRINT_CSS}<div class="top noprint"><a class="iconbtn" href="#/t/load" aria-label="ย้อนกลับ">${ICON.back}</a><h1 style="flex:1">ตัวอย่างก่อนพิมพ์</h1>
    <button class="btn solid" type="button" onclick="window.print()">พิมพ์ / บันทึก PDF</button></div>
  <div class="wrap"><div class="sheetp">
    <h2 style="margin:0 0 4px">ตารางโหลด (Load Schedule) · ${esc(p.name)}</h2>
    <div style="font-size:13px;margin-bottom:10px">โปรเจค: ${esc(project())} · ระบบ: ${three ? '3 เฟส 4 สาย 400/230 V' : '1 เฟส 2 สาย 230 V'} · วันที่: ${today()}</div>
    <table><tr><th>ลำดับ</th><th>รายละเอียดวงจร</th><th>จำนวน</th><th>VA/จุด</th><th>เฟส</th><th>ขั้ว</th><th>VA รวม</th><th>CB (AT)</th><th>สาย (mm²)</th><th>สายดิน</th>${three ? '<th>A</th><th>B</th><th>C</th>' : ''}</tr>
    ${p.rows.map(x => `<tr><td>${x.no}</td><td>${esc(x.name)}</td><td class="n">${fmt(x.qty, 0)}</td><td class="n">${fmt(x.unit, 0)}</td><td>${x.ph}</td><td>${x.poles}</td><td class="n">${fmt(x.va, 0)}</td><td class="n">${x.cb}</td><td class="n">${x.cable ?? '–'}</td><td class="n">${x.ground ?? '–'}</td>
      ${three ? ['A', 'B', 'C'].map(ph => `<td class="n">${fmt(x.ph === ph ? x.va : x.ph === 'ABC' ? x.va / 3 : 0, 0)}</td>`).join('') : ''}</tr>`).join('')}
    <tr><td></td><td><b>รวม</b></td><td></td><td></td><td></td><td></td><td class="n"><b>${fmt(p.total, 0)}</b></td><td></td><td></td><td></td>${three ? ['A', 'B', 'C'].map(ph => `<td class="n"><b>${fmt(p.sum[ph], 0)}</b></td>`).join('') : ''}</tr></table>
    <table style="margin-top:10px;width:auto"><tr><td>Demand factor</td><td class="n">${fmt(p.df, 0)} %</td></tr><tr><td>โหลดหลังคิด DF</td><td class="n">${fmt(p.demand / 1000, 2)} kVA</td></tr>
    <tr><td>${three ? 'กระแสเฟสสูงสุด' : 'กระแสโหลด'}</td><td class="n">${fmt(p.iMax, 1)} A</td></tr>${three ? `<tr><td>ความไม่สมดุลเฟส</td><td class="n">${fmt(p.unbalance, 0)} %</td></tr>` : ''}
    <tr><td>CB เมนตู้</td><td class="n">${p.mainAt ?? '–'} AT</td></tr><tr><td>สายป้อน</td><td class="n">${p.feeder ?? '–'} mm²</td></tr></table>
    <p style="font-size:11.5px;color:#92400E">หมายเหตุ: ขนาดสาย/สายดินคำนวณจากค่าตัวอย่าง ต้องตรวจกับ วสท. 022001-22 ตารางที่ 5-20 และ 4-2 ก่อนใช้งานจริง</p>
    <div style="display:flex;gap:40px;margin-top:24px;font-size:13px"><div>ผู้ออกแบบ ................................</div><div>ผู้ตรวจ ................................</div></div>
  </div></div>`;
  setTimeout(() => { try { window.print(); } catch { /* ignore */ } }, 400);
}

export function mdbView(app, printMode = false) {
  app.className = 'app sys-s';
  const opt = store.get('mep.mdb.opt', { system: 3, coin: 100, spare: 2, spareAt: 32, supply: 'meter' });
  const saved = panelsOf();
  const sums = saved.map(x => summarize(x.state));
  if (!sums.length) {
    app.innerHTML = `<div class="top"><a class="iconbtn" href="#/tools/s" aria-label="ย้อนกลับ">${ICON.back}</a><div><div class="kicker">หน้างาน / ตรวจรับ</div><h1>ไดอะแกรมตู้ MDB</h1></div></div>
    <div class="wrap"><div class="card">ยังไม่มีตู้ย่อยในโปรเจค “${esc(project())}”<br><br>เปิด <b>ตารางโหลด</b> กรอกวงจร แล้วกด <b>บันทึก</b> ทีละตู้ (LP-1, LP-2, …) ระบบจะนำมาออกแบบตู้ MDB ให้อัตโนมัติ</div>
    <a class="btn solid" href="#/t/load" style="justify-content:center">ไปที่ตารางโหลด</a></div>`;
    return;
  }
  const d = designMDB(sums, opt);
  const svg = mdbSvg(d, { project: project(), date: today() });
  if (printMode) {
    app.innerHTML = `${PRINT_CSS}<div class="top noprint"><a class="iconbtn" href="#/mdb" aria-label="ย้อนกลับ">${ICON.back}</a><h1 style="flex:1">ตัวอย่างก่อนพิมพ์</h1><button class="btn solid" type="button" onclick="window.print()">พิมพ์ / บันทึก PDF</button></div>
      <div class="wrap"><div class="sheetp">${svg.replace(/width="\d+" height="\d+"/, 'width="100%"')}</div></div>`;
    setTimeout(() => { try { window.print(); } catch { /* ignore */ } }, 500);
    return;
  }
  const seg = (k, list) => `<div class="seg" role="group" style="grid-template-columns:repeat(${list.length},minmax(0,1fr))">${list.map(([v, l]) => `<button type="button" aria-pressed="${String(opt[k]) === String(v)}" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  app.innerHTML = `<div class="top"><a class="iconbtn" href="#/tools/s" aria-label="ย้อนกลับ">${ICON.back}</a><div style="flex:1"><div class="kicker">หน้างาน / ตรวจรับ · ${esc(project())}</div><h1>ไดอะแกรมตู้ MDB (อัตโนมัติ)</h1></div></div>
  <div class="wrap">
    <div class="card" style="display:flex;flex-direction:column;gap:8px">
      <div class="stack">ระบบไฟตู้ MDB</div>${seg('system', [[1, '1 เฟส 230 V'], [3, '3 เฟส 400/230 V']])}
      <div class="stack">แหล่งจ่าย</div>${seg('supply', [['meter', 'มิเตอร์การไฟฟ้า'], ['tx', 'หม้อแปลง']])}
      <label class="field"><span class="lab">Coincidence factor ระหว่างตู้ (%)</span><input type="number" inputmode="decimal" data-n="coin" value="${opt.coin}"></label>
      <label class="field"><span class="lab">จำนวนช่องสำรอง (SPARE)</span><input type="number" inputmode="numeric" data-n="spare" value="${opt.spare}"></label>
      <label class="field"><span class="lab">ขนาด CB ช่องสำรอง (AT)</span><input type="number" inputmode="numeric" data-n="spareAt" value="${opt.spareAt}"></label>
    </div>
    <div class="card" style="overflow-x:auto;padding:8px">${svg.replace(/width="\d+" height="\d+"/, 'width="100%" style="height:auto;display:block"')}<div class="note" style="padding:6px 4px 0">ใช้สองนิ้วซูมดูรายละเอียด · ดาวน์โหลด SVG/PDF เพื่อดูเต็มขนาด</div></div>
    <div class="card"><h2>ตู้ย่อยในโปรเจค (${sums.length})</h2>${sums.map(p => `<div class="field"><span class="lab"><a href="#/t/load" data-edit="${esc(p.name)}" style="font-weight:600;color:var(--ink-c)">${esc(p.name)} ✎</a><span class="help">${p.system === 3 ? '3φ' : '1φ'} · ${fmt(p.demand / 1000, 2)} kVA · CB ${p.mainAt ?? '–'} AT</span></span><button class="del" type="button" aria-label="ลบตู้ ${esc(p.name)}" data-del="${esc(p.name)}">${ICON.x}</button></div>`).join('')}
      <a class="add" href="#/t/load" style="display:flex;align-items:center;justify-content:center;margin-top:8px">+ เพิ่ม/แก้ตู้ที่หน้าตารางโหลด</a></div>
    <div class="warnbox">แบบร่างอัตโนมัติ ขนาดสาย/CB มาจากค่าตัวอย่าง ต้องให้วิศวกรผู้มีใบอนุญาตตรวจและลงนามก่อนใช้งาน</div>
  </div>
  <div class="result"><div class="lab">ตู้ MDB · โหลดรวม</div><div class="big">${fmt(d.kva, 1)} <small>kVA</small></div>
    <div class="rows"><div>Main CB <b>${d.at ?? '–'} AT</b></div><div>กระแส <b>${fmt(d.I, 0)} A</b></div><div>สายเมน <b>${d.cable.size ? (d.cable.n > 1 ? d.cable.n + '×' : '') + d.cable.size + ' mm²' : '–'}</b></div><div>${d.useTx ? 'หม้อแปลง' : 'มิเตอร์'} <b>${d.useTx ? (d.tx ?? '–') + ' kVA' : d.meter}</b></div></div>
    <div class="acts"><a class="btn solid" href="#/print/mdb">PDF</a><button class="btn" type="button" data-x="xlsx">Excel</button><button class="btn" type="button" data-x="svg">SVG</button></div></div>`;
  const save = () => { store.set('mep.mdb.opt', opt); mdbView(app); };
  app.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { opt[b.dataset.k] = isNaN(b.dataset.v) ? b.dataset.v : Number(b.dataset.v); save(); }));
  app.querySelectorAll('input[data-n]').forEach(i => i.addEventListener('change', () => { opt[i.dataset.n] = Math.max(0, parseFloat(i.value) || 0); save(); }));
  app.querySelectorAll('[data-edit]').forEach(a => a.addEventListener('click', () => { const c = store.get('mep.loadcur', {}); c[project()] = a.dataset.edit; store.set('mep.loadcur', c); }));
  app.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { if (confirm('ลบตู้ ' + b.dataset.del + ' ออกจากโปรเจค?')) { deletePanel(b.dataset.del); mdbView(app); } }));
  app.querySelector('[data-x="xlsx"]').addEventListener('click', () => exportAllXlsx(d, sums));
  app.querySelector('[data-x="svg"]').addEventListener('click', () => download(new TextEncoder().encode(svg), `MDB ${safe(project())}.svg`, 'image/svg+xml'));
}
