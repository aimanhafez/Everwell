// MansWell · Vault · Tax. Year of assessment by year: the live estimate, month by month, one payslip, the year so far,
// reliefs and receipts, how it is worked out, closing the year, and the limits each year keeps.
// Reads Pocket's payslips only; writes VT_TaxRules, VT_Receipts and VT_Years. Colours come from the app theme.
import { html, K, DB, NAV, Navigate, Back, rerender, save, guard, Notify, n0, n2, fmtD, Today, Year, api, round2 } from '../core.js';
import { askPassword, PasswordDialog } from '../shared.js';
import { look } from '../screens/dreamer.js';
import { prepare } from '../passport/photos.js';
import * as E from './engine.js';

/* ───── state ───── */
export const V = { ya: null, k: 0, s: 1, code: '', sheet: null, pwd: null, view: null, lya: null };
const ya = () => { if (!V.ya) { const ys = E.years(), t = Year(Today()); V.ya = ys.includes(t) ? t : ys[ys.length - 1] || t; } return V.ya; };
const go = scr => Navigate(scr);
const goMain = () => { NAV.stack = []; Navigate('scrDreamer'); };
const back = () => { if (NAV.stack.length > 1) Back(); else goMain(); };

/* ───── icons ───── */
const IC = {
  back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>', cam: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  trend: '<path d="M3 17l5-5 4 3 8-9"/><path d="M15 6h5v5"/>', leaf: '<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15"/><path d="M5 19l8-8"/>', sum: '<path d="M18 5H6l6 7-6 7h12"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', slider: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>'
};
const ic = (n, c, s = 16, w = 1.8) => html`<span class="vic" style=${`width:${s}px;height:${s}px`} dangerouslySetInnerHTML=${{ __html: `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>` }}></span>`;

