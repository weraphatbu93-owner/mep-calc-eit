// หน้าตารางโหลดแบบใช้งานง่าย: หลายตู้ในแท็บ, เพิ่มวงจรด่วน, CB อัตโนมัติ, จัดเฟสอัตโนมัติ, บันทึกเอง → ไดอะแกรม MDB
import { store, esc, fmt, ICON, openSheet, refsHtml } from './ui.js';
import { summarize, balancePhases, lightestPhase } from './sld.js';
import { exportLoadXlsx } from './panels.js';
import { CB_STD } from './data.js';

const project = () => store.get('mep.project', 'โปรเจคทั่วไป');
// [ชื่อ, จำนวนจุด, VA ต่อจุด, เฟส]
const QUICK = [['แสงสว่าง', 10, 40], ['เต้ารับ', 8, 180], ['แอร์ 12,000 BTU', 1, 1500], ['แอร์ 18,000 BTU', 1, 2100], ['แอร์ 24,000 BTU', 1, 2800],
  ['เครื่องทำน้ำอุ่น', 1, 3500], ['ปั๊มน้ำ', 1, 1100], ['มอเตอร์ 3 เฟส', 1, 5500, 'ABC'], ['อื่นๆ', 1, 1000]];
const blank = name => ({ panel: name, system: 3, df: 100, rows: [] });

function loadAll() {
  const all = store.get('mep.panels', {}), p = project();
  if (!all[p] || !Object.keys(all[p]).length) {
    const old = store.get('mep.tool.load', null);
    const st = old ? { ...old, rows: old.rows.map(r => ({ ...r })) } : { panel: 'LP-1', system: 3, df: 100,
      rows: [{ name: 'แสงสว่าง', qty: 12, va: 40, cb: 'auto', ph: 'A' }, { name: 'เต้ารับ', qty: 8, va: 180, cb: 'auto', ph: 'B' }, { name: 'แอร์ 18,000 BTU', qty: 1, va: 2100, cb: 'auto', ph: 'C' }] };
    all[p] = { [st.panel || 'LP-1']: { at: Date.now(), state: st } };
    store.set('mep.panels', all);
  }
  return all;
}

