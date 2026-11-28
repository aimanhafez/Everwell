// MansWell · Tax (4.1). Its own room, laid out like Atlas: Summary · Reliefs · Settings.
// Reads Pocket's payslips only; writes VT_TaxRules, VT_Receipts and VT_Years. Colours come from the app theme.
import { html, K, DB, NAV, I, Brand, Navigate, Back, rerender, save, guard, Notify, n0, n2, fmtD, Today, Year, api, round2 } from '../core.js';
import { syncNow, askPassword, PasswordDialog } from '../shared.js';
import { css as lensCss, Sheet, openSheet, closeSheet, oa } from '../lens/ui.js';
import { prepare } from '../passport/photos.js';
import * as E from './engine.js';

/* ───── state ───── */
export const V = { ya: null, code: '', view: null };
const FIRST = 2026; // Tax starts from YA 2026
const yrs = () => { const s = new Set([...E.years(), Year(Today())]); return [...s].filter(y => y >= FIRST).sort((a, b) => a - b); };
const ya = () => { const ys = yrs(); if (!V.ya || V.ya < FIRST) { const t = Year(Today()); V.ya = ys.includes(t) ? t : ys[ys.length - 1]; } return V.ya; };
const goHome = () => { NAV.stack = []; Navigate('scrDreamer'); };
const go = scr => { NAV.stack = []; Navigate(scr); };
const sub = scr => Navigate(scr);
const back = to => () => { if (NAV.stack.length > 1) Back(); else go(to); };
const ddm = d => fmtD(d, 'dd mmm'), ddmy = d => fmtD(d, 'dd mmm yyyy');
const num = t => { const v = Number(String(t ?? '').replace(/[, ]/g, '')); return isFinite(v) ? v : 0; };
const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const SVG = {
  cam: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>', doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>'
};
const ic = (n, c, s = 16, w = 1.9) => html`<span style=${`display:inline-grid;place-items:center;line-height:0;width:${s}px;height:${s}px`} dangerouslySetInnerHTML=${{ __html: `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${SVG[n]}</svg>` }}></span>`;
const mlab = k => fmtD(E.kY(k) + '-' + String(E.kM(k)).padStart(2, '0') + '-01', 'mmm');