/* ───── money ───── */
const M0 = v => n0(Math.abs(v)), M2 = v => n2(Math.abs(v));
const sgn = v => (v > 0.004 ? '+' : v < -0.004 ? '−' : '');
const ddm = d => fmtD(d, 'dd mmm'), ddmy = d => fmtD(d, 'dd mmm yyyy');
const monOf = (k, y) => { const s = fmtD(E.kY(k) + '-' + String(E.kM(k)).padStart(2, '0') + '-01', 'mmm'); return E.kY(k) === y ? s : s + ' ’' + String(E.kY(k)).slice(2); };
const num = t => { const v = Number(String(t ?? '').replace(/[, ]/g, '')); return isFinite(v) ? v : 0; };
const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ───── styles (from the theme: the main page's look + Pocket's status colours) ───── */
const mix = (c, a) => `color-mix(in srgb,${c} ${Math.round(a * 100)}%,transparent)`;
function css(L) {
  const card = L.dark ? 'linear-gradient(165deg,rgba(255,255,255,.09),rgba(255,255,255,.03))' : 'rgba(255,255,255,.84)';
  const line = mix(L.tx, L.dark ? .12 : .1), mu = mix(L.tx, .4);
  const hero = L.dark ? `radial-gradient(90% 70% at 100% 0%,${mix(L.acc, .35)},transparent 60%),linear-gradient(150deg,rgba(255,255,255,.13),rgba(255,255,255,.04))`
    : `radial-gradient(90% 70% at 100% 0%,${mix(L.acc, .45)},transparent 60%),linear-gradient(150deg,color-mix(in srgb,${L.tx} 92%,#000),color-mix(in srgb,${L.acc} 62%,${L.tx}))`;
  return `
.vt{position:absolute;inset:0;color:${L.tx};${L.style};font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.vt *{box-sizing:border-box}
.vt .vz{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;padding-bottom:calc(60px + env(safe-area-inset-bottom,0px))}
.vt .vic{display:inline-grid;place-items:center;line-height:0;flex:none}
.vt .k{font-size:9px;letter-spacing:2.2px;font-weight:700;text-transform:uppercase}
.vt .hd{display:flex;justify-content:space-between;align-items:center;padding:14px 18px 0;gap:8px}
.vt .hd .k{color:${L.sub};text-align:center;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vt .ci{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;cursor:pointer;background:${L.chip};box-shadow:inset 0 0 0 1px ${L.chipLine};flex:none}
.vt .ci.ph{visibility:hidden}
.vt .ttl{padding:14px 22px 0}.vt .ttl .k{color:${L.acc}}
.vt h1{margin:6px 0 0;font:400 31px/1.1 Georgia,'Times New Roman',serif;letter-spacing:-.3px}.vt h1 i{color:${L.acc};font-style:normal}
.vt .it{font:italic 12.5px/1.45 Georgia,serif;color:${L.sub};margin-top:7px}
.vt .yrs{display:flex;gap:18px;align-items:baseline;margin:14px 22px 0;overflow-x:auto;scrollbar-width:none}.vt .yrs::-webkit-scrollbar{display:none}
.vt .yrs span{font:400 16px Georgia,serif;color:${mu};cursor:pointer;white-space:nowrap}.vt .yrs span.on{font-size:24px;color:${L.tx}}
.vt .yrs .st{margin-left:auto;font:700 8px -apple-system,sans-serif;letter-spacing:1.6px;color:${L.gold};cursor:default}
.vt .card{margin:12px 16px 0;border-radius:22px;background:${card};box-shadow:inset 0 0 0 1px ${line},0 10px 26px rgba(0,0,0,${L.dark ? .25 : .05});padding:14px 16px;position:relative}
.vt .card.flush{padding:2px 16px}
.vt .hero{margin:12px 16px 0;border-radius:24px;padding:18px 20px 20px;color:#fff;background:${hero};box-shadow:inset 0 0 0 1px ${L.dark ? L.goldLine : 'transparent'},0 16px 32px rgba(0,0,0,${L.dark ? .35 : .18})}
.vt .hero .k{opacity:.8}.vt .hero .v{font:400 42px/1 Georgia,serif;margin-top:8px;letter-spacing:-.5px}.vt .hero .v small{font-size:17px;opacity:.75;margin-right:6px}
.vt .hero .s{font:italic 12.5px Georgia,serif;opacity:.85;margin-top:6px}
.vt .hero .row{display:grid;grid-template-columns:repeat(3,1fr);margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.2)}
.vt .hero .row div{font-size:8px;letter-spacing:1.4px;font-weight:700;opacity:.85}.vt .hero .row b{display:block;font:400 15px Georgia,serif;letter-spacing:0;margin-top:3px;opacity:1}
.vt .ledg{margin:12px 22px 0}.vt .ledg>div{display:flex;align-items:baseline;gap:8px;padding:6px 0;font-size:12.5px}
.vt .ledg>div:after{content:"";order:2;flex:1;border-bottom:1px dotted ${mu};transform:translateY(-3px)}
.vt .ledg span:first-child{order:1;color:${L.sub}}.vt .ledg span:last-child{order:3;font:400 14.5px Georgia,serif;white-space:nowrap}
.vt .ledg .src{order:1;font-size:7.5px;font-weight:800;letter-spacing:1px;padding:2px 5px;border-radius:5px;background:${mix(L.acc, .12)};color:${L.acc};margin-left:2px}
.vt .ledg .b span:first-child{color:${L.tx};font-weight:600}
.vt .ledg .tot{border-top:1px solid ${L.tx};margin-top:4px;padding-top:9px}.vt .ledg .tot span:first-child,.vt .ledg .tot span:last-child{color:${L.acc};font-weight:700}.vt .ledg .tot span:last-child{font-size:17px;font-weight:400}
.vt .tiles{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:16px 16px 0}
.vt .tile{border-radius:18px;padding:13px 13px 12px;background:${card};box-shadow:inset 0 0 0 1px ${line};cursor:pointer;min-height:92px;display:flex;flex-direction:column;justify-content:space-between}
.vt .tile b{display:block;font:400 15.5px Georgia,serif;margin-top:10px}.vt .tile span{font-size:10.5px;color:${L.sub};margin-top:3px;display:block;line-height:1.3}
.vt .dl{display:flex;margin:12px 16px 0;gap:6px}.vt .dl div{flex:1;border-radius:14px;padding:9px 4px;background:${card};box-shadow:inset 0 0 0 1px ${line};text-align:center}
.vt .dl b{display:block;font:400 13.5px Georgia,serif}.vt .dl span{font-size:7.5px;letter-spacing:1px;font-weight:700;color:${L.sub};text-transform:uppercase;display:block;margin-top:3px;line-height:1.3}
.vt .dl div.on{box-shadow:inset 0 0 0 1.5px ${L.acc}}.vt .dl div.past{opacity:.5}
.vt .sec{display:flex;justify-content:space-between;align-items:baseline;margin:18px 22px 0}.vt .sec .k{color:${L.sub}}.vt .sec .a{font-size:11.5px;font-weight:700;color:${L.acc};cursor:pointer}
.vt .mini{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:12px 16px 0}.vt .mini div{border-radius:14px;padding:10px;background:${card};box-shadow:inset 0 0 0 1px ${line}}
.vt .mini span{display:block;font-size:7.5px;letter-spacing:1.2px;font-weight:800;color:${L.sub}}.vt .mini b{display:block;font:400 16px Georgia,serif;margin-top:3px}.vt .mini small{font-size:9.5px;color:${mu}}
.vt .mrow{display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid ${line};cursor:pointer}.vt .mrow:last-child{border:0}
.vt .mrow .d{width:54px;flex:none;white-space:nowrap}.vt .mrow .d b{display:block;font:400 14px Georgia,serif}.vt .mrow .d span{font-size:7.5px;color:${mu};font-weight:700;letter-spacing:.6px;text-transform:uppercase}
.vt .mrow .t{flex:1;min-width:0}.vt .mrow .t .l{display:flex;justify-content:space-between;font-size:11px;color:${L.sub};gap:6px}.vt .mrow .t .l b{font:400 13.5px Georgia,serif;color:${L.tx}}
.vt .mb{height:5px;border-radius:3px;background:${line};margin-top:5px;position:relative}.vt .mb i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:linear-gradient(90deg,${L.acc},${mix(L.acc, .55)})}.vt .mb u{position:absolute;top:-3px;bottom:-3px;width:1.5px;background:${L.gold}}
.vt .chip{font-size:7.5px;font-weight:800;letter-spacing:1px;padding:3px 6px;border-radius:6px;flex:none;text-transform:uppercase}
.vt .c-up{background:${mix(K.grn, .14)};color:${K.grn}}.vt .c-dn{background:${mix(K.red, .12)};color:${K.red}}.vt .c-gd{background:${mix(L.gold, .16)};color:${L.gold}}.vt .c-mu{background:${line};color:${L.sub}}
.vt .mrow.wait{opacity:.6;cursor:default}
.vt .dd{margin:4px 22px 0}.vt .dd>div{display:flex;justify-content:space-between;align-items:baseline;padding:8px 0;border-bottom:1px solid ${line};font-size:12.5px;gap:10px}
.vt .dd span:first-child{color:${L.sub}}.vt .dd b{font:400 14.5px Georgia,serif;white-space:nowrap}.vt .dd em{font-style:normal;font-size:8px;font-weight:800;letter-spacing:.8px;color:${L.gold};margin-left:6px;text-transform:uppercase}
.vt .dd .ac b{color:${L.acc}}
.vt .lk{display:inline-flex;gap:6px;align-items:center;font-size:10.5px;padding:5px 9px;border-radius:10px;background:${mix(L.acc, .1)};color:${L.acc};font-weight:600;margin-top:9px}
.vt .dark{margin:14px 16px 0;border-radius:22px;padding:16px 18px 18px;color:#fff;background:${hero}}
.vt .dark .k{opacity:.8}.vt .dark .big{display:flex;justify-content:space-between;align-items:baseline;margin-top:8px;gap:8px}.vt .dark .big b{font:400 30px Georgia,serif;white-space:nowrap}.vt .dark .big span{font-size:11px;opacity:.85;text-align:right}
.vt .dark .s{font-size:11px;opacity:.8;margin-top:6px}
.vt .dark .bar{height:4px;border-radius:2px;background:rgba(255,255,255,.2);margin-top:10px;overflow:hidden}.vt .dark .bar i{display:block;height:100%;background:rgba(255,255,255,.85)}
.vt .rl{padding:11px 0;border-bottom:1px solid ${line};cursor:pointer}.vt .rl:last-child{border:0}
.vt .rl .t{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.vt .rl .t span:first-child{font:400 15px Georgia,serif}.vt .rl .t span:last-child{font-size:11.5px;color:${L.sub};white-space:nowrap}
.vt .rl .bar{height:3px;border-radius:2px;background:${line};margin-top:7px;overflow:hidden}.vt .rl .bar i{display:block;height:100%;background:linear-gradient(90deg,${L.acc},${mix(L.acc, .55)})}.vt .rl .bar.full i{background:linear-gradient(90deg,${L.gold},${mix(L.gold, .6)})}
.vt .rl .m{display:flex;gap:6px;margin-top:5px;align-items:center;font-size:10px;color:${mu}}.vt .rl .m .r{margin-left:auto;font-weight:700;color:${L.sub}}.vt .rl .m .r.full{color:${L.gold}}
.vt .rl.sub{padding-left:14px}
.vt .sv{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid ${line}}.vt .sv:last-child{border:0}.vt .sv .t{flex:1;min-width:0}
.vt .sv b{display:block;font:400 15px Georgia,serif}.vt .sv .t span{font-size:10.5px;color:${L.sub}}.vt .sv .r{text-align:right}.vt .sv .r b{color:${K.grn};white-space:nowrap}.vt .sv .r span{font-size:7.5px;letter-spacing:1px;font-weight:800;color:${L.sub}}
.vt .sv.tap{cursor:pointer}.vt .sv .th{width:38px;height:38px;border-radius:9px;object-fit:cover;flex:none;background:${line}}
.vt .fin{display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-bottom:1px solid ${line}}.vt .fin:last-child{border:0}.vt .fin.tap{cursor:pointer}
.vt .fin .c{width:24px;height:24px;border-radius:50%;flex:none;display:grid;place-items:center;box-shadow:inset 0 0 0 1.5px ${mu}}.vt .fin .c.on{background:${K.grn};box-shadow:none}
.vt .fin b{display:block;font-size:13.5px;font-weight:600}.vt .fin span{font-size:11px;color:${L.sub};line-height:1.4}.vt .fin em{margin-left:auto;font-style:normal;font-size:11px;font-weight:700;color:${L.acc};white-space:nowrap;align-self:center}
.vt .btn{display:block;margin:18px 16px 0;height:50px;border-radius:25px;border:0;width:calc(100% - 32px);color:#fff;font:600 14.5px -apple-system,sans-serif;cursor:pointer;background:linear-gradient(135deg,${L.acc},color-mix(in srgb,${L.acc} 70%,${L.tx}));box-shadow:0 12px 26px ${L.glowSoft}}
.vt .btn:disabled{opacity:.42;cursor:default;box-shadow:none}
.vt .btn2{display:block;margin:10px 16px 0;height:44px;border-radius:22px;border:0;width:calc(100% - 32px);background:transparent;color:${L.tx};font:600 13.5px -apple-system,sans-serif;box-shadow:inset 0 0 0 1px ${L.chipLine};cursor:pointer}
.vt .note{font:italic 11.5px/1.5 Georgia,serif;color:${L.sub};margin:10px 22px 0}
.vt .empty{text-align:center;padding:22px 14px;font:italic 13px/1.5 Georgia,serif;color:${L.sub}}
.vt .tbl{margin:10px 16px 0;border-radius:18px;overflow:hidden;background:${card};box-shadow:inset 0 0 0 1px ${line}}
.vt .tbl>div{display:grid;grid-template-columns:1.6fr .6fr 1fr;padding:8px 14px;font-size:12px;border-bottom:1px solid ${line}}.vt .tbl>div:last-child{border:0}
.vt .tbl .h{font-size:7.5px;letter-spacing:1.4px;font-weight:800;color:${L.sub}}.vt .tbl span:nth-child(2),.vt .tbl span:nth-child(3){text-align:right}.vt .tbl .on{background:${mix(L.acc, .12)};font-weight:700;color:${L.acc}}
.vt .bandbar{display:flex;height:26px;border-radius:9px;overflow:hidden;margin:10px 16px 0}.vt .bandbar i{display:grid;place-items:center;font:700 8.5px -apple-system,sans-serif;color:#fff;font-style:normal}
.vt .you{position:relative;height:16px;margin:0 16px}.vt .you b{position:absolute;top:2px;transform:translateX(-50%);font-size:8.5px;font-weight:800;color:${L.acc};white-space:nowrap}
.vt .lr{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid ${line}}.vt .lr:last-child{border:0}
.vt .lr .t{flex:1;min-width:0}.vt .lr .t b{display:block;font:400 14.5px Georgia,serif}.vt .lr .t span{font-size:10px;color:${L.sub}}
.vt .lr .v{text-align:right;white-space:nowrap}.vt .lr .v b{display:block;font:400 15px Georgia,serif}.vt .lr .v span{font-size:7.5px;font-weight:800;letter-spacing:1px;color:${mu}}
.vt .lr .pen{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;box-shadow:inset 0 0 0 1px ${line};flex:none;cursor:pointer}
.vt .lr.sub{padding-left:14px}.vt .lr.chg{background:linear-gradient(90deg,${mix(L.acc, .1)},transparent);margin:0 -16px;padding-left:16px;padding-right:16px}
.vt .was{font:800 7px -apple-system,sans-serif;letter-spacing:1px;padding:2px 5px;border-radius:5px;background:${mix(L.gold, .16)};color:${L.gold};margin-left:6px;vertical-align:2px}
.vt .ybar{display:flex;gap:6px;margin:14px 16px 0}.vt .ybar span{flex:1;text-align:center;padding:9px 0;border-radius:12px;font:400 14px Georgia,serif;box-shadow:inset 0 0 0 1px ${line};background:${L.chip};cursor:pointer}
.vt .ybar span small{display:block;font:800 7px -apple-system,sans-serif;letter-spacing:1px;color:${mu};margin-top:2px;text-transform:uppercase}
.vt .ybar span.on{background:${L.tx};color:${L.dark ? '#000' : '#fff'};box-shadow:none}.vt .ybar span.on small{color:${mix(L.dark ? '#000' : '#fff', .7)}}
.vt .cp{font:800 8px -apple-system,sans-serif;letter-spacing:1px;padding:4px 7px;border-radius:7px;box-shadow:inset 0 0 0 1px ${mix(L.acc, .5)};color:${L.acc};cursor:pointer;margin-left:10px}
.vt .lgd{display:flex;gap:14px;margin-top:8px;font-size:9.5px;color:${L.sub}}.vt .lgd i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}
/* sheet */
.vsh{position:fixed;inset:0;z-index:60}.vsh .dim{position:absolute;inset:0;background:rgba(0,0,0,.5)}
.vsh .pnl{position:absolute;left:0;right:0;bottom:0;max-height:90%;overflow-y:auto;border-radius:28px 28px 0 0;padding:12px 22px calc(22px + env(safe-area-inset-bottom,0px));color:${L.tx};background:${L.dark ? '#141416' : '#FFFCFD'};${L.dark ? L.style : ''};box-shadow:0 -20px 50px rgba(0,0,0,.25)}
.vsh .grab{width:40px;height:4px;border-radius:2px;background:${line};margin:0 auto 14px}
.vsh .top{display:flex;justify-content:space-between;align-items:center}.vsh .top .k{color:${L.acc};font-size:9px;letter-spacing:2.2px;font-weight:700;text-transform:uppercase}.vsh .top span:last-child{font-size:13px;color:${L.sub};cursor:pointer;padding:4px}
.vsh .lab{font-size:8.5px;letter-spacing:1.8px;font-weight:800;color:${L.sub};margin:16px 0 6px;text-transform:uppercase}
.vsh input,.vsh select{width:100%;height:44px;border:0;outline:0;border-radius:12px;padding:0 13px;background:${L.dark ? 'rgba(255,255,255,.06)' : '#fff'};color:${L.tx};font:400 16px Georgia,serif;box-shadow:inset 0 0 0 1px ${line};-webkit-appearance:none;appearance:none}
.vsh input:focus,.vsh select:focus{box-shadow:inset 0 0 0 1.5px ${L.acc}}.vsh select option{color:#000}
.vsh .amt{display:flex;align-items:baseline;gap:8px;padding-bottom:8px;border-bottom:1.5px solid ${L.acc};margin-top:10px}.vsh .amt small{font:400 18px Georgia,serif;color:${L.sub}}
.vsh .amt input{height:auto;padding:0;box-shadow:none!important;background:none;font:400 40px/1.1 Georgia,serif;border-radius:0}
.vsh .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.vsh .cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}.vsh .cmp div{border-radius:14px;padding:10px 12px;box-shadow:inset 0 0 0 1px ${line}}.vsh .cmp span{display:block;font-size:7.5px;font-weight:800;letter-spacing:1.2px;color:${L.sub}}.vsh .cmp b{display:block;font:400 17px Georgia,serif;margin-top:3px}.vsh .cmp .lock b{color:${mu}}
.vsh .opt{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid ${line};cursor:pointer}.vsh .opt:last-child{border:0}.vsh .opt .rd{width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1.5px ${mu};flex:none;margin-top:1px}.vsh .opt .rd.on{box-shadow:inset 0 0 0 5px ${L.acc}}
.vsh .opt b{display:block;font-size:13px;font-weight:600}.vsh .opt span{font-size:10.5px;color:${L.sub}}
.vsh .eff{margin-top:12px;border-radius:14px;padding:11px 13px;background:${mix(K.grn, .1)};color:${K.grn};font-size:11.5px;line-height:1.5}.vsh .eff b{font:400 15px Georgia,serif}.vsh .eff.dn{background:${mix(K.red, .1)};color:${K.red}}
.vsh .go{display:block;width:100%;height:50px;border-radius:25px;border:0;margin-top:20px;color:#fff;font:600 14.5px -apple-system,sans-serif;cursor:pointer;background:linear-gradient(135deg,${L.acc},color-mix(in srgb,${L.acc} 70%,${L.tx}))}
.vsh .del{display:block;width:100%;height:44px;border-radius:22px;border:0;margin-top:10px;background:transparent;color:${K.red};font:600 13.5px -apple-system,sans-serif;box-shadow:inset 0 0 0 1px ${mix(K.red, .45)};cursor:pointer}
.vsh .ph{display:flex;gap:10px;align-items:center}.vsh .ph img{width:64px;height:64px;border-radius:12px;object-fit:cover}
.vsh .pb{display:inline-flex;gap:7px;align-items:center;height:40px;padding:0 14px;border-radius:20px;box-shadow:inset 0 0 0 1px ${L.chipLine};font-size:12.5px;font-weight:600;cursor:pointer;position:relative;overflow:hidden}
.vsh .pb input{position:absolute;inset:0;opacity:0;cursor:pointer;height:100%}
.vsh .hint{font-size:11px;color:${L.sub};margin-top:6px;line-height:1.45}
.vsh .brow{display:grid;grid-template-columns:1fr 80px;gap:8px;margin-top:6px}
.vview{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.92);display:grid;place-items:center}.vview img{max-width:100%;max-height:100%}.vview .x{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));right:16px;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.14);cursor:pointer}
`;
}

