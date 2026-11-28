// MansWell · Vault · Tax engine. Malaysian resident employee tax, one year of assessment (YA) at a time.
// Reads Pocket's payslips (never writes them). Its own tabs: VT_TaxRules (limits and bands per YA),
// VT_Receipts (relief receipts) and VT_Years (Form EA figures and the filed / locked state).
// A payslip counts in the YA of the day it was paid (receipt basis, the same as Form EA): with a 28th pay day,
// YA 2026 = the payslips paid 28 Jan 2026 … 28 Dec 2026 (Pocket months Feb 2026 … Jan 2027).
import { DB, DBREV, PSTART, PEND, Today, Year, round2, fmtD, addDays } from '../core.js';
import { psMonths, payslips, kY, kM } from '../payslip-data.js';

/* ───── defaults (LHDN, YA 2025 / 2026). Every year can be changed in Vault › Reliefs & limits or in VT_TaxRules. ───── */
// [code, name, limit, parent, note, source]  source: auto = everyone, pay = from payslips, '' = receipts
export const DEF_RELIEFS = [
  ['self', 'Individual', 9000, '', 'Automatic · everyone', 'auto'],
  ['epf', 'EPF', 4000, '', 'From payslips', 'pay'],
  ['life', 'Life insurance & takaful', 3000, '', 'Premiums you paid', ''],
  ['socso', 'SOCSO & EIS', 350, '', 'From payslips', 'pay'],
  ['med', 'Medical · self & family', 10000, '', 'Serious illness, fertility, treatment', ''],
  ['med_chk', 'Check-up, screening & mental health', 1000, 'med', 'Inside medical', ''],
  ['med_vac', 'Vaccination', 1000, 'med', 'Inside medical', ''],
  ['med_den', 'Dental', 1000, 'med', 'Inside medical', ''],
  ['parents', 'Parents · medical & care', 8000, '', 'Treatment, care, check-ups', ''],
  ['edumed', 'Education & medical insurance', 4000, '', 'Premiums you paid', ''],
  ['lifestyle', 'Lifestyle', 2500, '', 'Books, phone, computer, internet, courses', ''],
  ['sports', 'Sports', 1000, '', 'Equipment, gym, entry fees, training', ''],
  ['entry', 'Entrance fees · attractions', 1000, '', 'Tourist spots, museums, arts', ''],
  ['edu', 'Self-education', 7000, '', 'Degree, masters, recognised courses', ''],
  ['edu_up', 'Upskilling courses', 2000, 'edu', 'Inside self-education', ''],
  ['prs', 'PRS & deferred annuity', 3000, '', '', ''],
  ['sspn', 'SSPN savings', 8000, '', 'Net deposits in the year', ''],
  ['childcare', 'Childcare & kindergarten', 3000, '', 'Child up to 12', ''],
  ['house', 'First home loan interest', 7000, '', '', ''],
  ['ev', 'EV charging & food waste machine', 2500, '', '', '']
];
// [from (chargeable income), rate %]
export const DEF_BANDS = [[0, 0], [5000, 1], [20000, 3], [35000, 6], [50000, 11], [70000, 19], [100000, 25], [400000, 26], [600000, 28], [2000000, 30]];
export const DEF_REBATE = { amt: 400, upTo: 35000 };