/* ───── styles ───── */
const css = () => `${lensCss()}
.tx{padding:2px 0 10px}
.tx .yr{display:flex;gap:6px;margin:4px 12px 10px}.tx .yr span{padding:7px 15px;border-radius:99px;font-size:12.5px;font-weight:600;color:${K.sub};box-shadow:inset 0 0 0 1px ${K.line2};background:${K.card};cursor:pointer}
.tx .yr span.on{background:${K.text};color:${K.bg};box-shadow:none}
.tx .hero{margin:0 12px;border-radius:22px;padding:18px 20px;color:${K.heroText || '#fff'};background:${K.hero};box-shadow:0 14px 30px ${oa(.22)}}
.tx .hero .k{font-size:10px;letter-spacing:2px;font-weight:600;opacity:.85}.tx .hero .v{font:700 40px/1 -apple-system,"Segoe UI",Roboto,sans-serif;margin-top:8px;letter-spacing:-.5px}.tx .hero .v small{font-size:18px;font-weight:600;opacity:.8;margin-right:4px}
.tx .hero .g{display:grid;grid-template-columns:repeat(3,1fr);margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.25)}.tx .hero .g div{font-size:8.5px;letter-spacing:1.2px;font-weight:600;opacity:.85}.tx .hero .g b{display:block;font-size:15px;letter-spacing:0;margin-top:3px}
.tx .cd{margin:10px 12px 0;border-radius:18px;background:${K.surface || K.card};box-shadow:inset 0 0 0 1px ${K.hair || K.line};padding:14px 16px}
.tx .cd.fl{padding:4px 16px}
.tx .ct{display:flex;justify-content:space-between;align-items:baseline}.tx .ct b{font-size:14px}.tx .ct span{font-size:11px;color:${K.sub}}
.tx .calc{padding:8px 16px 12px}.tx .calc>div{display:flex;justify-content:space-between;padding:6px 0;font-size:13px;gap:10px}.tx .calc span{color:${K.sub}}.tx .calc b{font-weight:600;white-space:nowrap}
.tx .calc .s{padding:2px 0 2px 12px;font-size:11.5px}.tx .calc .s span,.tx .calc .s b{color:${K.mute};font-weight:500}
.tx .calc .eq{border-top:1px solid ${K.sep};margin-top:2px;padding-top:8px}.tx .calc .eq span{color:${K.text};font-weight:600}
.tx .calc .res{border-top:1.5px solid ${K.text};margin-top:4px;padding-top:9px}.tx .calc .res span,.tx .calc .res b{color:${K.or};font-weight:700;font-size:14.5px}
.tx .bars{display:flex;align-items:flex-end;gap:5px;height:74px;margin-top:12px;position:relative}.tx .bars i{flex:1;border-radius:4px 4px 2px 2px;background:linear-gradient(180deg,${oa(.55)},${K.or});cursor:pointer;min-height:3px}
.tx .bars i.e{background:repeating-linear-gradient(135deg,${oa(.25)} 0 3px,transparent 3px 6px);box-shadow:inset 0 0 0 1px ${oa(.3)};cursor:default}.tx .bars i.m{background:${K.field};box-shadow:inset 0 0 0 1px ${K.line2};cursor:default}
.tx .bars .f{position:absolute;left:0;right:0;border-top:1.5px dashed ${K.gold};pointer-events:none}
.tx .bm{display:flex;gap:5px;margin-top:5px}.tx .bm span{flex:1;text-align:center;font-size:8.5px;font-weight:700;color:${K.mute}}
.tx .dl{display:flex;gap:6px;margin:10px 12px 0}.tx .dl div{flex:1;text-align:center;border-radius:12px;padding:8px 2px;background:${K.surface || K.card};box-shadow:inset 0 0 0 1px ${K.hair || K.line}}.tx .dl b{display:block;font-size:12.5px}.tx .dl span{font-size:8px;font-weight:700;letter-spacing:.8px;color:${K.sub}}
.tx .dl div.on{box-shadow:inset 0 0 0 1.5px ${K.or}}.tx .dl div.past{opacity:.45}
.tx .tot{margin:0 12px;display:flex;justify-content:space-between;align-items:center;border-radius:18px;padding:14px 16px;background:${K.surface || K.card};box-shadow:inset 0 0 0 1px ${K.hair || K.line}}.tx .tot b{display:block;font-size:24px;font-weight:700}.tx .tot span{font-size:11px;color:${K.sub}}
.tx .add{width:44px;height:44px;border-radius:50%;background:${K.or};display:grid;place-items:center;box-shadow:0 8px 18px ${oa(.35)};cursor:pointer}
.tx .rl{padding:10px 0;border-bottom:1px solid ${K.sep};cursor:pointer}.tx .rl:last-child{border:0}.tx .rl .t{display:flex;justify-content:space-between;font-size:13.5px;gap:8px}.tx .rl .t b{font-weight:600}.tx .rl .t span{color:${K.sub};font-size:12px;white-space:nowrap}
.tx .bar{height:5px;border-radius:3px;background:${K.field};margin-top:7px;overflow:hidden}.tx .bar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,${K.or},${oa(.55)})}.tx .bar.full i{background:${K.gold}}
.tx .cap{font-size:10px;letter-spacing:1.6px;font-weight:700;color:${K.sub};margin:14px 16px 0;text-transform:uppercase}
.tx .bk{display:inline-flex;align-items:center;gap:4px;margin:0 12px 2px;font-size:13px;font-weight:600;color:${K.or};cursor:pointer}
.tx .big .v{font:700 34px -apple-system,"Segoe UI",Roboto,sans-serif}.tx .big .v small{font-size:15px;color:${K.sub};font-weight:500}
.tx .sh{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid ${K.sep};cursor:pointer}.tx .sh:last-child{border:0}
.tx .th{width:38px;height:38px;border-radius:10px;flex:none;object-fit:cover;background:${K.field};display:grid;place-items:center;font-size:8px;font-weight:800;color:${K.red};box-shadow:inset 0 0 0 1px ${K.line2}}
.tx .sh .t{flex:1;min-width:0}.tx .sh .t b{display:block;font-size:13.5px;font-weight:600}.tx .sh .t span{font-size:11px;color:${K.sub}}.tx .sh>b{font-size:14px;white-space:nowrap}
.tx .st{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid ${K.sep};font-size:13.5px;gap:10px;min-height:52px}.tx .st:last-child{border:0}.tx .st.tap{cursor:pointer}
.tx .st>span{color:${K.sub};min-width:0}.tx .st>div{display:flex;align-items:center;white-space:nowrap}.tx .st b{font-weight:600}.tx .st b.mu{color:${K.mute};font-weight:500}.tx .st em{font-style:normal;color:${K.or};font-size:18px;margin-left:8px}
.tx .st.sub>span{padding-left:12px}
.tx .pen{width:28px;height:28px;border-radius:50%;box-shadow:inset 0 0 0 1px ${K.line2};display:inline-grid;place-items:center;margin-left:10px;cursor:pointer}
.tx .was{font-size:8px;font-weight:800;letter-spacing:.8px;padding:2px 6px;border-radius:6px;background:rgba(233,185,73,.16);color:${K.gold};margin-left:6px;white-space:nowrap}
.tx .btn{display:block;margin:14px 12px 0;height:48px;border-radius:24px;border:0;width:calc(100% - 24px);color:${K.onAcc};font-weight:700;font-size:14.5px;background:${K.or};cursor:pointer;font-family:inherit}
.tx .empty{text-align:center;padding:18px 8px;color:${K.sub};font-size:13px}
/* forms in the sheet */
.txf .amt{display:flex;align-items:baseline;gap:6px;border-bottom:1.5px solid ${K.or};padding:4px 0 6px}.txf .amt small{font-size:16px;color:${K.sub}}
.txf .amt input{flex:1;min-width:0;border:0;outline:0;background:none;color:${K.text};font:700 32px -apple-system,"Segoe UI",Roboto,sans-serif;padding:0}
.txf .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.txf .att{display:grid;grid-template-columns:1fr 1fr;gap:8px}.txf .att label{height:60px;border-radius:14px;box-shadow:inset 0 0 0 1.5px ${K.line2};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;font-size:12px;font-weight:600;cursor:pointer;position:relative;overflow:hidden;color:${K.text}}
.txf .att input{position:absolute;inset:0;opacity:0;cursor:pointer}
.txf .file{display:flex;align-items:center;gap:10px;margin-top:8px;padding:9px 12px;border-radius:12px;background:${K.field}}.txf .file img,.txf .file .pdf{width:36px;height:40px;border-radius:6px;object-fit:cover;flex:none}
.txf .file .pdf{background:${K.card};box-shadow:inset 0 0 0 1px ${K.line2};display:grid;place-items:center;font-size:8px;font-weight:800;color:${K.red}}
.txf .file>div{flex:1;min-width:0}.txf .file b{font-size:12.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.txf .file span{font-size:10.5px;color:${K.sub}}
.txf .opt{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid ${K.sep};cursor:pointer;font-size:13.5px}.txf .rd{width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1.5px ${K.mute};flex:none}.txf .rd.on{box-shadow:inset 0 0 0 5px ${K.or}}
.txf .eff{margin-top:10px;font-size:12.5px;font-weight:600}
.txf .brow{display:grid;grid-template-columns:1fr 90px;gap:8px;margin-top:6px}
.txf .ck{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid ${K.sep};font-size:13.5px}.txf .ck:last-child{border:0}.txf .ck i{width:20px;height:20px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1.5px ${K.mute}}.txf .ck i.on{background:${K.grn};box-shadow:none}.txf .ck>span{margin-left:auto;color:${K.sub};font-size:12.5px}
.txf .cp{font-size:8.5px;font-weight:800;letter-spacing:1px;padding:4px 7px;border-radius:7px;box-shadow:inset 0 0 0 1px ${oa(.5)};color:${K.or};cursor:pointer;margin-left:10px!important}
.tx .rw{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid ${K.sep};cursor:pointer;min-height:46px}.tx .rw:last-child{border:0}
.tx .rw .t{flex:1;min-width:0}.tx .rw .a{display:flex;justify-content:space-between;font-size:13px;gap:6px}.tx .rw .a b{font-weight:600}.tx .rw .a span{color:${K.sub};font-size:11.5px;white-space:nowrap}
.tx .stp{display:flex;align-items:center;gap:8px;flex:none}.tx .stp i{width:28px;height:28px;border-radius:50%;box-shadow:inset 0 0 0 1px ${K.line2};display:grid;place-items:center;font-style:normal;color:${K.or};font-weight:700;cursor:pointer;user-select:none}.tx .stp b{font-size:14px;min-width:14px;text-align:center}
.tx .new{font-size:8px;font-weight:800;letter-spacing:.8px;padding:2px 6px;border-radius:6px;background:rgba(52,199,123,.14);color:${K.grn};margin-left:6px;vertical-align:1px}
.tx .keep{display:flex;gap:10px;align-items:flex-start;margin:10px 12px 0;padding:12px 14px;border-radius:14px;background:rgba(233,185,73,.1);box-shadow:inset 0 0 0 1px rgba(233,185,73,.3);font-size:12.5px;line-height:1.45;color:${K.gold}}.tx .keep b{display:block;font-size:9.5px;letter-spacing:1.4px;margin-bottom:2px}.tx .keep>span{margin-top:2px}
.tvw{position:absolute;inset:0;z-index:70;background:rgba(0,0,0,.92);display:grid;place-items:center}.tvw img{max-width:100%;max-height:100%}.tvw .x{position:absolute;top:18px;right:16px;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.14);cursor:pointer}
`;