/* ───── chrome ───── */
function Shell(id, title, right, kids) {
  const L = look();
  return html`<div class="vt" data-t=${id}><style>${css(L)}</style>
    <div class="vz scroll">
      <div class="hd"><span class="ci" onClick=${back} data-t="vtBack" aria-label="Back">${ic('back', L.tx, 15)}</span><span class="k">${title}</span>${right || html`<span class="ci ph"></span>`}</div>
      ${kids}
    </div>
    ${Sheet(L)}${Viewer()}${PasswordDialog(V)}
  </div>`;
}
const Title = (k, h, it) => html`<div class="ttl">${k ? html`<div class="k">${k}</div>` : null}<h1>${h}<i>.</i></h1>${it ? html`<div class="it">${it}</div>` : null}</div>`;
const Sec = (t, a, on, id) => html`<div class="sec"><span class="k">${t}</span>${a ? html`<span class="a" onClick=${on} data-t=${id}>${a}</span>` : null}</div>`;
function Years(cur, set, extra) {
  const ys = [...new Set([...E.years(), ...(extra || [])])].sort((a, b) => a - b);
  const st = E.isFiled(cur) ? 'Filed' : cur < Year(Today()) ? 'To close' : cur === Year(Today()) ? 'Live estimate' : 'Next year';
  return html`<div class="yrs">${ys.map(y => html`<span class=${y === cur ? 'on' : ''} onClick=${() => set(y)} data-t=${'vtYear-' + y}>${y}</span>`)}<span class="st">${st}</span></div>`;
}

/* ───── writes ───── */
function canWrite(y) {
  if (!DB.vtOk) { Notify('Vault needs the MansWell 4.1 Apps Script to save. Paste the new Code.gs and Deploy › New version.', 'error'); return false; }
  if (y && E.isFiled(y)) { Notify('YA ' + y + ' is filed and locked. Reopen it in Close the year to change it.', 'error'); return false; }
  return true;
}
const vsave = (ch, action, detail) => guard(async () => { await save({ ...ch, log: [{ AuAction: 'Vault · ' + action, AuRef: 'VAULT', AuDetail: detail || '' }] }); });

/* ───── sheet ───── */
const openSheet = s => { V.sheet = s; rerender(); };
const closeSheet = () => { V.sheet = null; rerender(); };
function Sheet(L) {
  const s = V.sheet; if (!s) return null;
  return html`<div class="vsh" data-t="vtSheet"><div class="dim" onClick=${closeSheet}></div>
    <div class="pnl"><div class="grab"></div><div class="top"><span class="k">${s.title}</span><span onClick=${closeSheet} data-t="vtSheetClose">Close</span></div>
      ${s.body(L)}</div></div>`;
}
function Viewer() {
  if (!V.view) return null;
  return html`<div class="vview" data-t="vtViewer" onClick=${() => { V.view = null; rerender(); }}>${V.view === 'load' ? html`<div style="color:#fff;font:italic 14px Georgia,serif">Opening…</div>` : html`<img src=${V.view} alt="Receipt" />`}<span class="x">${ic('x', '#fff', 16)}</span></div>`;
}
async function openPhoto(r) {
  if (!r.VrFile) { if (r.VrThumb) { V.view = r.VrThumb; rerender(); } return; }
  V.view = r.VrThumb || 'load'; rerender();
  try { const d = await api('vtFile', { file: r.VrFile }, undefined, { quiet: true }); if (V.view) { V.view = d.data; rerender(); } }
  catch (e) { if (!r.VrThumb) { V.view = null; rerender(); } Notify("Couldn't open the full photo: " + e.message, 'error'); }
}

/* ───── receipts ───── */
function reliefOptions(y) {
  const R = E.rules(y), out = [];
  R.top.filter(r => r.src !== 'auto').forEach(r => { out.push([r.code, r.name]); R.subs(r.code).forEach(s => out.push([s.code, r.name.split(' ')[0] + ' › ' + s.name])); });
  return out;
}
export function openReceipt(r, code) {
  const y0 = r ? Year(r.VrDate) : ya();
  if (!canWrite(y0)) return;
  const today = Today(), def = Year(today) === y0 ? today : y0 + '-12-31';
  const f = { id: r ? r.VrId : newId('VR'), date: r ? r.VrDate : def, code: r ? r.VrRelief : code || ((E.rules(y0).top.find(x => !x.src) || {}).code || (reliefOptions(y0)[0] || [''])[0]), what: r ? r.VrWhat : '', amt: r ? String(r.VrAmt) : '', note: r ? r.VrNote : '', file: r ? r.VrFile : '', thumb: r ? r.VrThumb : '', up: '' };
  const pick = async e => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    if (!navigator.onLine) { Notify('Photos need the internet to save to your Drive. Try again when you are online.', 'error'); return; }
    f.up = 'Saving photo…'; rerender();
    try { const p = await prepare(file); const d = await api('vtFileUp', { data: p.data, ya: Year(f.date || def), name: f.id }, undefined, { quiet: true }); f.file = d.file; f.thumb = p.thumb; }
    catch (err) { Notify("Couldn't save the photo: " + err.message, 'error'); }
    finally { f.up = ''; rerender(); }
  };
  const ok = () => {
    const amt = round2(num(f.amt));
    if (!f.date || !/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return Notify('Choose the date on the receipt.', 'error');
    if (!(amt > 0)) return Notify('Type the amount on the receipt.', 'error');
    if (!f.code) return Notify('Choose the relief it counts for.', 'error');
    const yy = Year(f.date); if (!canWrite(yy)) return;
    if (f.up) return Notify('Wait for the photo to finish saving.', 'error');
    const row = { VrId: f.id, VrYA: yy, VrDate: f.date, VrRelief: f.code, VrWhat: f.what.trim(), VrAmt: amt, VrFile: f.file, VrThumb: f.thumb, VrNote: f.note.trim(), VrAdded: r ? r.VrAdded : new Date().toISOString() };
    closeSheet(); vsave({ up: { VT_Receipts: [row] } }, r ? 'Receipt changed' : 'Receipt added', (E.reliefOf(yy, f.code) || {}).name + ' ' + n2(amt));
  };
  const del = () => { closeSheet(); if (f.file) api('vtFileDel', { file: f.file }, undefined, { quiet: true }).catch(() => {}); vsave({ del: { VT_Receipts: [r.VrId] } }, 'Receipt removed', r.VrWhat + ' ' + n2(r.VrAmt)); };
  openSheet({ title: r ? 'Receipt' : 'Add a receipt', body: L => html`<div data-t="vtRcptForm">
    <div class="amt"><small>RM</small><input inputmode="decimal" value=${f.amt} onInput=${e => { f.amt = e.target.value; }} data-t="vtRcAmt" aria-label="Amount" /></div>
    <div class="lab">Counts for</div><select value=${f.code} onChange=${e => { f.code = e.target.value; }} data-t="vtRcRelief">${reliefOptions(Year(f.date || def)).map(([c, n]) => html`<option value=${c}>${n}</option>`)}</select>
    <div class="two"><div><div class="lab">Date</div><input type="date" value=${f.date} onInput=${e => { f.date = e.target.value; }} data-t="vtRcDate" /></div>
      <div><div class="lab">What</div><input value=${f.what} onInput=${e => { f.what = e.target.value; }} data-t="vtRcWhat" /></div></div>
    <div class="lab">Photo</div>
    <div class="ph">${f.thumb ? html`<img src=${f.thumb} alt="" onClick=${() => openPhoto({ VrFile: f.file, VrThumb: f.thumb })} />` : null}
      <label class="pb">${ic('cam', L.tx, 15)}${f.up || (f.thumb ? 'Change' : 'Add a photo')}<input type="file" accept="image/*" onChange=${pick} data-t="vtRcPhoto" /></label>
      ${f.thumb ? html`<span class="pb" onClick=${() => { if (f.file) api('vtFileDel', { file: f.file }, undefined, { quiet: true }).catch(() => {}); f.file = ''; f.thumb = ''; rerender(); }} data-t="vtRcPhotoDel">Remove</span>` : null}</div>
    <div class="hint">Saved to your Google Drive in MansWell Vault › Tax YA ${Year(f.date || def)}. Keep receipts for 7 years.</div>
    <div class="lab">Note</div><input value=${f.note} onInput=${e => { f.note = e.target.value; }} data-t="vtRcNote" />
    <button class="go" onClick=${ok} data-t="vtRcSave">${r ? 'Save receipt' : 'Add receipt'}</button>
    ${r ? html`<button class="del" onClick=${del} data-t="vtRcDel">Remove receipt</button>` : null}
  </div>` });
}