/* ───── keys and rows ───── */
export const ruleKey = (ya, code) => ya + '|' + code;
export const bandCode = from => 'band:' + from;
const rowsYA = ya => (DB.vtRules || []).filter(r => Number(r.RuYA) === ya);
/** The YA whose rows a year uses: its own, else the nearest earlier year that has rows, else the defaults (0). */
export function rulesSource(ya) {
  if (rowsYA(ya).length) return ya;
  const ys = [...new Set((DB.vtRules || []).map(r => Number(r.RuYA)))].filter(y => y < ya).sort((a, b) => b - a);
  return ys.length ? ys[0] : 0;
}
function defaultRows(ya) {
  const out = DEF_RELIEFS.map(([c, n, lim, par, note, src], i) => ({ RuKey: ruleKey(ya, c), RuYA: ya, RuCode: c, RuKind: 'relief', RuName: n, RuLimit: lim, RuParent: par, RuNote: note, RuSrc: src, RuSeq: i + 1, RuFrom: 0, RuRate: 0 }));
  DEF_BANDS.forEach(([f, r], i) => out.push({ RuKey: ruleKey(ya, bandCode(f)), RuYA: ya, RuCode: bandCode(f), RuKind: 'band', RuName: '', RuLimit: 0, RuParent: '', RuNote: '', RuSrc: '', RuSeq: i + 1, RuFrom: f, RuRate: r }));
  out.push({ RuKey: ruleKey(ya, 'rebate'), RuYA: ya, RuCode: 'rebate', RuKind: 'rebate', RuName: 'Personal rebate', RuLimit: DEF_REBATE.amt, RuParent: '', RuNote: '', RuSrc: '', RuSeq: 1, RuFrom: DEF_REBATE.upTo, RuRate: 0 });
  return out;
}
/** Every rule row a year uses, as rows keyed for that year (copied from the source year when it has none of its own). */
export function ruleRows(ya) {
  const src = rulesSource(ya);
  const rows = src ? rowsYA(src) : defaultRows(ya);
  return rows.map(r => ({ ...r, RuYA: ya, RuKey: ruleKey(ya, r.RuCode) }));
}
/** The rules of a year: reliefs (top level with their sub-limits), bands and rebate. */
export function rules(ya) {
  const rows = ruleRows(ya), src = rulesSource(ya);
  const rel = rows.filter(r => r.RuKind === 'relief' && !r.RuOff).sort((a, b) => (a.RuSeq || 0) - (b.RuSeq || 0))
    .map(r => ({ code: r.RuCode, name: r.RuName || r.RuCode, limit: Number(r.RuLimit) || 0, parent: r.RuParent || '', note: r.RuNote || '', src: r.RuSrc || '', seq: r.RuSeq || 0 }));
  let bands = rows.filter(r => r.RuKind === 'band').map(r => ({ code: r.RuCode, from: Number(r.RuFrom) || 0, rate: Number(r.RuRate) || 0 })).sort((a, b) => a.from - b.from);
  if (!bands.length) bands = DEF_BANDS.map(([from, rate]) => ({ code: bandCode(from), from, rate }));
  const rb = rows.find(r => r.RuKind === 'rebate');
  const prev = ya > 2000 ? ruleRows(ya - 1) : [];
  const was = code => { const p = prev.find(r => r.RuCode === code); return p ? Number(p.RuLimit) || 0 : null; };
  rel.forEach(r => { const w = was(r.code); r.was = w !== null && w !== r.limit ? w : null; r.isNew = prev.length > 0 && w === null; });
  return { ya, own: src === ya, src, reliefs: rel, top: rel.filter(r => !r.parent), subs: p => rel.filter(r => r.parent === p), bands, rebate: { amt: rb ? Number(rb.RuLimit) || 0 : DEF_REBATE.amt, upTo: rb ? Number(rb.RuFrom) || 0 : DEF_REBATE.upTo } };
}
export const reliefOf = (ya, code) => rules(ya).reliefs.find(r => r.code === code) || null;

/* ───── tax on chargeable income ───── */
export function taxOn(ci, bands) {
  let tax = 0; const steps = [];
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i], top = i + 1 < bands.length ? bands[i + 1].from : Infinity;
    if (ci <= b.from) break;
    const part = Math.min(ci, top) - b.from, t = part * b.rate / 100;
    tax += t; steps.push({ from: b.from, to: Math.min(ci, top), part, rate: b.rate, tax: t });
  }
  return { tax: round2(tax), steps };
}
/** Tax for the whole of each band (the "tax at top" column). */
export function bandTable(bands) {
  let acc = 0;
  return bands.map((b, i) => { const top = i + 1 < bands.length ? bands[i + 1].from : null; if (top !== null) acc += (top - b.from) * b.rate / 100; return { ...b, to: top, cum: top === null ? null : round2(acc) }; });
}

/* ───── payslips by YA ───── */
/** The day a payslip was paid: its Salary transaction, else the first day of its Pocket month. */
const paidOn = p => (p.txn && p.txn.TxDate) || PSTART(kY(p.k), kM(p.k));
let memo = { rev: null, slips: null };
function allSlips() {
  const rev = DBREV + ':' + (DB.payslips || []).length;
  if (memo.rev === rev) return memo.slips;
  const out = psMonths().flatMap(payslips).map(p => ({ k: p.k, s: p.s, paid: paidOn(p), linked: !!p.txn, matched: p.matched, employer: p.employer, txn: p.txn,
    gross: p.gross, epf: p.kwspYou, socso: round2(p.socso + p.eis), pcb: p.pcb, zakat: p.zakat, net: p.net, p }))
    .sort((a, b) => (a.paid < b.paid ? -1 : a.paid > b.paid ? 1 : a.k - b.k || a.s - b.s));
  memo = { rev, slips: out };
  return out;
}
export const slipsOf = ya => allSlips().filter(s => Year(s.paid) === ya);
/** The Pocket months whose pay day falls in the YA (normally 12). */
export function monthsOf(ya) {
  const out = [];
  for (let y = ya - 1; y <= ya + 1; y++) for (let m = 1; m <= 12; m++) { const st = PSTART(y, m); if (Year(st) === ya) out.push({ k: y * 100 + m, start: st, end: PEND(y, m) }); }
  return out;
}
/** Years to show: every YA with payslips, receipts, rules or a year row, plus this year. */
export function years() {
  const s = new Set([Year(Today())]);
  allSlips().forEach(x => s.add(Year(x.paid)));
  (DB.vtReceipts || []).forEach(r => r.VrDate && s.add(Year(r.VrDate)));
  (DB.vtYears || []).forEach(r => s.add(Number(r.VyYA)));
  return [...s].filter(Boolean).sort((a, b) => a - b);
}