/* ───── page ───── */
const TABS = [['Gauge', 'Summary', 'scrTxSummary'], ['Receipt', 'Reliefs', 'scrTxReliefs'], ['Settings', 'Settings', 'scrTxSettings']];
function Nav(active) {
  return html`<div class="navbar-glass"></div>
    <div class="abs" style=${`left:${54 + active * 130}px;bottom:75px;width:22px;height:3px;border-radius:2px;background:${K.or};box-shadow:0 0 12px ${oa(0.55)}`}></div>
    ${TABS.map(([icn, lb, scr], i) => html`
      ${I(52 + i * 130, { b: 41 }, 26, 26, icn, i === active ? K.or : K.mute, { pad: 4, onClick: () => go(scr), label: 'Tax ' + lb })}
      <div class="abs" style=${`left:${i * 130}px;bottom:25px;width:130px;height:14px;text-align:center;font-size:10px;letter-spacing:.3px;font-weight:${i === active ? 600 : 400};color:${i === active ? K.or : K.mute};cursor:pointer`} onClick=${() => go(scr)} data-t=${'txTab-' + i}>${lb}</div>`)}`;
}
function Page(l, active, id, kids) {
  return html`<div>
    <style>${css()}</style>
    ${Brand(18, 18, 276, 44, false, false, 'Tax', goHome)}
    ${I(298, 20, 36, 36, 'Grid', K.sub, { pad: 9, onClick: goHome, label: 'MansWell' })}
    ${I(338, 20, 36, 36, 'Reset', K.sub, { pad: 9, onClick: () => syncNow(), label: 'Refresh' })}
    <div class="lz" data-t=${id} id=${id}><div class="tx">${DB.vtOk ? null : html`<div class="lwarn">Paste the 4.1 Code.gs and Deploy › New version to save.</div>`}${kids}</div></div>
    ${Nav(active)}
    ${Sheet(l)}${Viewer()}${PasswordDialog(l)}
  </div>`;
}
const Years = list => html`<div class="yr">${(list || [...new Set([...yrs(), ya()])].sort((a, b) => a - b)).map(y => html`<span class=${y === ya() ? 'on' : ''} onClick=${() => { V.ya = y; rerender(); }} data-t=${'txYear-' + y}>${y}</span>`)}</div>`;

/* ───── writes ───── */
function canWrite(y) {
  if (!DB.vtOk) { Notify('Paste the MansWell 4.1 Code.gs and Deploy › New version to save.', 'error'); return false; }
  if (y && E.isFiled(y)) { Notify('YA ' + y + ' is filed and locked.', 'error'); return false; }
  return true;
}
const tsave = (ch, action, detail) => guard(async () => { await save({ ...ch, log: [{ AuAction: 'Tax · ' + action, AuRef: 'TAX', AuDetail: detail || '' }] }); });

/* ───── receipt files (photo or PDF, kept in Drive › MansWell Tax › YA yyyy) ───── */
function Viewer() {
  if (!V.view) return null;
  return html`<div class="tvw" data-t="txViewer" onClick=${() => { V.view = null; rerender(); }}>${V.view === 'load' ? html`<div style="color:#fff;font-size:14px">Opening…</div>` : html`<img src=${V.view} alt="Receipt" />`}<span class="x">${ic('x', '#fff', 16)}</span></div>`;
}
const driveUrl = id => 'https://drive.google.com/file/d/' + id + '/view';
async function openFile(r) {
  if (r.VrKind === 'pdf') { if (r.VrFile) window.open(driveUrl(r.VrFile), '_blank', 'noopener'); return; }
  if (!r.VrFile) { if (r.VrThumb) { V.view = r.VrThumb; rerender(); } return; }
  V.view = r.VrThumb || 'load'; rerender();
  try { const d = await api('vtFile', { file: r.VrFile }, undefined, { quiet: true }); if (V.view) { V.view = d.data; rerender(); } }
  catch (e) { if (!r.VrThumb) { V.view = null; rerender(); } Notify("Couldn't open the photo: " + e.message, 'error'); }
}
const b64 = file => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => rej(new Error('That file could not be read.')); fr.readAsDataURL(file); });
const MAX_PDF = 15 * 1024 * 1024;
const kb = n => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