/* ═════════════ I · Tax this year ═════════════ */
const resultWord = (e, full) => (e.filed ? (e.result >= 0 ? 'Refund · filed' : 'Paid · filed') : (e.result >= 0 ? 'Estimated refund' : 'Estimated to pay') + (full ? ' · full year' : ''));
export const scrVtTax = {
  view() {
    const y = ya(), e = E.estimate(y), L = look(), today = Today();
    const has = e.n > 0 || e.receipts > 0;
    const dls = E.deadlines(y), next = dls.find(d => d.d >= today);
    const rd = E.readiness(y);
    const claimed = e.R.top.filter(r => (e.used[r.code] || 0) > 0).length;
    const T = (id, icn, t, s, scr) => html`<div class="tile" onClick=${() => go(scr)} data-t=${'vtGo-' + id}>${ic(icn, L.acc, 18, 1.6)}<div><b>${t}</b><span>${s}</span></div></div>`;
    return Shell('vtTax', 'Vault · Tax', html`<span class="ci" onClick=${() => openReceipt(null)} data-t="vtAddRcpt" aria-label="Add a receipt">${ic('plus', L.tx, 16)}</span>`, html`
      ${Years(y, v => { V.ya = v; rerender(); })}
      ${has ? html`<div class="hero" data-t="vtHero"><div class="k">${resultWord(e, e.ahead.length > 0)}</div>
          <div class="v"><small>RM</small>${M2(e.result)}</div>
          <div class="s">${e.ea ? 'From Form EA' : 'From ' + e.n + ' payslip' + (e.n === 1 ? '' : 's') + (e.ahead.length ? ' + ' + e.ahead.length + ' expected' : '')} and ${e.receipts} receipt${e.receipts === 1 ? '' : 's'}</div>
          <div class="row"><div>TAX DUE<b>${n2(e.tax)}</b></div><div>PCB ${e.ahead.length ? 'BY YEAR END' : 'PAID'}<b>${n2(e.pcb)}</b></div><div>YOUR BAND<b>${e.band}%</b></div></div></div>
        <div class="ledg" data-t="vtLedger">
          <div><span>Employment income</span><span class="src">${e.ea ? 'FORM EA' : 'PAYSLIPS'}</span><span>${n2(e.income)}</span></div>
          <div><span>Less reliefs</span><span class="src">${claimed} ITEMS</span><span>(${n2(e.relief)})</span></div>
          <div class="b"><span>Chargeable income</span><span>${n2(e.ci)}</span></div>
          <div><span>Tax on chargeable income</span><span>${n2(e.gross)}</span></div>
          <div><span>Less rebates${e.zakat ? ' & zakat' : ''}</span><span>(${n2(e.rebate + e.zakat)})</span></div>
          <div><span>Less PCB${e.ahead.length ? ', to year end' : ' paid'}</span><span>(${n2(e.pcb)})</span></div>
          <div class="tot"><span>${e.result >= 0 ? 'Refund due' : 'Balance to pay'}</span><span data-t="vtResult">${n2(Math.abs(e.result))}</span></div></div>`
        : html`<div class="card"><div class="empty" data-t="vtEmpty">No payslips in YA ${y} yet. Payslips you enter in Pocket count here by the day they were paid, and receipts you add count for their date.</div></div>`}
      <div class="tiles">
        ${T('months', 'cal', 'Month by month', e.n + ' of ' + (e.months.length || 12) + ' payslips', 'scrVtMonths')}
        ${T('reliefs', 'leaf', 'Reliefs', 'RM ' + n0(e.relief) + ' claimed', 'scrVtReliefs')}
        ${T('trend', 'trend', 'Year so far', 'Refund or bill, payslip by payslip', 'scrVtTrend')}
        ${T('worked', 'sum', 'How it’s worked out', 'Your band and the sum', 'scrVtWorked')}
        ${T('close', 'check', e.filed ? 'Filed' : 'Close the year', e.filed ? 'Locked · ' + ddmy(E.yearRow(y).VyFiledOn) : rd.yearOver ? 'Ready to finalise' + (rd.ok ? '' : ' · ' + [!rd.eaDone && 'Form EA', !rd.rcptDone && 'receipts'].filter(Boolean).join(', ')) : 'From January ' + (y + 1), 'scrVtClose')}
        ${T('limits', 'slider', 'Reliefs & limits', 'Each year keeps its own', 'scrVtLimits')}
      </div>
      ${Sec('Filing YA ' + y)}
      <div class="dl">${dls.map(d => html`<div class=${d === next ? 'on' : d.d < today ? 'past' : ''}><b>${ddm(d.d)}</b><span>${d.t}</span></div>`)}</div>
      <div class="note">Estimates use the limits and rates kept for YA ${y}. They are a guide; LHDN’s figures are final.</div>`);
  }
};

/* ═════════════ II · Month by month ═════════════ */
export const scrVtMonths = {
  view() {
    const y = ya(), e = E.estimate(y), today = Today();
    const fair = e.fair, soFar = round2(e.slips.reduce((t, s) => t + s.pcb, 0)), fairSoFar = round2(fair * e.n), ahead = round2(soFar - fairSoFar);
    const days = e.slips.map(s => Number(s.paid.slice(8))), day = days.length ? days.sort((a, b) => days.filter(v => v === b).length - days.filter(v => v === a).length)[0] : 0;
    const max = Math.max(fair, ...e.slips.map(s => s.pcb), 1) * 1.1;
    const rows = e.months.flatMap(m => {
      const list = e.slips.filter(s => s.k === m.k);
      if (list.length) return list.map(s => {
        const d = s.pcb - fair, cls = Math.abs(d) < 0.5 ? ['On', 'c-gd'] : d > 0 ? ['Above', 'c-up'] : ['Below', 'c-dn'];
        return html`<div class="mrow" onClick=${() => { V.k = s.k; V.s = s.s; go('scrVtMonth'); }} data-t=${'vtM-' + s.k + (s.s > 1 ? '-' + s.s : '')}>
          <div class="d"><b>${monOf(s.k, y)}</b><span>${ddm(s.paid)}</span></div>
          <div class="t"><div class="l"><span>PCB · gross ${n0(s.gross)}</span><b>${n2(s.pcb)}</b></div><div class="mb"><i style=${`width:${Math.min(100, s.pcb / max * 100)}%`}></i><u style=${`left:${fair / max * 100}%`}></u></div></div>
          <span class=${'chip ' + cls[1]}>${cls[0]}</span></div>`;
      });
      const future = m.start > today || (e.last && m.start > e.last.paid);
      return [html`<div class="mrow wait" data-t=${'vtM-' + m.k}><div class="d"><b>${monOf(m.k, y)}</b><span>${ddm(m.start)}</span></div>
        <div class="t"><div class="l"><span>${future ? 'Expected' : 'No payslip in Pocket'}</span><b>${future && e.last ? '~' + n0(e.last.pcb) : '—'}</b></div><div class="mb"><i style="width:0"></i><u style=${`left:${fair / max * 100}%`}></u></div></div>
        <span class=${'chip ' + (future ? 'c-mu' : 'c-dn')}>${future ? 'Pending' : 'Missing'}</span></div>`];
    });
    return Shell('vtMonths', 'Tax · YA ' + y, null, html`
      ${Title(e.n + ' of ' + e.months.length + ' payslips' + (day ? ' · paid on the ' + day + (day === 1 || day === 21 || day === 31 ? 'st' : day === 2 || day === 22 ? 'nd' : day === 3 || day === 23 ? 'rd' : 'th') : ''), 'Month by month')}
      <div class="mini" data-t="vtMini"><div><span>PCB SO FAR</span><b>${n0(soFar)}</b><small>${e.n} month${e.n === 1 ? '' : 's'}</small></div><div><span>FAIR SHARE</span><b>${n0(fairSoFar)}</b><small>${n0(fair)} × ${e.n}</small></div>
        <div><span>${ahead >= 0 ? 'AHEAD BY' : 'BEHIND BY'}</span><b style=${`color:${ahead >= 0 ? K.grn : K.red}`}>${sgn(ahead)}${n0(Math.abs(ahead))}</b><small>so far</small></div></div>
      <div class="card flush" data-t="vtMonthList">${rows}</div>
      <div class="note">Fair share is the tax for the whole year (RM ${n2(e.tax)}) ÷ ${Math.max(e.nAll, 12)}. Above means more PCB than needed that month, so a refund builds up.</div>`);
  }
};