export function loadView(app, defRefs = []) {
  const all = loadAll(), P = project();
  const names = () => Object.keys(all[P]);
  let cur = store.get('mep.loadcur', {})[P];
  if (!all[P][cur]) cur = names()[0];
  const st = () => all[P][cur].state;
  const persist = () => {
    all[P][cur].at = Date.now(); store.set('mep.panels', all);
    const c = store.get('mep.loadcur', {}); c[P] = cur; store.set('mep.loadcur', c);
    store.set('mep.tool.load', st());
  };
  app.className = 'app sys-e';
  { const rc = store.get('mep.recent', []).filter(x => x !== 'load'); rc.unshift('load'); store.set('mep.recent', rc.slice(0, 8)); }

  const summaryHtml = () => {
    const p = summarize(st()), three = p.system === 3, mx = Math.max(p.sum.A, p.sum.B, p.sum.C, 1);
    const bars = three ? `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${['A', 'B', 'C'].map(ph => `<div style="font-size:11.5px;color:var(--muted)">${ph} · ${fmt(p.sum[ph] / 230, 1)} A
      <div style="height:6px;border-radius:9px;background:#F1F5F9;overflow:hidden;margin-top:2px"><div style="height:100%;width:${p.sum[ph] / mx * 100}%;background:var(--ink-c)"></div></div></div>`).join('')}</div>` : '';
    const st2 = three && p.unbalance > 20 ? `<span class="status warn">ไม่สมดุล ${fmt(p.unbalance, 0)}%</span>` : `<span class="status ok">${three ? 'สมดุลดี' : '1 เฟส'}</span>`;
    return `<div class="result"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <div><div class="lab">ตู้ ${esc(p.name)} · ${three ? '3φ 400/230 V' : '1φ 230 V'} · ${p.rows.length} วงจร</div>
      <div class="big">${fmt(p.demand / 1000, 2)} <small>kVA</small></div></div>${st2}</div>
      <div class="rows"><div>${three ? 'กระแสสูงสุด' : 'กระแส'} <b>${fmt(p.iMax, 1)} A</b></div><div>CB เมน <b>${p.mainAt ?? '–'} AT</b></div><div>สายป้อน <b>${p.feeder ?? '–'} mm²</b></div><div>สายดิน <b>${p.ground ?? '–'} mm²</b></div></div>${bars}</div>`;
  };
  const metaHtml = (r, i) => {
    const x = summarize({ ...st(), rows: [r] }).rows[0];
    return `<span>CB <select data-cb="${i}" aria-label="CB วงจร ${i + 1}"><option value="auto" ${r.cb === 'auto' ? 'selected' : ''}>อัตโนมัติ (${x.cb} A)</option>${CB_STD.slice(1, 12).map(v => `<option value="${v}" ${String(r.cb) === String(v) ? 'selected' : ''}>${v} A</option>`).join('')}</select></span>
      <span>รวม <b style="color:var(--ink)">${fmt(x.va, 0)} VA</b></span><span>สาย <b style="color:var(--ink)">${x.cable ?? '–'}</b></span><span>${fmt(x.va / (x.ph === 'ABC' ? Math.sqrt(3) * 400 : 230), 1)} A</span>`;
  };
  const rowsHtml = () => {
    const s = st(), three = Number(s.system) === 3;
    if (!s.rows.length) return '<div class="note" style="padding:10px 0">ยังไม่มีวงจร — กดปุ่มด้านบนเพื่อเพิ่ม</div>';
    return `<div class="circ" style="padding:0 0 4px;border:0;font-size:11.5px;color:var(--muted)"><span>ชื่อวงจร</span><span style="text-align:center">จำนวน</span><span style="text-align:right">VA/จุด</span><span style="text-align:center">เฟส</span><span></span></div>` +
      s.rows.map((r, i) => `<div class="circ">
        <input type="text" value="${esc(r.name)}" data-name="${i}" aria-label="ชื่อวงจร ${i + 1}">
        <input class="va" type="number" inputmode="numeric" value="${esc(r.qty ?? 1)}" data-qty="${i}" aria-label="จำนวนจุด วงจร ${i + 1}" style="text-align:center">
        <input class="va" type="number" inputmode="decimal" value="${esc(r.va)}" data-va="${i}" aria-label="VA ต่อจุด วงจร ${i + 1}">
        <button class="ph" type="button" data-ph="${i}" aria-label="เปลี่ยนเฟส วงจร ${i + 1}" ${three ? '' : 'disabled style="opacity:.6"'}>${three ? (r.ph === 'ABC' ? '3φ' : r.ph === 'L' ? 'A' : r.ph) : 'L'}</button>
        <button class="x" type="button" data-delrow="${i}" aria-label="ลบวงจร ${i + 1}">✕</button>
        <div class="meta" id="meta${i}">${metaHtml(r, i)}</div></div>`).join('');
  };

  const render = () => {
    const s = st(), three = Number(s.system) === 3, n = names().length;
    app.innerHTML = `<div class="top"><a class="iconbtn" href="#/" aria-label="ย้อนกลับ">${ICON.back}</a>
      <div style="flex:1;min-width:0"><div class="kicker">${esc(P)}</div><h1>ตารางโหลด</h1></div>
      <button class="iconbtn ref-btn" type="button" data-refs>${ICON.book}อ้างอิง</button></div>
    <div class="ptabs" role="tablist" aria-label="ตู้ในโปรเจค">${names().map(k => `<button type="button" role="tab" aria-pressed="${k === cur}" data-tab="${esc(k)}">${esc(k)}</button>`).join('')}<button type="button" class="new" data-newpanel>+ ตู้ใหม่</button></div>
    <div id="sum">${summaryHtml()}</div>
    <div class="wrap">
      <div class="card" style="display:flex;flex-direction:column;gap:6px">
        <div class="seg" role="group" style="grid-template-columns:1fr 1fr"><button type="button" aria-pressed="${!three}" data-sys="1">1 เฟส 230 V</button><button type="button" aria-pressed="${three}" data-sys="3">3 เฟส 400/230 V</button></div>
        <details><summary style="min-height:40px;display:flex;align-items:center;font-size:13.5px;font-weight:600;color:var(--ink-c);cursor:pointer">ตั้งค่าตู้ (ชื่อตู้, Demand factor) ▾</summary>
          <label class="field"><span class="lab">ชื่อตู้</span><input type="text" value="${esc(cur)}" data-pname></label>
          <label class="field"><span class="lab">Demand factor รวม (%)<span class="help">ตาม ตาราง 3-1 ถึง 3-3</span></span><input type="number" inputmode="decimal" value="${esc(s.df)}" data-df></label>
          <div style="display:flex;gap:8px;padding:8px 0"><button class="btn" type="button" data-dup>ทำสำเนาตู้</button>${n > 1 ? '<button class="btn" type="button" data-delpanel style="border-color:var(--bad);color:var(--bad)">ลบตู้นี้</button>' : ''}</div>
        </details>
      </div>
      <div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><h2 style="margin:0">แตะเพื่อเพิ่มวงจร</h2>
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted)">ครั้งละ<input type="number" inputmode="numeric" min="1" max="50" value="${addN}" data-addn style="width:56px;height:40px;border:1px solid #D1D5DB;border-radius:10px;text-align:center;font-size:16px;font-weight:600">วงจร</label></div>
        <div class="quick">${QUICK.map(([l], i) => `<button type="button" data-quick="${i}">+ ${esc(l)}</button>`).join('')}</div></div>
      <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">วงจร (${s.rows.length})</h2>
        ${three && s.rows.length > 1 ? '<button class="btn" type="button" data-balance style="min-height:36px;font-size:13px">จัดเฟสอัตโนมัติ</button>' : ''}</div>
        <div id="rows">${rowsHtml()}</div></div>
      <div class="note">ระบบบันทึกให้อัตโนมัติทุกครั้งที่แก้ · CB อัตโนมัติ = กระแสวงจร × 1.25 (ขั้นต่ำ 16 A) · ขนาดสายจากค่าตัวอย่าง</div>
    </div>
    <div class="bottombar"><button class="btn" type="button" data-xlsx>Excel</button><a class="btn" href="#/print/load">PDF</a><a class="btn solid" href="#/mdb">ไดอะแกรม MDB →</a></div>`;
  };
  const refreshSummary = () => { app.querySelector('#sum').innerHTML = summaryHtml(); };
  let addN = 1;
  const addRow = (name, qty, va, ph) => {
    const s = st(), three = Number(s.system) === 3;
    const same = s.rows.filter(r => String(r.name).startsWith(name)).length;
    s.rows.push({ name: same ? `${name} ${same + 1}` : name, qty, va, cb: 'auto', ph: three ? (ph || lightestPhase(s.rows)) : 'L' });
  };

  app.oninput = e => {
    const t = e.target, s = st();
    if (t.dataset.name !== undefined) { s.rows[t.dataset.name].name = t.value; persist(); return; }
    if (t.dataset.va !== undefined || t.dataset.qty !== undefined) {
      const i = t.dataset.va ?? t.dataset.qty, k = t.dataset.va !== undefined ? 'va' : 'qty';
      s.rows[i][k] = t.value === '' ? '' : parseFloat(t.value); persist(); refreshSummary(); app.querySelector('#meta' + i).innerHTML = metaHtml(s.rows[i], i); return;
    }
    if (t.dataset.addn !== undefined) { addN = Math.max(1, Math.min(50, parseInt(t.value, 10) || 1)); return; }
    if (t.dataset.df !== undefined) { s.df = parseFloat(t.value) || 100; persist(); refreshSummary(); }
  };
  app.onchange = e => {
    const t = e.target, s = st();
    if (t.dataset.cb !== undefined) { s.rows[t.dataset.cb].cb = t.value === 'auto' ? 'auto' : Number(t.value); persist(); render(); }
    if (t.dataset.pname !== undefined) {
      const nn = t.value.trim();
      if (!nn || nn === cur) return;
      if (all[P][nn]) { alert('มีตู้ชื่อ ' + nn + ' แล้ว'); t.value = cur; return; }
      const entry = all[P][cur]; delete all[P][cur]; entry.state.panel = nn; all[P][nn] = entry; cur = nn; persist(); render();
    }
  };
  app.onfocusin = e => { if (e.target.type === 'number') setTimeout(() => e.target.select?.(), 0); };
  app.onclick = e => {
    const b = e.target.closest('button,a'); if (!b) return;
    const s = st(), d = b.dataset;
    if (d.tab !== undefined) { cur = d.tab; persist(); render(); }
    else if (d.newpanel !== undefined) {
      let k = names().length + 1; while (all[P]['LP-' + k]) k++;
      cur = 'LP-' + k; all[P][cur] = { at: Date.now(), state: blank(cur) }; persist(); render();
    } else if (d.dup !== undefined) {
      let nn = cur + ' (สำเนา)'; while (all[P][nn]) nn += '+';
      all[P][nn] = { at: Date.now(), state: { ...JSON.parse(JSON.stringify(s)), panel: nn } }; cur = nn; persist(); render();
    } else if (d.delpanel !== undefined) {
      if (confirm('ลบตู้ ' + cur + '?')) { delete all[P][cur]; cur = names()[0]; persist(); render(); }
    } else if (d.sys !== undefined) {
      s.system = Number(d.sys);
      if (s.system === 3) s.rows = balancePhases(s.rows.map(r => ({ ...r, ph: r.ph === 'L' ? 'A' : r.ph })));
      persist(); render();
    } else if (d.quick !== undefined) {
      const [l, q, va, ph] = QUICK[d.quick]; for (let k = 0; k < addN; k++) addRow(l, q, va, ph); persist(); render();
      const last = app.querySelector('#rows .circ:last-child input[type=text]'); last?.scrollIntoView({ block: 'center' });
    } else if (d.ph !== undefined) {
      const order = ['A', 'B', 'C', 'ABC'], r = s.rows[d.ph];
      r.ph = order[(order.indexOf(r.ph === 'L' ? 'A' : r.ph) + 1) % 4]; persist(); render();
    } else if (d.delrow !== undefined) { s.rows.splice(Number(d.delrow), 1); persist(); render(); }
    else if (d.balance !== undefined) { s.rows = balancePhases(s.rows); persist(); render(); }
    else if (d.xlsx !== undefined) exportLoadXlsx(s);
    else if (d.refs !== undefined) openSheet('ข้อมูลอ้างอิง', 'เลขตาราง/หน้าตามสารบัญ วสท. ฉบับที่ระบุ', refsHtml(defRefs));
  };
  persist();
  render();
}