function reliefOptions(y) {
  const R = E.rules(y), out = [];
  R.top.filter(r => r.src === '' || r.src === 'pay').forEach(r => { out.push([r.code, r.name]); R.subs(r.code).forEach(s => out.push([s.code, '› ' + s.name])); });
  return out;
}
export function openReceipt(l, r, code, docMode) {
  const y0 = r ? Year(r.VrDate) : ya();
  if (!canWrite(y0)) return;
  const today = Today(), def = Year(today) === y0 ? today : y0 + '-12-31';
  const firstOwn = (E.rules(y0).top.find(x => !x.src) || {}).code, doc = docMode || !!(r && r.VrDoc);
  const f = { id: r ? r.VrId : newId('VR'), date: r ? r.VrDate : def, code: r ? r.VrRelief : code || firstOwn || '', what: r ? r.VrWhat : '', amt: r ? String(r.VrAmt) : '', note: r ? r.VrNote : '',
    file: r ? r.VrFile : '', thumb: r ? r.VrThumb : '', kind: r ? r.VrKind || (r.VrFile ? 'photo' : '') : '', name: r ? r.VrName || '' : '', size: r ? Number(r.VrSize) || 0 : 0, up: '', dropped: [] };
  const drop = () => { if (f.file) { if (r && f.file === r.VrFile) f.dropped.push(f.file); else api('vtFileDel', { file: f.file }, undefined, { quiet: true }).catch(() => {}); } f.file = ''; f.thumb = ''; f.kind = ''; f.name = ''; f.size = 0; };
  const pick = kind => async e => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    if (!navigator.onLine) return Notify('Receipts need the internet to save to your Drive.', 'error');
    if (kind === 'pdf' && file.size > MAX_PDF) return Notify('That PDF is over 15 MB.', 'error');
    f.up = kind; rerender();
    try {
      let d, thumb = '';
      if (kind === 'pdf') d = await api('vtFileUp', { data: await b64(file), ya: Year(f.date || def), name: f.id, mime: 'application/pdf' }, undefined, { quiet: true });
      else { const p = await prepare(file); thumb = p.thumb; d = await api('vtFileUp', { data: p.data, ya: Year(f.date || def), name: f.id }, undefined, { quiet: true }); }
      drop(); f.file = d.file; f.thumb = thumb; f.kind = kind; f.name = file.name || (kind === 'pdf' ? 'Receipt.pdf' : 'Photo'); f.size = file.size || 0;
    } catch (err) { Notify("Couldn't save the receipt file: " + err.message, 'error'); }
    finally { f.up = ''; rerender(); }
  };
  const ok = () => {
    const amt = doc ? 0 : round2(num(f.amt));
    if (!doc && !(amt > 0)) return Notify('Type the amount.', 'error');
    if (doc && !f.file) return Notify('Add the photo or PDF.', 'error');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date || '')) return Notify('Choose the date.', 'error');
    if (!f.code) return Notify('Choose the relief.', 'error');
    if (f.up) return Notify('Wait for the file to finish saving.', 'error');
    const yy = Year(f.date); if (yy < FIRST) return Notify('Tax starts from 2026.', 'error'); if (!canWrite(yy)) return;
    f.dropped.forEach(id => api('vtFileDel', { file: id }, undefined, { quiet: true }).catch(() => {}));
    const row = { VrId: f.id, VrYA: yy, VrDate: f.date, VrRelief: f.code, VrWhat: f.what.trim(), VrAmt: amt, VrFile: f.file, VrThumb: f.thumb, VrNote: f.note.trim(), VrAdded: r ? r.VrAdded : new Date().toISOString(), VrKind: f.kind, VrName: f.name, VrSize: f.size, VrDoc: doc };
    closeSheet(l); tsave({ up: { VT_Receipts: [row] } }, r ? 'Receipt changed' : 'Receipt added', (E.reliefOf(yy, f.code) || {}).name + ' ' + n2(amt));
  };
  const del = () => { closeSheet(l); if (r.VrFile) api('vtFileDel', { file: r.VrFile }, undefined, { quiet: true }).catch(() => {}); tsave({ del: { VT_Receipts: [r.VrId] } }, 'Receipt removed', (r.VrWhat || '') + ' ' + n2(r.VrAmt)); };
  openSheet(l, { title: doc ? 'Document' : r ? 'Receipt' : 'Add receipt', saveLabel: 'Save', onSave: ok,
    extra: r ? () => html`<button class="lbtnd" style="flex:0 0 110px" onClick=${del} data-t="txRcDel">Remove</button>` : null,
    body: () => html`<div class="txf" data-t="txRcForm">
      ${doc ? html`<div class="llab" style="margin-top:2px">${(E.reliefOf(Year(f.date || def), f.code) || {}).name || ''}</div>` : html`<div class="amt"><small>RM</small><input inputmode="decimal" value=${f.amt} onInput=${e => { f.amt = e.target.value; }} data-t="txRcAmt" aria-label="Amount" /></div>`}
      <div class="two">${doc ? null : html`<div><div class="llab">Relief</div><select class="lin" value=${f.code} onChange=${e => { f.code = e.target.value; }} data-t="txRcRelief">${reliefOptions(Year(f.date || def)).map(([c, n]) => html`<option value=${c}>${n}</option>`)}</select></div>`}
        <div><div class="llab">Date</div><input class="lin" type="date" value=${f.date} min=${FIRST + '-01-01'} onInput=${e => { f.date = e.target.value; }} data-t="txRcDate" /></div></div>
      <div class="llab">${doc ? 'Name' : 'What'}</div><input class="lin" value=${f.what} onInput=${e => { f.what = e.target.value; }} data-t="txRcWhat" />
      <div class="llab">${doc ? 'Document' : 'Receipt'}</div>
      <div class="att"><label>${ic('cam', K.or, 20)}${f.up === 'photo' ? 'Saving…' : 'Photo'}<input type="file" accept="image/*" onChange=${pick('photo')} data-t="txRcPhoto" /></label>
        <label>${ic('doc', K.or, 20)}${f.up === 'pdf' ? 'Saving…' : 'PDF'}<input type="file" accept="application/pdf,.pdf" onChange=${pick('pdf')} data-t="txRcPdf" /></label></div>
      ${f.file ? html`<div class="file" data-t="txRcFile">${f.kind === 'pdf' ? html`<span class="pdf">PDF</span>` : html`<img src=${f.thumb} alt="" />`}
        <div onClick=${() => openFile({ VrFile: f.file, VrThumb: f.thumb, VrKind: f.kind })} style="cursor:pointer"><b>${f.name || 'Receipt'}</b><span>${f.size ? kb(f.size) + ' · ' : ''}saved to Drive</span></div>
        <span style="cursor:pointer" onClick=${() => { drop(); rerender(); }} data-t="txRcFileDel">${ic('x', K.mute, 15)}</span></div>` : null}
      <div class="llab">Note</div><input class="lin" value=${f.note} onInput=${e => { f.note = e.target.value; }} data-t="txRcNote" />
    </div>` });
}

/* ═════════════ 1 · Summary ═════════════ */
function monthSheet(l, s, fair) {
  const rows = [['Paid', ddmy(s.paid)], ['Gross', n2(s.gross)], ['EPF', n2(s.epf)], ['SOCSO + EIS', n2(s.socso)], ['PCB', n2(s.pcb)], ['Fair share', n2(fair)], ...(s.zakat ? [['Zakat', n2(s.zakat)]] : [])];
  openSheet(l, { title: fmtD(E.kY(s.k) + '-' + String(E.kM(s.k)).padStart(2, '0') + '-01', 'mmm yyyy') + ' payslip', body: () => html`<div class="txf" data-t="txMonth">
    ${rows.map(([a, b]) => html`<div class="ck">${a}<span style=${`color:${K.text};font-weight:600;font-size:13.5px`}>${b}</span></div>`)}</div>` });
}
export const scrTxSummary = {
  view(l) {
    const y = ya(), e = E.estimate(y), today = Today(), has = e.n > 0 || e.receipts > 0;
    const steps = e.steps, last = steps[steps.length - 1], before = round2(steps.slice(0, -1).reduce((t, s) => t + s.tax, 0));
    const max = Math.max(e.fair, ...e.slips.map(s => s.pcb), 1) * 1.15;
    const dls = E.deadlines(y), next = dls.find(d => d.d >= today);
    return Page(l, 0, 'txSummary', html`
      ${Years()}
      <div class="hero" data-t="txHero"><div class="k">YA ${y} · ${e.result >= 0 ? 'REFUND' : 'TO PAY'}${e.filed ? ' · FILED' : ''}</div><div class="v"><small>RM</small>${n2(Math.abs(e.result))}</div>
        <div class="g"><div>TAX<b>${n0(e.tax)}</b></div><div>PCB<b>${n0(e.pcb)}</b></div><div>BAND<b>${e.band}%</b></div></div></div>
      ${has ? html`<div class="cd calc" data-t="txCalc">
        <div><span>Income${e.ea ? ' · Form EA' : ''}</span><b>${n2(e.income)}</b></div>
        <div><span>Reliefs</span><b>− ${n2(e.relief)}</b></div>
        <div class="eq"><span>Chargeable</span><b>${n2(e.ci)}</b></div>
        <div><span>Tax</span><b>${n2(e.gross)}</b></div>
        ${steps.length > 1 ? html`<div class="s"><span>First ${n0(last.from)}</span><b>${n2(before)}</b></div>` : null}
        ${last ? html`<div class="s"><span>Next ${n0(last.part)} × ${last.rate}%</span><b>${n2(last.tax)}</b></div>` : null}
        <div><span>Rebates${e.zakat ? ' & zakat' : ''}</span><b>− ${n2(e.rebate + e.zakat)}</b></div>
        <div><span>PCB${e.ahead.length ? ' · incl. ' + e.ahead.length + ' expected' : ' paid'}</span><b>− ${n2(e.pcb)}</b></div>
        <div class="res"><span>${e.result >= 0 ? 'Refund' : 'To pay'}</span><b data-t="txResult">${n2(Math.abs(e.result))}</b></div></div>`
        : html`<div class="cd"><div class="empty" data-t="txEmpty">No payslips in YA ${y} yet.</div></div>`}
      <div class="cd" data-t="txPcb"><div class="ct"><b>PCB by month</b><span>${e.n} of ${e.months.length}</span></div>
        <div class="bars">${e.months.map(m => {
          const s = e.slips.filter(x => x.k === m.k), pcb = s.reduce((t, x) => t + x.pcb, 0);
          if (s.length) return html`<i style=${`height:${Math.min(100, pcb / max * 100)}%`} onClick=${() => monthSheet(l, s[0], e.fair)} data-t=${'txBar-' + m.k}></i>`;
          const fut = m.start > today || (e.last && m.start > e.last.paid);
          return html`<i class=${fut ? 'e' : 'm'} style=${`height:${fut && e.last ? Math.min(100, e.last.pcb / max * 100) : 6}%`}></i>`;
        })}${e.fair ? html`<div class="f" style=${`bottom:${e.fair / max * 100}%`}></div>` : null}</div>
        <div class="bm">${e.months.map(m => html`<span>${mlab(m.k).slice(0, 1)}</span>`)}</div></div>
      <div class="dl">${['EA', 'OPENS', 'DUE', 'LAST'].map((t, i) => html`<div class=${dls[i] === next ? 'on' : dls[i].d < today ? 'past' : ''}><b>${fmtD(dls[i].d, 'dd mmm').replace(/^0/, '')}</b><span>${t}</span></div>`)}</div>`);
  }
};