/* ═════════════ III · One month ═════════════ */
export const scrVtMonth = {
  view() {
    const y = ya(), v = E.slipView(y, V.k, V.s);
    if (!v) return Shell('vtMonth', 'Payslip', null, html`<div class="card"><div class="empty">That payslip is no longer in YA ${y}.</div></div>`);
    const s = v.s, a = v.after, b = v.before, R = a.R;
    const epfLim = (R.reliefs.find(r => r.code === 'epf') || {}).limit || 0;
    const epfTo = list => list.reduce((t, x) => t + x.epf, 0);
    const list = E.slipsOf(y), upto = list.slice(0, v.i + 1), fullAt = epfLim ? upto.findIndex((x, i) => epfTo(upto.slice(0, i + 1)) >= epfLim) : -1;
    const lims = R.top.reduce((t, r) => t + r.limit, 0), delta = b ? round2(a.result - b.result) : 0;
    return Shell('vtMonth', fmtD(E.kY(s.k) + '-' + String(E.kM(s.k)).padStart(2, '0') + '-01', 'mmm yyyy') + ' payslip', null, html`
      <div class="ttl"><div class="k">Paid ${ddmy(s.paid)} · counts in YA ${y}</div><h1>This month<i>.</i></h1>
        <div class="lk" data-t="vtMLink">${ic('link', 'currentColor', 12)}${s.linked ? 'Salary' + (s.employer ? ' · ' + s.employer : '') + ' · RM ' + n2(s.txn.TxAmt) : 'Not linked to a Salary credit · counted from its month'}</div></div>
      ${Sec('From the payslip')}
      <div class="dd" data-t="vtMSlip"><div><span>Gross pay</span><b>${n2(s.gross)}</b></div>
        <div><span>EPF · you</span><b>${n2(s.epf)}${fullAt >= 0 && fullAt <= v.i ? html`<em>Relief full since ${monOf(upto[fullAt].k, y)}</em>` : null}</b></div>
        <div><span>SOCSO + EIS</span><b>${n2(s.socso)}</b></div>
        <div class="ac"><span>PCB · your tax this month</span><b>${n2(s.pcb)}</b></div>
        <div><span>Zakat</span><b>${s.zakat ? n2(s.zakat) : '—'}</b></div></div>
      ${Sec('Added since ' + (v.prev ? 'the last payslip' : 'the year began'))}
      <div class="dd" data-t="vtMAdded">${v.rcpts.length ? v.rcpts.map(r => html`<div><span>${r.VrWhat || (E.reliefOf(y, r.VrRelief) || {}).name || 'Receipt'} · ${ddm(r.VrDate)}</span><b>+${n2(r.VrAmt)}</b></div>`) : html`<div><span>No receipts dated ${ddm(v.from)} – ${ddm(s.paid)}</span><b>—</b></div>`}
        <div><span>Reliefs used so far</span><b>${n0(a.relief)} of ${n0(lims)}</b></div></div>
      <div class="dark" data-t="vtMAfter"><div class="k">After this payslip · full year</div>
        <div class="big"><b>${a.result >= 0 ? '+' : '−'}RM ${n0(Math.abs(a.result))}</b><span>${a.result >= 0 ? 'refund' : 'to pay'}${b ? (Math.abs(delta) >= 1 ? ' · ' + (delta > 0 ? 'up' : 'down') + ' RM ' + n0(Math.abs(delta)) + ' this month' : ' · same as last month') : ''}</span></div>
        <div class="s">Tax for the year ${n0(a.tax)} · PCB by year end ${n0(a.pcb)}</div></div>`);
  }
};

/* ═════════════ IV · Year so far ═════════════ */
function Trend(L, pts, exp) {
  const W = 326, H = 150, top = 12, mid = 72, rng = Math.max(100, ...pts.map(p => Math.abs(p)), Math.abs(exp ?? 0));
  const n = Math.max(pts.length + (exp != null ? 1 : 0), 2), X = i => 12 + i * (W - 24) / (n - 1), Y = v => mid - v / rng * (mid - top - 6);
  const line = pts.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
  return html`<svg width="100%" viewBox=${`0 0 ${W} ${H}`} data-t="vtTrendSvg">
    <rect x="0" y="0" width=${W} height=${mid} fill=${mix(K.grn, .07)} /><rect x="0" y=${mid} width=${W} height=${H - mid - 14} fill=${mix(K.red, .06)} />
    <line x1="0" x2=${W} y1=${mid} y2=${mid} stroke=${mix(L.tx, .3)} stroke-dasharray="3 3" />
    <text x="4" y="11" font-size="8" fill=${K.grn} font-weight="700" font-family="-apple-system,sans-serif">REFUND</text>
    <text x=${W - 4} y=${H - 18} text-anchor="end" font-size="8" fill=${K.red} font-weight="700" font-family="-apple-system,sans-serif">TO PAY</text>
    ${pts.length > 1 ? html`<polyline points=${line} fill="none" stroke=${L.acc} stroke-width="2" stroke-linejoin="round" />` : null}
    ${exp != null && pts.length ? html`<polyline points=${`${X(pts.length - 1)},${Y(pts[pts.length - 1])} ${X(pts.length)},${Y(exp)}`} fill="none" stroke=${L.acc} stroke-width="2" stroke-dasharray="4 4" /><circle cx=${X(pts.length)} cy=${Y(exp)} r="3.5" fill=${L.dark ? '#000' : '#fff'} stroke=${L.acc} stroke-width="2" />` : null}
    ${pts.map((v, i) => html`<circle cx=${X(i)} cy=${Y(v)} r="2.6" fill=${L.acc} />`)}
  </svg>`;
}
export const scrVtTrend = {
  view() {
    const y = ya(), L = look(), tr = E.trail(y), e = E.estimate(y);
    const pts = tr.map(t => t.result), last = pts[pts.length - 1], first = pts[0];
    const exp = e.ahead.length && tr.length ? e.result : null;
    const word = v => (v >= 0 ? 'a RM ' + n0(v) + ' refund' : 'a RM ' + n0(-v) + ' bill');
    const worth = e.R.top.filter(r => (e.used[r.code] || 0) > 0 && r.src !== 'auto').map(r => ({ r, w: E.worth(y, r.code) })).sort((a, b) => b.w - a.w);
    const self = e.R.top.find(r => r.src === 'auto');
    return Shell('vtTrend', 'Year so far', null, html`
      ${Title('Estimate after each payslip', 'Refund or bill', tr.length > 1 ? 'From ' + word(first) + ' after your first payslip to ' + word(last) + ' now.' : tr.length ? 'After your first payslip: ' + word(last) + '.' : '')}
      ${tr.length ? html`<div class="card">${Trend(L, pts, exp)}
        <div style="display:flex;justify-content:space-between;padding:0 6px;font:700 7.5px -apple-system,sans-serif;color:${mix(L.tx, .45)}">${tr.map(t => html`<span>${monOf(t.s.k, y).slice(0, 1)}</span>`)}${exp != null ? html`<span>·</span>` : null}</div>
        <div class="lgd"><span><i style=${`background:${L.acc}`}></i>Estimate</span>${exp != null ? html`<span><i style=${`background:repeating-linear-gradient(90deg,${L.acc} 0 4px,transparent 4px 7px)`}></i>Payslips still to come</span>` : null}</div></div>`
        : html`<div class="card"><div class="empty">The line starts with your first payslip of YA ${y}.</div></div>`}
      ${Sec('What your reliefs are worth')}
      <div class="card flush" data-t="vtWorth">
        ${self ? html`<div class="sv"><div class="t"><b>${self.name}</b><span>Automatic · RM ${n0(self.limit)}</span></div><div class="r"><b>−${n0(E.worth(y, self.code))}</b><span>TAX</span></div></div>` : null}
        ${worth.map(({ r, w }) => html`<div class="sv tap" onClick=${() => { V.code = r.code; go('scrVtRelief'); }}><div class="t"><b>${r.name}</b><span>RM ${n0(e.used[r.code])} of ${n0(r.limit)}</span></div><div class="r"><b>−${n0(w)}</b><span>TAX</span></div></div>`)}
        ${!worth.length && !self ? html`<div class="empty">No reliefs yet.</div>` : null}</div>
      <div class="note">Each number is how much more tax you would pay without that relief.</div>`);
  }
};