/* ───── year rows (EA, filed) ───── */
export const yearRow = ya => (DB.vtYears || []).find(r => Number(r.VyYA) === ya) || null;
export const isFiled = ya => { const r = yearRow(ya); return !!(r && r.VyStatus === 'filed'); };
export function yearRowOut(ya, over) {
  const r = yearRow(ya) || {};
  return { VyKey: String(ya), VyYA: ya, VyStatus: r.VyStatus || '', VyEaInc: Number(r.VyEaInc) || 0, VyEaPcb: Number(r.VyEaPcb) || 0, VyEaZakat: Number(r.VyEaZakat) || 0, VyEaDone: !!r.VyEaDone, VyRcptDone: !!r.VyRcptDone, VyFiledOn: r.VyFiledOn || '', VyResult: Number(r.VyResult) || 0, VyNote: r.VyNote || '', ...over };
}

/* ───── receipts ───── */
export const receiptsOf = (ya, code) => (DB.vtReceipts || []).filter(r => r.VrDate && Year(r.VrDate) === ya && (!code || r.VrRelief === code)).sort((a, b) => (a.VrDate < b.VrDate ? 1 : a.VrDate > b.VrDate ? -1 : 0));

/* ───── the estimate ───── */
/**
 * The tax for a YA.
 *  o.upTo   only payslips paid and receipts dated on or before this day
 *  o.project  fill the months still to come with the latest payslip (default: on for a year still open)
 *  o.without  leave one relief out (to see what it is worth)
 *  o.extra    { code: amount } added as if spent (the planner)
 *  o.lim      { code: limit } try other limits (the limits screen shows the effect before saving)
 */