/* ═════════════ 2 · Reliefs ═════════════ */
/** Switch and count reliefs (spouse, disabled, children) are kept per year in VT_Years.VyClaims. */
function setClaim(y, code, v) {
  if (!canWrite(y)) return;
  const c = { ...E.claims(y) }; if (v) c[code] = v; else delete c[code];
  tsave({ up: { VT_Years: [E.yearRowOut(y, { VyClaims: JSON.stringify(c) })] } }, 'Claim YA ' + y, code + ' ' + (v || 0));
}
const Toggle = (y, r, on) => html`<span class=${'lsw' + (on ? ' on' : '')} role="switch" aria-checked=${on} onClick=${ev => { ev.stopPropagation(); setClaim(y, r.code, on ? 0 : 1); }} data-t=${'txT-' + r.code}><i></i></span>`;
const Stepper = (y, r, n) => html`<span class="stp" onClick=${ev => ev.stopPropagation()}><i onClick=${() => n > 0 && setClaim(y, r.code, n - 1)} data-t=${'txC-' + r.code + '-minus'}>−</i><b data-t=${'txC-' + r.code}>${n}</b><i onClick=${() => setClaim(y, r.code, n + 1)} data-t=${'txC-' + r.code + '-plus'}>+</i></span>`;
function ReliefRow(l, y, e, r) {
  const open = () => { V.code = r.code; sub('scrTxRelief'); }, nw = r.isNew ? html`<span class="new">NEW</span>` : null;
  if (r.src === 'flag') { const on = !!e.cl[r.code]; return html`<div class="rw" onClick=${open} data-t=${'txR-' + r.code}><div class="t"><div class="a"><b>${r.name}${nw}</b><span>${n0(r.limit)}</span></div></div>${Toggle(y, r, on)}</div>`; }
  if (r.src === 'count') { const n = Number(e.cl[r.code]) || 0; return html`<div class="rw" onClick=${open} data-t=${'txR-' + r.code}><div class="t"><div class="a"><b>${r.name}${nw}</b><span>${n0(r.limit)} each</span></div></div>${Stepper(y, r, n)}</div>`; }
  const u = e.used[r.code] || 0, full = r.limit > 0 && u >= r.limit - 0.004;
  return html`<div class="rw" onClick=${open} data-t=${'txR-' + r.code}><div class="t"><div class="a"><b>${r.name}${nw}</b><span>${n0(u)} / ${n0(r.limit)}</span></div>
    <div class=${'bar' + (full ? ' full' : '')} style="height:4px;margin-top:6px"><i style=${`width:${r.limit ? Math.min(100, u / r.limit * 100) : 0}%`}></i></div></div></div>`;
}
const groupsOf = R => E.GROUPS.map(([g, name]) => [name, R.top.filter(r => r.group === g)]).filter(([, list]) => list.length);
export const scrTxReliefs = {
  view(l) {
    const y = ya(), e = E.estimate(y);
    return Page(l, 1, 'txReliefs', html`
      ${Years()}
      <div class="tot"><div><span>Claimed</span><b data-t="txClaimed">RM ${n0(e.relief)}</b></div><span class="add" onClick=${() => openReceipt(l, null)} data-t="txAdd" role="button" aria-label="Add receipt">${ic('plus', K.onAcc, 22, 2.2)}</span></div>
      <div data-t="txReliefList">${groupsOf(e.R).map(([name, list]) => html`<div class="cap">${name}</div><div class="cd fl">${list.map(r => ReliefRow(l, y, e, r))}</div>`)}</div>`);
  }
};
const keepOf = (y, code) => (E.reliefOf(y, code) || {}).note || '';
export const scrTxRelief = {
  view(l) {
    const y = ya(), e = E.estimate(y), r = e.R.reliefs.find(x => x.code === V.code), bk = html`<span class="bk" onClick=${back('scrTxReliefs')} data-t="txBack">${ic('back', K.or, 14)}Reliefs</span>`;
    if (!r) return Page(l, 1, 'txRelief', html`${bk}<div class="cd"><div class="empty">Not in YA ${y}.</div></div>`);
    const subs = e.R.subs(r.code), u = r.parent ? Math.min(e.raw[r.code] || 0, r.limit) : e.used[r.code] || 0;
    const all = [r.code, ...subs.map(s => s.code)].flatMap(c => E.receiptsOf(y, c)).sort((a, b) => (a.VrDate < b.VrDate ? 1 : -1));
    const isClaim = r.src === 'flag' || r.src === 'count', n = Number(e.cl[r.code]) || 0, filed = E.isFiled(y);
    const capTxt = r.src === 'count' ? (n === 1 ? '1 child' : n + ' children') : n0(r.limit);
    const Row = x => html`<div class="sh" onClick=${() => openReceipt(l, x)} data-t=${'txRc-' + x.VrId}>
      ${x.VrKind === 'pdf' ? html`<span class="th" onClick=${ev => { ev.stopPropagation(); openFile(x); }}>PDF</span>` : x.VrThumb ? html`<img class="th" src=${x.VrThumb} alt="" onClick=${ev => { ev.stopPropagation(); openFile(x); }} />` : html`<span class="th"></span>`}
      <div class="t"><b>${x.VrWhat || r.name}</b><span>${x.VrDoc ? 'Document' : ddm(x.VrDate)}</span></div>${x.VrDoc ? null : html`<b>${n2(x.VrAmt)}</b>`}</div>`;
    return Page(l, 1, 'txRelief', html`
      ${bk}
      <div class="cap" style="margin-top:4px">${r.name} · YA ${y}</div>
      <div class="cd big" data-t="txRUsed"><div class="v">${n0(u)} <small>/ ${capTxt}</small></div>${isClaim ? null : html`<div class=${'bar' + (r.limit && u >= r.limit ? ' full' : '')} style="height:6px"><i style=${`width:${r.limit ? Math.min(100, u / r.limit * 100) : 0}%`}></i></div>`}</div>
      ${r.src === 'flag' ? html`<div class="cd fl"><div class="rw"><div class="t"><div class="a"><b>Claim</b><span>${n0(r.limit)}</span></div></div>${Toggle(y, r, !!e.cl[r.code])}</div></div>` : null}
      ${r.src === 'count' ? html`<div class="cd fl"><div class="rw"><div class="t"><div class="a"><b>Children</b><span>${n0(r.limit)} each</span></div></div>${Stepper(y, r, n)}</div></div>` : null}
      ${r.note && r.src !== 'auto' ? html`<div class="keep" data-t="txKeep">${ic('doc', K.gold, 16)}<div><b>KEEP</b>${r.note}</div></div>` : null}
      ${r.src === 'pay' ? html`<div class="cd fl"><div class="sh" style="cursor:default"><div class="t"><b>Payslips</b><span>${e.n}${e.ahead.length ? ' + ' + e.ahead.length + ' expected' : ''}</span></div><b>${n2(e.pay[r.code] || 0)}</b></div></div>` : null}
      ${r.src === 'auto' ? null : html`
        <div class="cd fl" data-t="txRcpts">${all.length ? all.map(Row) : html`<div class="empty">${isClaim ? 'No documents yet.' : 'No receipts yet.'}</div>`}</div>
        ${filed ? null : html`<button class="btn" onClick=${() => openReceipt(l, null, r.code, isClaim)} data-t="txRAdd">${isClaim ? 'Add document' : 'Add receipt'}</button>`}`}`);
  }
};