/* ═════════════ V · Reliefs ═════════════ */
const srcText = (r, e, y) => r.src === 'auto' ? 'Automatic' : r.src === 'pay' ? 'From payslips' + (E.receiptsOf(y, r.code).length ? ' + receipts' : '') : (n => n ? n + ' receipt' + (n === 1 ? '' : 's') : r.note || 'No receipts yet')([r.code, ...e.R.subs(r.code).map(s => s.code)].reduce((t, c) => t + E.receiptsOf(y, c).length, 0));
export const scrVtReliefs = {
  view() {
    const y = ya(), e = E.estimate(y), L = look();
    const open = e.R.top.filter(r => (e.used[r.code] || 0) < r.limit).length;
    return Shell('vtReliefs', 'Reliefs · YA ' + y, html`<span class="ci" onClick=${() => openReceipt(null)} data-t="vtAddRcpt2" aria-label="Add a receipt">${ic('plus', L.tx, 16)}</span>`, html`
      ${Title('RM ' + n0(e.relief) + ' claimed · ' + open + ' relief' + (open === 1 ? '' : 's') + ' open', 'Reliefs', e.band ? 'At your ' + e.band + '% band, every RM 1,000 more saves about RM ' + n0(e.band * 10) + '.' : 'Filled from your payslips and receipts.')}
      <div class="card flush" data-t="vtReliefList">${e.R.top.map(r => {
        const u = e.used[r.code] || 0, full = u >= r.limit - 0.004;
        return html`<div class="rl" onClick=${() => { V.code = r.code; go('scrVtRelief'); }} data-t=${'vtR-' + r.code}>
          <div class="t"><span>${r.name}</span><span>${n0(u)} / ${n0(r.limit)}</span></div>
          <div class=${'bar' + (full ? ' full' : '')}><i style=${`width:${r.limit ? Math.min(100, u / r.limit * 100) : 0}%`}></i></div>
          <div class="m">${r.isNew ? html`<span class="was" style="margin:0">NEW · YA ${y}</span>` : null}<span>${srcText(r, e, y)}</span><span class=${'r' + (full ? ' full' : '')}>${full ? 'FULL' : n0(r.limit - u) + ' left'}</span></div></div>`;
      })}</div>
      <div class="note">Limits for YA ${y} are in Reliefs & limits. Sub-limits (dental, check-ups, upskilling) sit inside their relief.</div>`);
  }
};
export const scrVtRelief = {
  view() {
    const y = ya(), e = E.estimate(y), L = look(), r = e.R.reliefs.find(x => x.code === V.code);
    if (!r) return Shell('vtRelief', 'Relief', null, html`<div class="card"><div class="empty">That relief is not in YA ${y}.</div></div>`);
    const par = r.parent ? e.R.reliefs.find(x => x.code === r.parent) : null;
    const u = r.parent ? Math.min(e.raw[r.code] || 0, r.limit) : e.used[r.code] || 0, subs = e.R.subs(r.code);
    const rcpts = [r.code, ...subs.map(s => s.code)].flatMap(c => E.receiptsOf(y, c)).sort((a, b) => (a.VrDate < b.VrDate ? 1 : -1));
    const w = r.parent ? 0 : E.worth(y, r.code);
    return Shell('vtRelief', 'Reliefs · YA ' + y, r.src === 'auto' ? null : html`<span class="ci" onClick=${() => openReceipt(null, r.code)} data-t="vtAddRcpt3" aria-label="Add a receipt">${ic('plus', L.tx, 16)}</span>`, html`
      ${Title(par ? 'Inside ' + par.name : r.note || 'YA ' + y, r.name)}
      <div class="dark" data-t="vtRUsed"><div class="k">YA ${y} · used</div><div class="big"><b>${n0(u)}</b><span>of ${n0(r.limit)} · ${u >= r.limit ? 'full' : n0(r.limit - u) + ' left'}</span></div>
        <div class="bar"><i style=${`width:${r.limit ? Math.min(100, u / r.limit * 100) : 0}%`}></i></div>
        ${w > 0 ? html`<div class="s">Takes RM ${n0(w)} off your tax this year</div>` : null}</div>
      ${r.src === 'pay' ? html`${Sec('From payslips')}<div class="dd"><div><span>${e.n} payslip${e.n === 1 ? '' : 's'}${e.ahead.length ? ' + ' + e.ahead.length + ' expected' : ''}</span><b>${n2(e.pay[r.code] || 0)}</b></div></div>` : null}
      ${subs.length ? html`${Sec('Inside the ' + n0(r.limit))}<div class="card flush">${subs.map(s => { const su = Math.min(e.raw[s.code] || 0, s.limit); return html`<div class="lr" onClick=${() => { V.code = s.code; go('scrVtRelief'); }} style="cursor:pointer"><div class="t"><b>${s.name}</b><span>Sub-limit</span></div><div class="v"><b>${n0(su)} / ${n0(s.limit)}</b><span>${su >= s.limit ? 'FULL' : n0(s.limit - su) + ' LEFT'}</span></div></div>`; })}</div>` : null}
      ${r.src === 'auto' ? html`<div class="note">Everyone gets this one; nothing to add.</div>` : html`
        ${Sec('Receipts')}
        <div class="card flush" data-t="vtRcpts">${rcpts.length ? rcpts.map(x => html`<div class="sv tap" onClick=${() => openReceipt(x)} data-t=${'vtRc-' + x.VrId}>
            ${x.VrThumb ? html`<img class="th" src=${x.VrThumb} alt="" onClick=${ev => { ev.stopPropagation(); openPhoto(x); }} />` : null}
            <div class="t"><b>${x.VrWhat || (E.reliefOf(y, x.VrRelief) || {}).name}</b><span>${ddmy(x.VrDate)}${x.VrRelief !== r.code ? ' · ' + (E.reliefOf(y, x.VrRelief) || {}).name : ''}</span></div><div class="r"><b style=${`color:${L.tx}`}>${n2(x.VrAmt)}</b></div></div>`)
          : html`<div class="empty">No receipts yet.</div>`}</div>
        <button class="btn" onClick=${() => openReceipt(null, r.code)} data-t="vtRAdd" disabled=${E.isFiled(y)}>Add a receipt</button>`}`);
  }
};

/* ═════════════ VI · How it's worked out ═════════════ */
export const scrVtWorked = {
  view() {
    const y = ya(), e = E.estimate(y), L = look(), bt = E.bandTable(e.R.bands);
    const iYou = bt.findIndex((b, i) => e.ci > b.from && (b.to === null || e.ci <= b.to)), show = bt.slice(0, Math.max(6, iYou + 2));
    const span = show[show.length - 1].to || show[show.length - 1].from * 1.5 || 1, wide = b => Math.max(9, ((b.to || span) - b.from) / span * 100);
    const tot = show.reduce((t, b) => t + wide(b), 0), pos = (() => { let acc = 0; for (const b of show) { const w = wide(b) / tot * 100; if (e.ci <= (b.to || Infinity)) return acc + w * Math.min(1, (e.ci - b.from) / ((b.to || span) - b.from || 1)); acc += w; } return 100; })();
    const steps = e.steps, lastS = steps[steps.length - 1], before = steps.slice(0, -1).reduce((t, s) => t + s.tax, 0);
    return Shell('vtWorked', 'How it’s worked out', null, html`
      ${Title('YA ' + y + ' · chargeable RM ' + n0(e.ci), 'Your tax, step by step')}
      <div class="bandbar">${show.map((b, i) => html`<i style=${`width:${wide(b) / tot * 100}%;background:${i === iYou ? L.acc : mix(L.acc, .2 + i * .07)}`}>${b.rate}${i === iYou ? '%' : ''}</i>`)}</div>
      <div class="you"><b style=${`left:${Math.min(92, Math.max(8, pos))}%`}>▲ YOU · ${n0(e.ci)}</b></div>
      <div class="tbl" data-t="vtBands"><div class="h"><span>CHARGEABLE INCOME (RM)</span><span>RATE</span><span>TAX AT TOP</span></div>
        ${bt.map((b, i) => html`<div class=${i === iYou ? 'on' : ''}><span>${b.to === null ? 'Above ' + n0(b.from) : n0(b.from ? b.from + 1 : 0) + ' – ' + n0(b.to)}</span><span>${b.rate}%</span><span>${b.cum === null ? '—' : n0(b.cum)}</span></div>`)}</div>
      <div class="card"><div class="ledg" style="margin:0" data-t="vtSum">
        ${steps.length > 1 ? html`<div><span>First RM ${n0(lastS.from)}</span><span>${n2(before)}</span></div>` : null}
        ${lastS ? html`<div><span>Next RM ${n0(lastS.part)} × ${lastS.rate}%</span><span>${n2(lastS.tax)}</span></div>` : html`<div><span>Below the first band</span><span>0.00</span></div>`}
        <div class="b"><span>Tax</span><span>${n2(e.gross)}</span></div>
        ${e.rebate ? html`<div><span>Personal rebate</span><span>(${n2(e.rebate)})</span></div>` : null}
        ${e.zakat ? html`<div><span>Zakat paid</span><span>(${n2(e.zakat)})</span></div>` : null}
        <div class="tot"><span>Tax for the year</span><span>${n2(e.tax)}</span></div></div></div>
      <div class="note">Rebates come off the tax itself: RM ${n0(e.R.rebate.amt)} if chargeable income is RM ${n0(e.R.rebate.upTo)} or less, and zakat paid, up to the tax due. Chargeable income is rounded down to the ringgit.</div>`);
  }
};

