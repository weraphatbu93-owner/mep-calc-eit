// เอนจินฟอร์มกลาง: สร้างหน้าจอเครื่องมือจากคำนิยาม (def) ของแต่ละเครื่องมือ
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (x, d = 2) => (typeof x === 'number' && isFinite(x)) ? x.toLocaleString('th-TH', { maximumFractionDigits: d }) : (x ?? '–');
const ICON = {
  back: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  book: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true" style="color:currentColor"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M8 7h7"/></svg>',
  x: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
export { ICON };

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};
export { store };

function defaults(def) {
  const s = {};
  for (const f of def.inputs) {
    if (!f.id) continue;
    s[f.id] = typeof f.default === 'object' && f.default !== null ? JSON.parse(JSON.stringify(f.default)) : f.default;
  }
  return s;
}
const opts = (f, s) => (typeof f.options === 'function' ? f.options(s) : f.options);

export function openSheet(title, sub, bodyHtml) {
  const back = document.createElement('div');
  back.className = 'sheet-back';
  back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <div><div style="font-size:18px;font-weight:700">${esc(title)}</div><div style="font-size:12.5px;color:var(--muted)">${esc(sub)}</div></div>
      <button class="iconbtn" style="background:#F2F4F7" aria-label="ปิด" data-close>${ICON.x}</button>
    </div><div class="scroll">${bodyHtml}</div></div>`;
  const close = () => back.remove();
  back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(back);
  back.querySelector('[data-close]').focus();
  return back;
}

export function refsHtml(refs) {
  return refs.map(r => `<div class="ref">
    <div class="t">${esc(r.t)}</div><div class="s">${esc(r.s)}</div>
    <div class="pl"><span>${esc(r.l)}</span>${r.p ? `<span>${esc(r.p)}</span>` : ''}</div>
    ${r.n ? `<div class="n">${esc(r.n)}</div>` : ''}
    <div style="font-size:12px;font-weight:600;color:${r.ok ? 'var(--ok)' : 'var(--warn)'}">${r.ok ? 'ยืนยันจากสารบัญ วสท. · ตรวจกับเล่มจริงอีกครั้ง' : 'ยังไม่ยืนยัน — ใช้ตรวจเบื้องต้นเท่านั้น'}</div>
  </div>`).join('');
}

function fieldHtml(f, s, i) {
  const v = s[f.id];
  const help = f.help ? `<span class="help">${esc(typeof f.help === 'function' ? f.help(s) : f.help)}</span>` : '';
  switch (f.type) {
    case 'number':
      return `<label class="field"><span class="lab">${esc(f.label)}${f.unit ? ` (${esc(f.unit)})` : ''}${help}</span>
        <input type="number" inputmode="decimal" step="${f.step ?? 'any'}" value="${esc(v)}" data-i="${i}"></label>`;
    case 'text': case 'date':
      return `<label class="field"><span class="lab">${esc(f.label)}${help}</span><input type="${f.type}" value="${esc(v)}" data-i="${i}"></label>`;
    case 'toggle':
      return `<label class="field"><span class="lab">${esc(f.label)}${help}</span><input type="checkbox" ${v ? 'checked' : ''} data-i="${i}"></label>`;
    case 'select':
      return `<label class="stack">${esc(f.label)}<select data-i="${i}">${opts(f, s).map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${help}</label>`;
    case 'seg': {
      const o = opts(f, s);
      return `${f.label ? `<div class="stack">${esc(f.label)}</div>` : ''}<div class="seg" role="group" style="grid-template-columns:repeat(${o.length},minmax(0,1fr))">${o.map(([k, l]) => `<button type="button" aria-pressed="${String(k) === String(v)}" data-i="${i}" data-v="${esc(k)}">${esc(l)}</button>`).join('')}</div>`;
    }
    case 'pills': {
      const o = opts(f, s);
      const isOpt = o.some(([k]) => String(k) === String(v));
      return `${f.label ? `<div class="stack">${esc(f.label)}</div>` : ''}<div class="pills" role="group" style="grid-template-columns:repeat(${f.cols || 4},minmax(0,1fr))">${o.map(([k, l]) => `<button type="button" aria-pressed="${String(k) === String(v)}" data-i="${i}" data-v="${esc(k)}">${esc(l)}</button>`).join('')}</div>
        ${f.custom ? `<label class="field"><span class="lab">${esc(f.custom)}</span><input type="number" inputmode="decimal" step="any" value="${isOpt ? '' : esc(v)}" placeholder="${isOpt ? esc(v) : ''}" data-i="${i}" data-custom></label>` : ''}`;
    }
    case 'counters':
      return `${f.label ? `<div class="stack">${esc(f.label)}</div>` : ''}${f.items.map(([k, l, sub]) => `<div class="field"><span class="lab">${esc(l)}${sub ? `<span class="help">${esc(typeof sub === 'function' ? sub(s) : sub)}</span>` : ''}</span>
        <span class="stepper"><button type="button" aria-label="ลด ${esc(l)}" data-i="${i}" data-k="${esc(k)}" data-d="-1">−</button><input class="n" type="number" inputmode="numeric" min="0" value="${v[k] || 0}" aria-label="จำนวน ${esc(l)}" data-i="${i}" data-k="${esc(k)}"><button type="button" class="plus" aria-label="เพิ่ม ${esc(l)}" data-i="${i}" data-k="${esc(k)}" data-d="1">+</button></span></div>`).join('')}`;
    case 'rows':
      return `${f.label ? `<div class="stack">${esc(f.label)}</div>` : ''}${v.map((row, ri) => `<div class="row-card">
        ${f.title ? `<div class="rowtop"><input type="text" aria-label="${esc(f.title.label)}" value="${esc(row[f.title.id])}" data-i="${i}" data-r="${ri}" data-f="${esc(f.title.id)}"><button type="button" class="del" aria-label="ลบรายการ" data-i="${i}" data-del="${ri}">${ICON.x}</button></div>` : ''}
        <div class="mini" style="grid-template-columns:repeat(${f.cols || f.fields.length},minmax(0,1fr))">${f.fields.map(ff => `<label>${esc(ff.label)}${ff.type === 'select'
          ? `<select data-i="${i}" data-r="${ri}" data-f="${esc(ff.id)}">${(typeof ff.options === 'function' ? ff.options(row, s) : ff.options).map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(row[ff.id]) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
          : `<input type="${ff.type === 'text' ? 'text' : 'number'}" ${ff.type === 'text' ? '' : 'inputmode="decimal" step="any"'} value="${esc(row[ff.id])}" data-i="${i}" data-r="${ri}" data-f="${esc(ff.id)}">`}</label>`).join('')}</div>
        ${!f.title ? `<div style="text-align:right"><button type="button" class="del" aria-label="ลบรายการ" data-i="${i}" data-del="${ri}">${ICON.x}</button></div>` : ''}
      </div>`).join('')}<button type="button" class="add" data-i="${i}" data-add>+ ${esc(f.addLabel || 'เพิ่มรายการ')}</button>`;
    case 'info':
      return `<div class="note" style="padding:6px 0">${esc(typeof f.text === 'function' ? f.text(s) : f.text)}</div>`;
    default: return '';
  }
}

const advOpen = new Set();
function formHtml(def, s) {
  let html = '', open = false, adv = '', advN = 0, card = 0;
  const close = () => {
    if (advN) html += `<details class="adv" data-card="${card}" ${advOpen.has(def.id + card) ? 'open' : ''}><summary>ตัวเลือกเพิ่มเติม (${advN}) ▾</summary>${adv}</details>`;
    html += '</div>'; adv = ''; advN = 0;
  };
  def.inputs.forEach((f, i) => {
    if (f.show && !f.show(s)) return;
    if (f.type === 'card') { if (open) close(); card++; html += `<div class="card">${f.title ? `<h2>${esc(f.title)}</h2>` : ''}`; open = true; return; }
    if (!open) { html += '<div class="card">'; open = true; }
    if (f.adv) { adv += fieldHtml(f, s, i); advN++; } else html += fieldHtml(f, s, i);
  });
  if (open) close();
  return html;
}

function resultHtml(def, res) {
  const st = res.status ? `<span class="status ${res.status[0]}">${esc(res.status[1])}</span>` : '';
  const rows = res.rows || [], head = rows.slice(0, 4), more = rows.slice(4);
  const cell = ([k, v]) => `<div>${esc(k)} <b>${esc(v)}</b></div>`;
  return `<div class="result" id="result" aria-live="polite">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <div style="min-width:0"><div class="lab">${esc(res.label)} ${res.demo ? '<span class="tag demo">ค่าตัวอย่าง</span>' : ''}</div>
      <div class="big">${esc(res.value)} ${res.unit ? `<small>${esc(res.unit)}</small>` : ''}</div></div>${st}
    </div>
    ${head.length ? `<div class="rows">${head.map(cell).join('')}</div>` : ''}
    ${more.length ? `<details><summary>ดูเพิ่ม ${more.length} รายการ ▾</summary><div class="rows">${more.map(cell).join('')}</div></details>` : ''}
    ${res.warn?.length ? res.warn.map(w => `<div class="warnbox" style="padding:6px 10px;font-size:12.5px">${esc(w)}</div>`).join('') : ''}
  </div>`;
}

function actsHtml(def) {
  return `<div class="actbar">
    <button type="button" class="btn solid" data-save>บันทึกผล</button>
    ${(def.acts || []).map(a => `<button type="button" class="btn" data-act="${esc(a.act)}">${esc(a.label)}</button>`).join('')}
    ${(def.next || []).map(n => `<a class="btn" href="${esc(n.href || '#/t/' + n.to)}">→ ${esc(n.label)}</a>`).join('')}
    <button type="button" class="btn" data-reset style="border-color:#D1D5DB;color:var(--muted)">ค่าเริ่มต้น</button>
  </div>`;
}

export function renderTool(def, root, sysColor) {
  const key = 'mep.tool.' + def.id;
  let s = Object.assign(defaults(def), store.get(key, {}));
  const recent = store.get('mep.recent', []).filter(x => x !== def.id); recent.unshift(def.id); store.set('mep.recent', recent.slice(0, 8));
  root.className = 'app sys-' + sysColor;
  root.innerHTML = `<div class="top"><a class="iconbtn" href="#/tools/${esc(def.sys)}" aria-label="ย้อนกลับ">${ICON.back}</a>
    <div style="flex:1;min-width:0"><div class="kicker">${esc(def.sysName)}</div><h1>${esc(def.name)}</h1></div>
    <button class="iconbtn ref-btn" type="button" data-refs>${ICON.book}อ้างอิง</button></div>
    <div id="res"></div>
    <div class="wrap"><div id="form"></div><div id="extra"></div>${def.note ? `<div class="note">${esc(def.note)}</div>` : ''}<div id="acts">${actsHtml(def)}</div></div>`;
  const form = root.querySelector('#form'), resEl = root.querySelector('#res'), extra = root.querySelector('#extra');
  let last = null;
  const recompute = () => {
    store.set(key, s);
    try { last = def.compute(s); } catch (e) { last = { label: 'ผลลัพธ์', value: 'กรอกข้อมูลไม่ครบ', warn: [String(e.message || e)] }; }
    extra.innerHTML = last.extra || '';
    resEl.innerHTML = resultHtml(def, last);
  };
  const rerender = () => { form.innerHTML = formHtml(def, s); recompute(); };
  const parse = (f, raw) => (f.type === 'number' ? (raw === '' ? '' : parseFloat(raw)) : raw);

  form.addEventListener('focusin', e => { if (e.target.type === 'number') setTimeout(() => e.target.select?.(), 0); });
  form.addEventListener('input', e => {
    const t = e.target, f = def.inputs[t.dataset.i];
    if (!f) return;
    if (t.dataset.r !== undefined) {
      const ff = f.fields.find(x => x.id === t.dataset.f) || f.title;
      s[f.id][t.dataset.r][t.dataset.f] = (ff.type === 'text' || ff.type === 'select') ? t.value : (t.value === '' ? '' : parseFloat(t.value));
      if (t.tagName === 'SELECT') rerender(); else recompute();
      return;
    }
    if (t.dataset.k !== undefined) { s[f.id][t.dataset.k] = Math.max(0, Math.round(Number(t.value) || 0)); recompute(); return; }
    if (t.dataset.custom !== undefined) {
      if (t.value !== '') { s[f.id] = parseFloat(t.value); recompute(); }
      form.querySelectorAll(`.pills button[data-i="${t.dataset.i}"]`).forEach(b => b.setAttribute('aria-pressed', String(t.value !== '' && b.dataset.v === String(s[f.id]))));
      return;
    }
    if (f.type === 'number' || f.type === 'text' || f.type === 'date') { s[f.id] = parse(f, t.value); recompute(); }
  });
  form.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.card) { d.open ? advOpen.add(def.id + d.dataset.card) : advOpen.delete(def.id + d.dataset.card); } }, true);
  form.addEventListener('change', e => {
    const t = e.target, f = def.inputs[t.dataset.i];
    if (!f || t.dataset.r !== undefined) return;
    if (t.dataset.k !== undefined) return; // ค่าเข้าแล้วตอนพิมพ์ ไม่ต้องวาดใหม่ (กันปุ่ม +/− ที่กดต่อหาย)
    if (t.dataset.custom !== undefined) { form.querySelectorAll(`.pills button[data-i="${t.dataset.i}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(s[f.id])))); return; }
    if (f.type === 'select') { s[f.id] = t.value; f.onChange?.(s); rerender(); }
    if (f.type === 'toggle') { s[f.id] = t.checked; rerender(); }
  });
  form.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const f = def.inputs[b.dataset.i]; if (!f) return;
    if (b.dataset.v !== undefined) { const raw = b.dataset.v; s[f.id] = isNaN(raw) || raw === '' ? raw : Number(raw); f.onChange?.(s); rerender(); }
    else if (b.dataset.k !== undefined) { s[f.id][b.dataset.k] = Math.max(0, (s[f.id][b.dataset.k] || 0) + Number(b.dataset.d)); rerender(); }
    else if (b.dataset.add !== undefined) { s[f.id].push(JSON.parse(JSON.stringify(f.newRow))); rerender(); }
    else if (b.dataset.del !== undefined) { s[f.id].splice(Number(b.dataset.del), 1); rerender(); }
  });
  root.onclick = e => {
    if (e.target.closest('#form')) return;
    if (e.target.closest('[data-refs]')) openSheet('ข้อมูลอ้างอิง', 'เลขตาราง/หน้าตามสารบัญ วสท. ฉบับที่ระบุ', refsHtml(def.refs || []));
    const act = e.target.closest('[data-act]');
    if (act && def.actions?.[act.dataset.act]) def.actions[act.dataset.act](s, last);
    if (e.target.closest('[data-reset]')) { if (confirm('ล้างค่าที่กรอกกลับเป็นค่าเริ่มต้น?')) { s = defaults(def); rerender(); } }
    if (e.target.closest('[data-save]')) {
      const saved = store.get('mep.saved', []);
      const project = store.get('mep.project', 'โปรเจคทั่วไป');
      saved.unshift({ at: Date.now(), project, tool: def.id, name: def.name, sys: def.sys, label: last.label, value: String(last.value) + (last.unit ? ' ' + last.unit : ''), rows: last.rows || [], status: last.status?.[1] || '', inputs: s });
      store.set('mep.saved', saved.slice(0, 500));
      const b = e.target.closest('[data-save]'); b.textContent = 'บันทึกแล้ว ✓'; setTimeout(() => { b.textContent = 'บันทึกผล'; }, 1500);
    }
  };
  rerender();
}