function withLimits(R, lim) {
  if (!lim) return R;
  const rel = R.reliefs.map(r => (r.code in lim ? { ...r, limit: Number(lim[r.code]) || 0 } : r));
  return { ...R, reliefs: rel, top: rel.filter(r => !r.parent), subs: p => rel.filter(r => r.parent === p) };
}
export function estimate(ya, o = {}) {
  const R = withLimits(rules(ya), o.lim), upTo = o.upTo || '9999-12-31', yr = yearRow(ya), filed = isFiled(ya);
  const slips = slipsOf(ya).filter(s => s.paid <= upTo);
  const months = monthsOf(ya), have = new Set(slips.map(s => s.k));
  const last = slips[slips.length - 1] || null;
  const proj = o.project !== undefined ? o.project : !filed;
  const lastPaid = last ? last.paid : '';
  const ahead = proj && last ? months.filter(m => !have.has(m.k) && m.start > lastPaid) : [];
  const S = f => round2(slips.reduce((t, s) => t + (Number(s[f]) || 0), 0)) + (last ? round2(ahead.length * (Number(last[f]) || 0)) : 0);
  const ea = yr && yr.VyEaDone && Number(yr.VyEaInc) > 0 && !o.upTo && !o.noEa;
  const income = ea ? round2(Number(yr.VyEaInc)) : S('gross');
  const pcb = ea && Number(yr.VyEaPcb) > 0 ? round2(Number(yr.VyEaPcb)) : S('pcb');
  const zakat = ea && Number(yr.VyEaZakat) > 0 ? round2(Number(yr.VyEaZakat)) : S('zakat');
  const pay = { epf: S('epf'), socso: S('socso') };
  // reliefs: receipts per code (capped by their own limit), sub-limits roll into their parent
  const rc = {}; receiptsOf(ya).filter(r => r.VrDate <= upTo).forEach(r => { rc[r.VrRelief] = round2((rc[r.VrRelief] || 0) + (Number(r.VrAmt) || 0)); });
  Object.entries(o.extra || {}).forEach(([c, v]) => { rc[c] = round2((rc[c] || 0) + (Number(v) || 0)); });
  const used = {}, raw = {};
  R.reliefs.forEach(r => {
    const base = r.src === 'auto' ? r.limit : r.src === 'pay' ? (pay[r.code] || 0) + (rc[r.code] || 0) : (rc[r.code] || 0);
    raw[r.code] = base;
  });
  R.reliefs.filter(r => r.parent).forEach(r => { used[r.code] = Math.min(raw[r.code], r.limit); });
  R.top.forEach(r => { const inner = R.subs(r.code).reduce((t, s) => t + used[s.code], 0); used[r.code] = round2(Math.min(r.limit, raw[r.code] + inner)); });
  if (o.without) { used[o.without] = 0; R.subs(o.without).forEach(s => { used[s.code] = 0; }); }
  const relief = round2(R.top.reduce((t, r) => t + (used[r.code] || 0), 0));
  const ci = Math.max(0, Math.floor(income - relief)); // LHDN rounds chargeable income down to the ringgit
  const tb = taxOn(ci, R.bands);
  const rebate = ci <= R.rebate.upTo && ci > 0 ? Math.min(R.rebate.amt, tb.tax) : 0;
  const zak = Math.min(zakat, Math.max(0, tb.tax - rebate));
  const tax = round2(Math.max(0, tb.tax - rebate - zak));
  const band = tb.steps.length ? tb.steps[tb.steps.length - 1].rate : 0;
  const n = slips.length, nAll = n + ahead.length;
  return { ya, R, slips, ahead, months, last, income, pay, pcb, zakat: zak, zakatPaid: zakat, rc, raw, used, relief, ci, gross: tb.tax, steps: tb.steps, rebate, tax, band,
    result: round2(pcb - tax), // > 0 refund, < 0 to pay
    fair: nAll ? round2(tax / Math.max(nAll, 12)) : 0, n, nAll, ea: !!ea, filed, receipts: receiptsOf(ya).filter(r => r.VrDate <= upTo).length };
}
/** What one relief is worth: how much more tax there would be without it. */
export const worth = (ya, code) => round2(estimate(ya, { without: code }).tax - estimate(ya).tax);
/** The estimate after each payslip of the year (the "year so far" line). */
export function trail(ya) {
  return slipsOf(ya).map(s => { const e = estimate(ya, { upTo: s.paid, project: true }); return { s, result: e.result, tax: e.tax }; });
}
/** One payslip in the year: the estimate before and after it, and the receipts dated since the payslip before. */
export function slipView(ya, k, sNo) {
  const list = slipsOf(ya), i = list.findIndex(x => x.k === k && x.s === sNo); if (i < 0) return null;
  const s = list[i], prev = list[i - 1] || null;
  const after = estimate(ya, { upTo: s.paid, project: true });
  const before = prev ? estimate(ya, { upTo: prev.paid, project: true }) : null;
  const from = prev ? addDays(prev.paid, 1) : ya + '-01-01';
  const rcpts = receiptsOf(ya).filter(r => r.VrDate >= from && r.VrDate <= s.paid);
  return { s, i, prev, after, before, rcpts, from };
}
/** Filing dates for a YA (they fall in the following year). */
export function deadlines(ya) {
  const y = ya + 1;
  return [{ d: y + '-02-28', t: 'Form EA', s: 'From your employer' }, { d: y + '-03-01', t: 'e-Filing opens', s: 'MyTax' }, { d: y + '-04-30', t: 'BE due', s: 'Form BE' }, { d: y + '-05-15', t: 'e-Filing last', s: 'Grace period' }];
}
/** Is the year ready to finalise: no payslip still to come, Form EA in, last receipts done. */
export function readiness(ya) {
  const e = estimate(ya, { project: true }), yr = yearRowOut(ya, {}), today = Today();
  const months = monthsOf(ya), have = new Set(e.slips.map(s => s.k));
  const missing = months.filter(m => !have.has(m.k));
  const lastM = months[months.length - 1] || null;
  const lastIn = !lastM || have.has(lastM.k);
  const yearOver = today > ya + '-12-31';
  return { e, yr, missing, lastM, lastIn, yearOver, eaDone: yr.VyEaDone, rcptDone: yr.VyRcptDone, ok: yearOver && yr.VyEaDone && yr.VyRcptDone };
}
export const fmtMon = k => fmtD(kY(k) + '-' + String(kM(k)).padStart(2, '0') + '-01', 'mmm yyyy');
export { kY, kM };