/* ═════════════ VII · Close the year ═════════════ */
function openEA(y) {
  if (!canWrite(y)) return;
  const yr = E.yearRowOut(y, {}), e = E.estimate(y, { project: false, noEa: true });
  const f = { inc: yr.VyEaInc ? String(yr.VyEaInc) : '', pcb: yr.VyEaPcb ? String(yr.VyEaPcb) : '', zak: yr.VyEaZakat ? String(yr.VyEaZakat) : '' };
  const ok = () => {
    const inc = round2(num(f.inc)); if (!(inc > 0)) return Notify('Type the total income on Form EA.', 'error');
    closeSheet(); vsave({ up: { VT_Years: [E.yearRowOut(y, { VyEaInc: inc, VyEaPcb: round2(num(f.pcb)), VyEaZakat: round2(num(f.zak)), VyEaDone: true })] } }, 'Form EA YA ' + y, 'Income ' + n2(inc));
  };
  openSheet({ title: 'Form EA · YA ' + y, body: () => html`<div data-t="vtEaForm">
    <div class="hint" style="margin-top:2px">Type the totals from the Form EA your employer gives you by the end of February. If they differ from your payslips, Form EA is used.</div>
    <div class="lab">Total income (section B)</div><input inputmode="decimal" value=${f.inc} onInput=${ev => { f.inc = ev.target.value; }} data-t="vtEaInc" />
    <div class="hint">Payslips: ${n2(e.income)}</div>
    <div class="two"><div><div class="lab">PCB (section D)</div><input inputmode="decimal" value=${f.pcb} onInput=${ev => { f.pcb = ev.target.value; }} data-t="vtEaPcb" /></div>
      <div><div class="lab">Zakat</div><input inputmode="decimal" value=${f.zak} onInput=${ev => { f.zak = ev.target.value; }} data-t="vtEaZak" /></div></div>
    <div class="hint">Payslips: PCB ${n2(e.pcb)} · zakat ${n2(e.zakatPaid)}</div>
    <button class="go" onClick=${ok} data-t="vtEaSave">Save Form EA</button>
    ${yr.VyEaDone ? html`<button class="del" onClick=${() => { closeSheet(); vsave({ up: { VT_Years: [E.yearRowOut(y, { VyEaInc: 0, VyEaPcb: 0, VyEaZakat: 0, VyEaDone: false })] } }, 'Form EA YA ' + y, 'Cleared'); }} data-t="vtEaClear">Clear Form EA</button>` : null}
  </div>` });
}
const copy = (t, what) => { try { navigator.clipboard.writeText(t).then(() => Notify(what + ' copied', 'info'), () => Notify('Copy is not available here.', 'error')); } catch (e) { Notify('Copy is not available here.', 'error'); } };
export const scrVtClose = {
  view() {
    const y = ya(), L = look(), rd = E.readiness(y), e = E.estimate(y), p = E.estimate(y, { project: false, noEa: true }), yr = rd.yr, filed = E.isFiled(y);
    const slips = p.slips, first = slips[0], last = slips[slips.length - 1], past = rd.missing.filter(m => m.start <= Today());
    const lm = rd.lastM, diffInc = yr.VyEaDone ? round2(yr.VyEaInc - p.income) : null, diffPcb = yr.VyEaDone ? round2(yr.VyEaPcb - p.pcb) : null;
    const C = (on, t, s, act, id, a) => html`<div class=${'fin' + (act ? ' tap' : '')} onClick=${act} data-t=${id}><span class=${'c' + (on ? ' on' : '')}>${on ? ic('check', '#fff', 13, 2.4) : null}</span><div><b>${t}</b><span>${s}</span></div>${a ? html`<em>${a}</em>` : null}</div>`;
    const finalise = () => {
      if (!canWrite(y)) return;
      askPassword(V, 'finalise YA ' + y, () => vsave({ up: { VT_Years: [E.yearRowOut(y, { VyStatus: 'filed', VyFiledOn: Today(), VyResult: e.result })] } }, 'YA ' + y + ' finalised', (e.result >= 0 ? 'Refund ' : 'To pay ') + n2(Math.abs(e.result))));
    };
    const reopen = () => askPassword(V, 'reopen YA ' + y, () => vsave({ up: { VT_Years: [E.yearRowOut(y, { VyStatus: '' })] } }, 'YA ' + y + ' reopened', ''));
    const lines = [['Employment income', e.income], ...e.R.top.filter(r => (e.used[r.code] || 0) > 0).map(r => [r.name, e.used[r.code]]), ...(e.zakat ? [['Zakat', e.zakat]] : []), ['PCB paid', e.pcb]];
    return Shell('vtClose', (filed ? 'Filed' : 'Finalise') + ' YA ' + y, null, html`
      ${Title(filed ? 'Filed ' + ddmy(yr.VyFiledOn) : rd.yearOver ? 'YA ' + y + ' · ready to close' : 'From January ' + (y + 1), filed ? 'Year closed' : 'Close the year', filed ? (yr.VyResult >= 0 ? 'Refund RM ' + n2(yr.VyResult) : 'Paid RM ' + n2(-yr.VyResult)) + '. Locked: receipts and limits for YA ' + y + ' can’t change.' : 'Once these are in, the numbers stop moving.')}
      <div class="card flush" data-t="vtChecklist">
        ${C(slips.length > 0 && !past.filter(m => m !== lm).length, slips.length + ' payslip' + (slips.length === 1 ? '' : 's') + ' in', slips.length ? monOf(first.k, y) + ' – ' + monOf(last.k, y) + ' · ' + slips.filter(s => s.linked).length + ' matched to salary' + (past.filter(m => m !== lm).length ? ' · ' + past.filter(m => m !== lm).length + ' missing' : '') : 'None yet', null, 'vtCkSlips')}
        ${lm ? C(rd.lastIn, monOf(lm.k, y) + ' payslip', 'Paid about ' + ddmy(lm.start) + ' · still counts in YA ' + y, null, 'vtCkLast') : null}
        ${C(yr.VyEaDone, 'Form EA', yr.VyEaDone ? 'Income ' + n2(yr.VyEaInc) + ' · PCB ' + n2(yr.VyEaPcb) : 'From your employer by end February · type its total and PCB to check', filed ? null : () => openEA(y), 'vtCkEa', filed ? null : yr.VyEaDone ? 'Edit' : 'Add')}
        ${C(yr.VyRcptDone, 'Last receipts', 'Anything dated up to 31 Dec ' + y + (yr.VyRcptDone ? ' · done' : ' · tap when all are in'), filed ? null : () => { if (canWrite(y)) vsave({ up: { VT_Years: [E.yearRowOut(y, { VyRcptDone: !yr.VyRcptDone })] } }, 'YA ' + y + ' receipts', yr.VyRcptDone ? 'Not done' : 'All in'); }, 'vtCkRcpt')}
      </div>
      ${Sec('EA check')}
      <div class="card" data-t="vtEaCheck"><div class="dd" style="margin:0">
        <div><span>Income · payslips</span><b>${n2(p.income)}</b></div><div><span>Income · Form EA</span><b>${yr.VyEaDone ? n2(yr.VyEaInc) : '—'}</b></div>
        <div><span>PCB · payslips</span><b>${n2(p.pcb)}</b></div><div><span>PCB · Form EA</span><b>${yr.VyEaDone ? n2(yr.VyEaPcb) : '—'}</b></div></div>
        <div class="note" style="margin:8px 0 0">${yr.VyEaDone ? (Math.abs(diffInc) < 0.01 && Math.abs(diffPcb) < 0.01 ? 'Form EA matches your payslips.' : 'Form EA differs by ' + (Math.abs(diffInc) >= 0.01 ? 'RM ' + n2(Math.abs(diffInc)) + ' income' : '') + (Math.abs(diffInc) >= 0.01 && Math.abs(diffPcb) >= 0.01 ? ' and ' : '') + (Math.abs(diffPcb) >= 0.01 ? 'RM ' + n2(Math.abs(diffPcb)) + ' PCB' : '') + '. Form EA is used for filing.') : 'If they differ, Form EA is used for filing.'}</div></div>
      ${Sec('Copy into e-Filing')}
      <div class="card flush" data-t="vtCopy">${lines.map(([t, v]) => html`<div class="sv"><div class="t" style="font-size:13px">${t}</div><b style="font:400 14.5px Georgia,serif">${n2(v)}</b><span class="cp" onClick=${() => copy(n2(v).replace(/,/g, ''), t)}>COPY</span></div>`)}</div>
      ${filed ? html`<button class="btn2" onClick=${reopen} data-t="vtReopen">Reopen YA ${y}</button>`
        : html`${!rd.ok ? html`<div class="note" style="text-align:center;margin-top:18px">${!rd.yearOver ? 'Opens after 31 December ' + y + '.' : 'Add Form EA and mark the last receipts to finalise.'}</div>` : null}
          <button class="btn" style="margin-top:10px" onClick=${finalise} disabled=${!rd.ok} data-t="vtFinalise">Finalise YA ${y}</button>`}`);
  }
};