/* ═════════════ 3 · Settings ═════════════ */
const relRows = y => E.ruleRows(y);
function saveRules(y, rows, action, detail, alsoNext) {
  const up = rows.map(r => ({ ...r, RuYA: y, RuKey: E.ruleKey(y, r.RuCode) }));
  if (alsoNext && E.rulesSource(y + 1) !== y + 1) relRows(y).forEach(r => up.push({ ...r, RuYA: y + 1, RuKey: E.ruleKey(y + 1, r.RuCode) }));
  tsave({ up: { VT_TaxRules: up } }, action, detail);
}
function openLimit(l, y, code) {
  if (!canWrite(y)) return;
  const rows = relRows(y), row = rows.find(r => r.RuCode === code); if (!row) return;
  const f = { amt: String(row.RuLimit), name: row.RuName, later: true }, custom = code.startsWith('c-');
  const ok = () => {
    const v = round2(num(f.amt)); if (!(v >= 0)) return Notify('Type the limit.', 'error');
    closeSheet(l);
    saveRules(y, rows.map(r => (r.RuCode === code ? { ...r, RuLimit: v, RuName: custom ? (f.name.trim() || r.RuName) : r.RuName } : r)), 'Limit YA ' + y, row.RuName + ' ' + n0(row.RuLimit) + ' → ' + n0(v), !f.later);
  };
  const off = () => { closeSheet(l); saveRules(y, rows.map(r => (r.RuCode === code ? { ...r, RuOff: true } : r)), 'Relief removed YA ' + y, row.RuName); };
  openSheet(l, { title: row.RuName + ' · ' + y, saveLabel: 'Save', onSave: ok, extra: custom ? () => html`<button class="lbtnd" style="flex:0 0 110px" onClick=${off} data-t="txLimOff">Remove</button>` : null, body: () => {
    const v = round2(num(f.amt)), d = round2(E.estimate(y, { lim: { [code]: v } }).result - E.estimate(y).result);
    return html`<div class="txf" data-t="txLimForm">
      <div class="amt"><small>RM</small><input inputmode="decimal" value=${f.amt} onInput=${e => { f.amt = e.target.value; rerender(); }} data-t="txLimAmt" aria-label="Limit" /></div>
      ${custom ? html`<div class="llab">Name</div><input class="lin" value=${f.name} onInput=${e => { f.name = e.target.value; }} data-t="txLimName" />` : null}
      <div class="llab">Apply to</div>
      <div class="opt" onClick=${() => { f.later = true; rerender(); }} data-t="txLimLater"><span class=${'rd' + (f.later ? ' on' : '')}></span>YA ${y} and later</div>
      <div class="opt" onClick=${() => { f.later = false; rerender(); }} data-t="txLimOnly"><span class=${'rd' + (!f.later ? ' on' : '')}></span>YA ${y} only</div>
      ${Math.abs(d) >= 0.5 ? html`<div class="eff" style=${`color:${d > 0 ? K.grn : K.red}`} data-t="txLimEff">${d > 0 ? '+' : '−'}RM ${n0(Math.abs(d))} ${d > 0 ? 'refund' : 'less refund'}</div>` : null}</div>`;
  } });
}
function openAddRelief(l, y) {
  if (!canWrite(y)) return;
  const rows = relRows(y), tops = rows.filter(r => r.RuKind === 'relief' && !r.RuParent && !r.RuOff), f = { name: '', amt: '', group: 'life' };
  const ok = () => {
    const v = round2(num(f.amt)); if (!f.name.trim()) return Notify('Type a name.', 'error'); if (!(v > 0)) return Notify('Type the limit.', 'error');
    const code = 'c-' + Date.now().toString(36), seq = Math.max(0, ...rows.filter(r => r.RuKind === 'relief').map(r => r.RuSeq || 0)) + 1;
    closeSheet(l);
    saveRules(y, [...rows, { RuKey: E.ruleKey(y, code), RuYA: y, RuCode: code, RuKind: 'relief', RuName: f.name.trim(), RuLimit: v, RuParent: '', RuGroup: f.group, RuNote: '', RuSrc: '', RuSeq: seq, RuFrom: 0, RuRate: 0 }], 'Relief added YA ' + y, f.name.trim() + ' ' + n0(v));
  };
  openSheet(l, { title: 'New relief · ' + y, saveLabel: 'Add', onSave: ok, body: () => html`<div class="txf" data-t="txNrForm">
    <div class="llab">Name</div><input class="lin" value=${f.name} onInput=${e => { f.name = e.target.value; }} data-t="txNrName" />
    <div class="two"><div><div class="llab">Limit</div><input class="lin" inputmode="decimal" value=${f.amt} onInput=${e => { f.amt = e.target.value; }} data-t="txNrAmt" /></div>
      <div><div class="llab">Group</div><select class="lin" value=${f.group} onChange=${e => { f.group = e.target.value; }} data-t="txNrGroup">${E.GROUPS.map(([g, n]) => html`<option value=${g}>${n}</option>`)}</select></div></div></div>` });
}
function openBands(l, y) {
  if (!canWrite(y)) return;
  const rows = relRows(y), R = E.rules(y);
  const f = { bands: R.bands.map(b => ({ from: String(b.from), rate: String(b.rate) })), rb: String(R.rebate.amt), rbTo: String(R.rebate.upTo) };
  const ok = () => {
    const bands = f.bands.map(b => ({ from: Math.max(0, round2(num(b.from))), rate: round2(num(b.rate)), empty: String(b.from).trim() === '' })).filter((b, i) => i === 0 || (!b.empty && b.from > 0)).sort((a, b) => a.from - b.from);
    if (!bands.length || bands[0].from !== 0) return Notify('The first band starts at 0.', 'error');
    const keep = rows.filter(r => r.RuKind !== 'band' && r.RuKind !== 'rebate');
    const out = [...keep, ...bands.map((b, i) => ({ RuYA: y, RuCode: E.bandCode(b.from), RuKind: 'band', RuName: '', RuLimit: 0, RuParent: '', RuNote: '', RuSrc: '', RuSeq: i + 1, RuFrom: b.from, RuRate: b.rate })),
      { RuYA: y, RuCode: 'rebate', RuKind: 'rebate', RuName: 'Personal rebate', RuLimit: round2(num(f.rb)), RuParent: '', RuNote: '', RuSrc: '', RuSeq: 1, RuFrom: round2(num(f.rbTo)), RuRate: 0 }];
    const gone = E.rulesSource(y) === y ? rows.filter(r => r.RuKind === 'band' && !bands.some(b => E.bandCode(b.from) === r.RuCode)).map(r => r.RuKey) : [];
    closeSheet(l);
    tsave({ up: { VT_TaxRules: out.map(r => ({ ...r, RuYA: y, RuKey: E.ruleKey(y, r.RuCode) })) }, del: gone.length ? { VT_TaxRules: gone } : undefined }, 'Tax bands YA ' + y, bands.map(b => n0(b.from) + '@' + b.rate + '%').join(' '));
  };
  openSheet(l, { title: 'Tax bands · ' + y, saveLabel: 'Save', onSave: ok, body: () => html`<div class="txf" data-t="txBandForm">
    <div class="brow llab" style="margin:4px 0 0"><span>From (RM)</span><span>Rate %</span></div>
    ${f.bands.map((b, i) => html`<div class="brow"><input class="lin" inputmode="decimal" value=${b.from} disabled=${i === 0} onInput=${e => { b.from = e.target.value; }} data-t=${'txBf-' + i} /><input class="lin r" inputmode="decimal" value=${b.rate} onInput=${e => { b.rate = e.target.value; }} data-t=${'txBr-' + i} /></div>`)}
    <div class="brow llab" style="margin:14px 0 0"><span>Rebate if up to</span><span>Rebate</span></div>
    <div class="brow"><input class="lin" inputmode="decimal" value=${f.rbTo} onInput=${e => { f.rbTo = e.target.value; }} data-t="txRbTo" /><input class="lin r" inputmode="decimal" value=${f.rb} onInput=${e => { f.rb = e.target.value; }} data-t="txRbAmt" /></div></div>` });
}
function openEA(l, y) {
  if (!canWrite(y)) return;
  const yr = E.yearRowOut(y, {}), p = E.estimate(y, { project: false, noEa: true });
  const f = { inc: yr.VyEaInc ? String(yr.VyEaInc) : '', pcb: yr.VyEaPcb ? String(yr.VyEaPcb) : '', zak: yr.VyEaZakat ? String(yr.VyEaZakat) : '' };
  const ok = () => {
    const inc = round2(num(f.inc)); if (!(inc > 0)) return Notify('Type the income on Form EA.', 'error');
    closeSheet(l); tsave({ up: { VT_Years: [E.yearRowOut(y, { VyEaInc: inc, VyEaPcb: round2(num(f.pcb)), VyEaZakat: round2(num(f.zak)), VyEaDone: true })] } }, 'Form EA YA ' + y, 'Income ' + n2(inc));
  };
  const clear = () => { closeSheet(l); tsave({ up: { VT_Years: [E.yearRowOut(y, { VyEaInc: 0, VyEaPcb: 0, VyEaZakat: 0, VyEaDone: false })] } }, 'Form EA YA ' + y, 'Cleared'); };
  openSheet(l, { title: 'Form EA · ' + y, saveLabel: 'Save', onSave: ok, extra: yr.VyEaDone ? () => html`<button class="lbtnd" style="flex:0 0 110px" onClick=${clear} data-t="txEaClear">Clear</button>` : null, body: () => html`<div class="txf" data-t="txEaForm">
    <div class="llab">Income</div><input class="lin" inputmode="decimal" value=${f.inc} onInput=${e => { f.inc = e.target.value; }} data-t="txEaInc" />
    <div class="two"><div><div class="llab">PCB</div><input class="lin" inputmode="decimal" value=${f.pcb} onInput=${e => { f.pcb = e.target.value; }} data-t="txEaPcb" /></div>
      <div><div class="llab">Zakat</div><input class="lin" inputmode="decimal" value=${f.zak} onInput=${e => { f.zak = e.target.value; }} data-t="txEaZak" /></div></div>
    <div class="llab" style="margin-top:18px">Payslips</div>
    <div class="ck" data-t="txEaPsInc">Income<span>${n2(p.income)}</span></div><div class="ck" data-t="txEaPsPcb">PCB<span>${n2(p.pcb)}</span></div></div>` });
}
const copy = (t, what) => { try { navigator.clipboard.writeText(t).then(() => Notify(what + ' copied', 'info'), () => Notify('Copy is not available here.', 'error')); } catch (e) { Notify('Copy is not available here.', 'error'); } };
function openFiling(l, y) {
  const e = E.estimate(y);
  const lines = [['Income', e.income], ...e.R.top.filter(r => (e.used[r.code] || 0) > 0).map(r => [r.name, e.used[r.code]]), ...(e.zakat ? [['Zakat', e.zakat]] : []), ['PCB', e.pcb]];
  openSheet(l, { title: 'e-Filing · ' + y, body: () => html`<div class="txf" data-t="txFiling">${lines.map(([t, v]) => html`<div class="ck">${t}<span style=${`color:${K.text};font-weight:600`}>${n2(v)}</span><span class="cp" onClick=${() => copy(n2(v).replace(/,/g, ''), t)}>COPY</span></div>`)}</div>` });
}
function openFinalise(l, y) {
  const filed = E.isFiled(y);
  const fin = () => { if (!canWrite(y)) return; const e = E.estimate(y); closeSheet(l); askPassword(l, 'finalise YA ' + y, () => tsave({ up: { VT_Years: [E.yearRowOut(y, { VyStatus: 'filed', VyFiledOn: Today(), VyResult: e.result })] } }, 'YA ' + y + ' finalised', (e.result >= 0 ? 'Refund ' : 'To pay ') + n2(Math.abs(e.result)))); };
  const reopen = () => { closeSheet(l); askPassword(l, 'reopen YA ' + y, () => tsave({ up: { VT_Years: [E.yearRowOut(y, { VyStatus: '' })] } }, 'YA ' + y + ' reopened', '')); };
  const rcpt = () => { if (canWrite(y)) tsave({ up: { VT_Years: [E.yearRowOut(y, { VyRcptDone: !E.yearRowOut(y, {}).VyRcptDone })] } }, 'YA ' + y + ' receipts', ''); };
  const Ck = (on, t, s, click, id) => html`<div class="ck" onClick=${click} style=${click ? 'cursor:pointer' : ''} data-t=${id}><i class=${on ? 'on' : ''}></i>${t}<span>${s}</span></div>`;
  openSheet(l, { title: (filed ? 'Filed · ' : 'Finalise · ') + y, saveLabel: filed ? 'Reopen' : 'Finalise', onSave: () => { if (filed) return reopen(); if (!E.readiness(y).ok) return Notify('Not ready yet.', 'error'); fin(); }, body: () => {
    const rd = E.readiness(y), yr = rd.yr, e = E.estimate(y);
    return html`<div class="txf" data-t="txFinal">
      ${Ck(rd.yearOver, 'Year over', '31 Dec ' + y)}
      ${Ck(rd.lastIn, 'Payslips', rd.e.n + ' of ' + rd.e.months.length)}
      ${Ck(yr.VyEaDone, 'Form EA', yr.VyEaDone ? n0(yr.VyEaInc) : '—', filed ? null : () => { closeSheet(l); openEA(l, y); }, 'txFinEa')}
      ${Ck(yr.VyRcptDone, 'Last receipts in', yr.VyRcptDone ? 'Done' : 'Tap', filed ? null : rcpt, 'txFinRc')}
      <div class="ck" style="border:0;margin-top:6px"><b>${(filed ? yr.VyResult : e.result) >= 0 ? 'Refund' : 'To pay'}</b><span style=${`color:${K.or};font-weight:700;font-size:15px`} data-t="txFinRes">RM ${n2(Math.abs(filed ? yr.VyResult : e.result))}</span></div></div>`;
  } });
}
export const scrTxSettings = {
  view(l) {
    const y = ya(), R = E.rules(y), filed = E.isFiled(y), yr = E.yearRowOut(y, {}), rd = E.readiness(y), cur = Year(Today());
    const list = [...new Set([...yrs(), cur + 1])].sort((a, b) => a - b);
    const pick = ['self', 'med', 'lifestyle'].map(c => R.reliefs.find(r => r.code === c)).filter(Boolean);
    const bandsTxt = R.bands.length ? R.bands[0].rate + '–' + R.bands[R.bands.length - 1].rate + '%' : '—';
    return Page(l, 2, 'txSettings', html`
      ${Years(list)}
      <div class="cap">Limits</div>
      <div class="cd fl" data-t="txLimits">${pick.map(r => LimRow(l, y, r, filed))}<div class="st tap" onClick=${() => sub('scrTxLimits')} data-t="txAllLimits"><span>All ${R.reliefs.length} reliefs</span><div><em>›</em></div></div></div>
      <div class="cap">Year</div>
      <div class="cd fl" data-t="txYearCard">
        <div class="st tap" onClick=${() => openBands(l, y)} data-t="txBands"><span>Tax bands</span><div><b>${bandsTxt}</b><em>›</em></div></div>
        <div class="st tap" onClick=${() => openEA(l, y)} data-t="txEa"><span>Form EA</span><div>${yr.VyEaDone ? html`<b>${n0(yr.VyEaInc)}</b>` : html`<b class="mu">Not yet</b>`}<em>›</em></div></div>
        <div class="st tap" onClick=${() => openFiling(l, y)} data-t="txFilingRow"><span>e-Filing numbers</span><div><em>›</em></div></div>
        <div class="st tap" onClick=${() => openFinalise(l, y)} data-t="txFinalise"><span>${filed ? 'Filed' : 'Finalise'} YA ${y}</span><div><b class=${filed || rd.ok ? '' : 'mu'}>${filed ? ddm(yr.VyFiledOn) : rd.ok ? 'Ready' : rd.yearOver ? 'Not yet' : 'From Jan'}</b><em>›</em></div></div></div>`);
  }
};
function LimRow(l, y, r, filed, isSub) {
  return html`<div class=${'st' + (isSub ? ' sub' : '')} data-t=${'txLim-' + r.code}><span>${r.name}${r.was !== null ? html`<span class="was">WAS ${n0(r.was)}</span>` : null}</span><div><b>${n0(r.limit)}${r.src === 'count' ? html`<span style=${`color:${K.sub};font-weight:500;font-size:11px`}> each</span>` : null}</b>${filed ? null : html`<span class="pen" onClick=${() => openLimit(l, y, r.code)} data-t=${'txLimEdit-' + r.code}>${ic('edit', K.or, 13)}</span>`}</div></div>`;
}
export const scrTxLimits = {
  view(l) {
    const y = ya(), R = E.rules(y), filed = E.isFiled(y);
    return Page(l, 2, 'txLimitsAll', html`
      <span class="bk" onClick=${back('scrTxSettings')} data-t="txBack">${ic('back', K.or, 14)}Settings</span>
      <div class="cap" style="margin-top:4px;color:${K.text}">Limits · YA ${y}</div>
      <div data-t="txLimList">${groupsOf(R).map(([name, list]) => html`<div class="cap">${name}</div><div class="cd fl">${list.map(r => [LimRow(l, y, r, filed), ...R.subs(r.code).map(s => LimRow(l, y, s, filed, 1))])}</div>`)}</div>
      ${filed ? null : html`<button class="btn" onClick=${() => openAddRelief(l, y)} data-t="txAddRelief">Add relief</button>`}`);
  }
};