/* ═════════════ VIII · Reliefs & limits ═════════════ */
const relRows = y => E.ruleRows(y);
/** Save the rows of a year: the whole set, so a year that was a copy becomes its own. */
function saveRules(y, rows, action, detail, alsoNext) {
  const up = rows.map(r => ({ ...r, RuYA: y, RuKey: E.ruleKey(y, r.RuCode) }));
  if (alsoNext && E.rulesSource(y + 1) !== y + 1) relRows(y).forEach(r => up.push({ ...r, RuYA: y + 1, RuKey: E.ruleKey(y + 1, r.RuCode) }));
  vsave({ up: { VT_TaxRules: up } }, action, detail);
}
function openLimit(y, code) {
  if (!canWrite(y)) return;
  const rows = relRows(y), row = rows.find(r => r.RuCode === code); if (!row) return;
  const prevRow = E.ruleRows(y - 1).find(r => r.RuCode === code);
  const f = { amt: String(row.RuLimit), name: row.RuName, later: true };
  const custom = code.startsWith('c-');
  const ok = () => {
    const v = round2(num(f.amt)); if (!(v >= 0)) return Notify('Type the limit.', 'error');
    closeSheet();
    saveRules(y, rows.map(r => (r.RuCode === code ? { ...r, RuLimit: v, RuName: custom ? (f.name.trim() || r.RuName) : r.RuName } : r)), 'Limit YA ' + y, row.RuName + ' ' + n0(row.RuLimit) + ' → ' + n0(v), !f.later);
  };
  const off = () => { closeSheet(); saveRules(y, rows.map(r => (r.RuCode === code ? { ...r, RuOff: true } : r)), 'Relief removed YA ' + y, row.RuName); };
  openSheet({ title: row.RuName + ' · YA ' + y, body: () => {
    const v = round2(num(f.amt)), now = E.estimate(y), tryE = E.estimate(y, { lim: { [code]: v } }), d = round2(tryE.result - now.result);
    return html`<div data-t="vtLimForm">
      <div class="amt"><small>RM</small><input inputmode="decimal" value=${f.amt} onInput=${e => { f.amt = e.target.value; rerender(); }} data-t="vtLimAmt" aria-label="Limit" /></div>
      ${custom ? html`<div class="lab">Name</div><input value=${f.name} onInput=${e => { f.name = e.target.value; }} data-t="vtLimName" />` : null}
      <div class="cmp"><div class="lock"><span>YA ${y - 1} · STAYS</span><b>${prevRow ? n0(prevRow.RuLimit) : '—'}</b></div><div><span>YA ${y} · NEW</span><b>${n0(v)}</b></div></div>
      <div class="lab">Apply to</div>
      <div class="opt" onClick=${() => { f.later = true; rerender(); }} data-t="vtLimLater"><span class=${'rd' + (f.later ? ' on' : '')}></span><div><b>YA ${y} and later</b><span>Later years copy ${n0(v)} when they start</span></div></div>
      <div class="opt" onClick=${() => { f.later = false; rerender(); }} data-t="vtLimOnly"><span class=${'rd' + (!f.later ? ' on' : '')}></span><div><b>YA ${y} only</b><span>YA ${y + 1} keeps ${n0(row.RuLimit)}</span></div></div>
      ${Math.abs(d) >= 0.5 ? html`<div class=${'eff' + (d < 0 ? ' dn' : '')} data-t="vtLimEff"><b>${d > 0 ? '+' : '−'}RM ${n0(Math.abs(d))}</b> ${d > 0 ? 'more refund' : 'less refund'} on your YA ${y} estimate</div>` : null}
      <button class="go" onClick=${ok} data-t="vtLimSave">Save limit</button>
      ${custom ? html`<button class="del" onClick=${off} data-t="vtLimOff">Remove this relief</button>` : null}</div>`;
  } });
}
function openAddRelief(y) {
  if (!canWrite(y)) return;
  const rows = relRows(y), tops = rows.filter(r => r.RuKind === 'relief' && !r.RuParent && !r.RuOff);
  const f = { name: '', amt: '', parent: '' };
  const ok = () => {
    const v = round2(num(f.amt)); if (!f.name.trim()) return Notify('Type the relief’s name.', 'error'); if (!(v > 0)) return Notify('Type the limit.', 'error');
    const code = 'c-' + Date.now().toString(36), seq = Math.max(0, ...rows.filter(r => r.RuKind === 'relief').map(r => r.RuSeq || 0)) + 1;
    closeSheet();
    saveRules(y, [...rows, { RuKey: E.ruleKey(y, code), RuYA: y, RuCode: code, RuKind: 'relief', RuName: f.name.trim(), RuLimit: v, RuParent: f.parent, RuNote: f.parent ? 'Inside ' + (tops.find(t => t.RuCode === f.parent) || {}).RuName : '', RuSrc: '', RuSeq: seq, RuFrom: 0, RuRate: 0 }], 'Relief added YA ' + y, f.name.trim() + ' ' + n0(v));
  };
  openSheet({ title: 'New relief · YA ' + y, body: () => html`<div data-t="vtAddRelForm">
    <div class="lab">Name</div><input value=${f.name} onInput=${e => { f.name = e.target.value; }} data-t="vtNrName" />
    <div class="lab">Limit (RM)</div><input inputmode="decimal" value=${f.amt} onInput=${e => { f.amt = e.target.value; }} data-t="vtNrAmt" />
    <div class="lab">Inside another relief</div><select value=${f.parent} onChange=${e => { f.parent = e.target.value; }} data-t="vtNrParent"><option value="">No, its own relief</option>${tops.map(t => html`<option value=${t.RuCode}>${t.RuName}</option>`)}</select>
    <div class="hint">For a relief LHDN adds in a Budget. It applies from YA ${y}, and later years copy it.</div>
    <button class="go" onClick=${ok} data-t="vtNrSave">Add relief</button></div>` });
}
function openBands(y) {
  if (!canWrite(y)) return;
  const rows = relRows(y), R = E.rules(y);
  const f = { bands: R.bands.map(b => ({ from: String(b.from), rate: String(b.rate) })), rb: String(R.rebate.amt), rbTo: String(R.rebate.upTo) };
  const ok = () => {
    const bands = f.bands.map(b => ({ from: Math.max(0, round2(num(b.from))), rate: round2(num(b.rate)) })).filter((b, i) => i === 0 || b.from > 0).sort((a, b) => a.from - b.from);
    if (!bands.length || bands[0].from !== 0) return Notify('The first band starts at 0.', 'error');
    const keep = rows.filter(r => r.RuKind !== 'band' && r.RuKind !== 'rebate');
    const out = [...keep, ...bands.map((b, i) => ({ RuKey: E.ruleKey(y, E.bandCode(b.from)), RuYA: y, RuCode: E.bandCode(b.from), RuKind: 'band', RuName: '', RuLimit: 0, RuParent: '', RuNote: '', RuSrc: '', RuSeq: i + 1, RuFrom: b.from, RuRate: b.rate })),
      { RuKey: E.ruleKey(y, 'rebate'), RuYA: y, RuCode: 'rebate', RuKind: 'rebate', RuName: 'Personal rebate', RuLimit: round2(num(f.rb)), RuParent: '', RuNote: '', RuSrc: '', RuSeq: 1, RuFrom: round2(num(f.rbTo)), RuRate: 0 }];
    const gone = rows.filter(r => r.RuKind === 'band' && !bands.some(b => E.bandCode(b.from) === r.RuCode) && E.rulesSource(y) === y).map(r => r.RuKey);
    closeSheet();
    vsave({ up: { VT_TaxRules: out.map(r => ({ ...r, RuYA: y, RuKey: E.ruleKey(y, r.RuCode) })) }, del: gone.length ? { VT_TaxRules: gone } : undefined }, 'Tax bands YA ' + y, bands.map(b => n0(b.from) + '@' + b.rate + '%').join(' '));
  };
  openSheet({ title: 'Tax bands · YA ' + y, body: () => html`<div data-t="vtBandForm">
    <div class="brow" style="font:800 7.5px -apple-system,sans-serif;letter-spacing:1.2px;opacity:.6"><span>FROM (RM)</span><span>RATE %</span></div>
    ${f.bands.map((b, i) => html`<div class="brow"><input inputmode="decimal" value=${b.from} disabled=${i === 0} onInput=${e => { b.from = e.target.value; }} data-t=${'vtBf-' + i} /><input inputmode="decimal" value=${b.rate} onInput=${e => { b.rate = e.target.value; }} data-t=${'vtBr-' + i} /></div>`)}
    <div class="lab">Personal rebate</div><div class="two"><input inputmode="decimal" value=${f.rb} onInput=${e => { f.rb = e.target.value; }} data-t="vtRbAmt" aria-label="Rebate" /><input inputmode="decimal" value=${f.rbTo} onInput=${e => { f.rbTo = e.target.value; }} data-t="vtRbTo" aria-label="If chargeable income is up to" /></div>
    <div class="hint">Rebate amount, and the chargeable income it applies up to. Leave a band’s start empty to remove it.</div>
    <button class="go" onClick=${ok} data-t="vtBandSave">Save bands</button></div>` });
}
export const scrVtLimits = {
  view() {
    if (!V.lya) V.lya = ya();
    const y = V.lya, L = look(), R = E.rules(y), filed = E.isFiled(y), cur = Year(Today());
    const ys = [...new Set([...E.years(), cur + 1])].sort((a, b) => a - b).slice(-3);
    const lbl = v => E.isFiled(v) ? 'Filed' : v < cur ? 'To close' : v === cur ? 'Live' : 'Next year';
    const Row = (r, sub) => html`<div class=${'lr' + (sub ? ' sub' : '') + (r.was !== null ? ' chg' : '')} data-t=${'vtLim-' + r.code}>
      <div class="t"><b>${r.name}${r.was !== null ? html`<span class="was">WAS ${n0(r.was)}</span>` : r.isNew ? html`<span class="was">NEW</span>` : null}</b><span>${r.note || (r.src === 'auto' ? 'Automatic · everyone' : r.src === 'pay' ? 'From payslips' : 'From receipts')}</span></div>
      <div class="v"><b>${n0(r.limit)}</b><span>LIMIT</span></div>
      ${filed ? null : html`<span class="pen" onClick=${() => openLimit(y, r.code)} data-t=${'vtLimEdit-' + r.code}>${ic('edit', L.acc, 13)}</span>`}</div>`;
    const bt = E.bandTable(R.bands);
    return Shell('vtLimits', 'Tax', null, html`
      ${Title('Each year keeps its own', 'Reliefs & limits', R.own ? (filed ? 'YA ' + y + ' is filed, so its limits are locked.' : '') : R.src ? 'Same as YA ' + R.src + ' until you change one.' : 'LHDN’s YA 2025/2026 limits until you change one.')}
      <div class="ybar">${ys.map(v => html`<span class=${v === y ? 'on' : ''} onClick=${() => { V.lya = v; rerender(); }} data-t=${'vtLimYear-' + v}>${v}<small>${lbl(v)}</small></span>`)}</div>
      <div class="card flush" data-t="vtLimList">${R.top.map(r => [Row(r), ...R.subs(r.code).map(s => Row(s, 1))])}</div>
      ${filed ? null : html`<button class="btn2" onClick=${() => openAddRelief(y)} data-t="vtAddRelief">Add a relief</button>`}
      ${Sec('Tax bands · YA ' + y, filed ? null : 'Edit', () => openBands(y), 'vtBandEdit')}
      <div class="tbl" data-t="vtLimBands"><div class="h"><span>CHARGEABLE INCOME</span><span>RATE</span><span>TAX AT TOP</span></div>
        ${bt.map(b => html`<div><span>${b.to === null ? 'Above ' + n0(b.from) : n0(b.from ? b.from + 1 : 0) + ' – ' + n0(b.to)}</span><span>${b.rate}%</span><span>${b.cum === null ? '—' : n0(b.cum)}</span></div>`)}</div>
      <div class="note">Personal rebate RM ${n0(R.rebate.amt)} if chargeable income is RM ${n0(R.rebate.upTo)} or less. Also editable in the Google Sheet tab VT_TaxRules.</div>`);
  }
};
