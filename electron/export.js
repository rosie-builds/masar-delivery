'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { dialog, BrowserWindow, shell } = require('electron');
const svc = require('./service');

const CUR = 'ج.م';
function n(v) { return Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCsv(rows) { return '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n'); }

const STATUS_AR = { new: 'جديد', assigned: 'مُوزّع', out_for_delivery: 'في الطريق', delivered: 'تم التسليم', failed: 'فشل', cancelled: 'ملغي' };

function csvFor(kind, f) {
  const s = svc.settings();
  if (kind === 'orders') {
    const { orders } = svc.ordersList({ ...f, limit: 5000 });
    const rows = [['الكود', 'التاريخ', 'الحالة', 'العميل', 'التليفون', 'المحافظة', 'المنطقة', 'العنوان', 'المندوب', 'قيمة البضاعة', 'التوصيل', 'الإجمالي', 'التحصيل', 'المصدر']];
    for (const o of orders) rows.push([o.code, o.created_at, STATUS_AR[o.status] || o.status, o.customer_name, o.customer_phone,
      o.gov_ar || '', o.area_ar || '', o.address, o.driver_name || '', o.items_total, o.delivery_fee, o.total_due, o.collected_amount, o.source]);
    return { name: 'orders-' + svc.todayLocal() + '.csv', body: toCsv(rows) };
  }
  if (kind === 'settlements') {
    const rows = [['اليوم', 'المندوب', 'الكود', 'أوردرات مسلّمة', 'فاشلة', 'كاش محصّل', 'قيمة التوصيل', 'مصاريف', 'عمولة', 'المستحق', 'الحالة']];
    for (const x of svc.settlementsList(f)) rows.push([x.day, x.driver_name, x.driver_code, x.orders_delivered, x.orders_failed,
      x.cod_collected, x.fees_total, x.expenses_total, x.commission, x.net_due, x.status === 'closed' ? 'مقفولة' : 'مفتوحة']);
    return { name: 'settlements-' + svc.todayLocal() + '.csv', body: toCsv(rows) };
  }
  if (kind === 'expenses') {
    const rows = [['التاريخ', 'المندوب', 'النوع', 'المبلغ', 'ملاحظات']];
    for (const x of svc.expensesList(f)) rows.push([x.spent_at, x.driver_name || '—', x.kind === 'fuel' ? 'بنزين' : 'أخرى', x.amount, x.note || '']);
    return { name: 'expenses-' + svc.todayLocal() + '.csv', body: toCsv(rows) };
  }
  if (kind === 'performance') {
    const r = svc.reports(f);
    const rows = [['المندوب', 'الكود', 'أوردرات', 'مسلّمة', 'فاشلة', 'كاش محصّل', 'قيمة التوصيل', 'متوسط دقائق']];
    for (const d of r.byDriver) rows.push([d.name, d.code, d.orders, d.delivered, d.failed, d.cod, d.fees, d.avg_minutes ? Math.round(d.avg_minutes) : '']);
    return { name: 'performance-' + r.from + '_' + r.to + '.csv', body: toCsv(rows) };
  }
  if (kind === 'areas') {
    const r = svc.reports(f);
    const rows = [['المحافظة', 'أوردرات', 'مسلّمة', 'كاش محصّل', 'قيمة التوصيل']];
    for (const g of r.byGov) rows.push([g.gov_ar, g.orders, g.delivered, g.cod, g.fees]);
    return { name: 'areas-' + r.from + '_' + r.to + '.csv', body: toCsv(rows) };
  }
  throw new Error('نوع تصدير غير معروف / unknown export kind: ' + kind);
}

const BASE_CSS = `
  @page { size: A4; margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #171b24; margin: 0; direction: rtl; }
  h1 { font-size: 21px; margin: 0 0 2px; }
  .muted { color: #6b7280; font-size: 11px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #ff5a1f; padding-bottom: 10px; margin-bottom: 14px; }
  .brand { font-size: 12px; letter-spacing: .14em; color: #ff5a1f; font-weight: 700; }
  .kpis { display: flex; gap: 8px; margin: 12px 0 16px; }
  .kpi { flex: 1; border: 1px solid #e5e1d8; border-radius: 8px; padding: 8px 10px; }
  .kpi .l { font-size: 10px; color: #6b7280; }
  .kpi .v { font-size: 15px; font-weight: 700; margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 14px; }
  th { background: #f4f1ea; text-align: right; padding: 6px 7px; border-bottom: 1px solid #ddd8cd; font-weight: 600; }
  td { padding: 5px 7px; border-bottom: 1px solid #efece5; }
  tr:nth-child(even) td { background: #fbfaf7; }
  h2 { font-size: 13px; margin: 16px 0 6px; }
  .foot { margin-top: 18px; font-size: 9.5px; color: #9aa0aa; border-top: 1px solid #e5e1d8; padding-top: 6px; }
  .num { font-variant-numeric: tabular-nums; }
`;

function pdfHtml(kind, payload) {
  const s = svc.settings();
  const company = s.company_name || 'مسار للتوصيل';
  if (kind === 'report') {
    const r = svc.reports(payload || {});
    const t = r.totals;
    const successRate = t.orders ? Math.round((t.delivered / t.orders) * 100) : 0;
    return `<html dir="rtl"><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
      <div class="head"><div><div class="brand">MASAR · مسار</div><h1>تقرير تشغيل — ${esc(r.from)} إلى ${esc(r.to)}</h1>
      <div class="muted">${esc(company)} · صادر في ${esc(svc.nowLocal())}</div></div>
      <div class="muted">Masar Delivery · Operations report</div></div>
      <div class="kpis">
        <div class="kpi"><div class="l">أوردرات</div><div class="v num">${n(t.orders)}</div></div>
        <div class="kpi"><div class="l">تم التسليم</div><div class="v num">${n(t.delivered)}</div></div>
        <div class="kpi"><div class="l">فشل</div><div class="v num">${n(t.failed)}</div></div>
        <div class="kpi"><div class="l">نسبة النجاح</div><div class="v num">${successRate}%</div></div>
        <div class="kpi"><div class="l">كاش محصّل</div><div class="v num">${n(t.cod)} ${CUR}</div></div>
        <div class="kpi"><div class="l">إيراد التوصيل</div><div class="v num">${n(t.fees)} ${CUR}</div></div>
      </div>
      <h2>اليوم بيوم</h2>
      <table><thead><tr><th>اليوم</th><th>أوردرات</th><th>مسلّمة</th><th>فاشلة</th><th>كاش محصّل</th><th>إيراد التوصيل</th></tr></thead><tbody>
      ${r.byDay.map(d => `<tr><td class="num">${esc(d.day)}</td><td class="num">${n(d.orders)}</td><td class="num">${n(d.delivered)}</td><td class="num">${n(d.failed)}</td><td class="num">${n(d.cod)}</td><td class="num">${n(d.fees)}</td></tr>`).join('')}
      </tbody></table>
      <h2>أداء المندوبين</h2>
      <table><thead><tr><th>المندوب</th><th>الكود</th><th>أوردرات</th><th>مسلّمة</th><th>فاشلة</th><th>كاش محصّل</th><th>قيمة التوصيل</th><th>متوسط الوقت (د)</th></tr></thead><tbody>
      ${r.byDriver.map(d => `<tr><td>${esc(d.name)}</td><td class="num">${esc(d.code)}</td><td class="num">${n(d.orders)}</td><td class="num">${n(d.delivered)}</td><td class="num">${n(d.failed)}</td><td class="num">${n(d.cod)}</td><td class="num">${n(d.fees)}</td><td class="num">${d.avg_minutes ? Math.round(d.avg_minutes) : '—'}</td></tr>`).join('')}
      </tbody></table>
      <h2>المناطق والمحافظات</h2>
      <table><thead><tr><th>المحافظة</th><th>أوردرات</th><th>مسلّمة</th><th>كاش محصّل</th><th>إيراد التوصيل</th></tr></thead><tbody>
      ${r.byGov.map(g => `<tr><td>${esc(g.gov_ar)}</td><td class="num">${n(g.orders)}</td><td class="num">${n(g.delivered)}</td><td class="num">${n(g.cod)}</td><td class="num">${n(g.fees)}</td></tr>`).join('')}
      </tbody></table>
      <div class="foot">مصاريف الفترة: ${n(r.expenses)} ${CUR} · صافي إيراد التوصيل بعد المصاريف: ${n(t.fees - r.expenses)} ${CUR} · Masar Delivery</div>
    </body></html>`;
  }
  if (kind === 'settlement') {
    const p = svc.settlementPreview(payload.driver_id, payload.day);
    return `<html dir="rtl"><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
      <div class="head"><div><div class="brand">MASAR · مسار</div><h1>تسوية حساب مندوب — ${esc(p.driver.name)}</h1>
      <div class="muted">${esc(p.day)} · كود ${esc(p.driver.code)} · ${esc(p.driver.phone)}</div></div>
      <div class="muted">${esc(company)}</div></div>
      <div class="kpis">
        <div class="kpi"><div class="l">أوردرات مسلّمة</div><div class="v num">${n(p.delivered)}</div></div>
        <div class="kpi"><div class="l">كاش محصّل</div><div class="v num">${n(p.cod)} ${CUR}</div></div>
        <div class="kpi"><div class="l">عمولة المندوب</div><div class="v num">${n(p.commission)} ${CUR}</div></div>
        <div class="kpi"><div class="l">مصاريف</div><div class="v num">${n(p.expenses)} ${CUR}</div></div>
        <div class="kpi"><div class="l">المستحق للشركة</div><div class="v num">${n(p.net_due)} ${CUR}</div></div>
      </div>
      <h2>الأوردرات المسلّمة</h2>
      <table><thead><tr><th>الكود</th><th>العميل</th><th>المنطقة</th><th>وقت التسليم</th><th>محصّل</th></tr></thead><tbody>
      ${p.orders.map(o => `<tr><td class="num">${esc(o.code)}</td><td>${esc(o.customer_name)}</td><td>${esc(o.area_ar || '')}</td><td class="num">${esc(o.delivered_at || '')}</td><td class="num">${n(o.collected_amount)}</td></tr>`).join('')}
      </tbody></table>
      <h2>المصاريف</h2>
      <table><thead><tr><th>النوع</th><th>المبلغ</th><th>ملاحظات</th></tr></thead><tbody>
      ${p.expenses_list.length ? p.expenses_list.map(e => `<tr><td>${e.kind === 'fuel' ? 'بنزين' : 'أخرى'}</td><td class="num">${n(e.amount)}</td><td>${esc(e.note || '')}</td></tr>`).join('') : '<tr><td colspan="3">لا يوجد</td></tr>'}
      </tbody></table>
      <div class="foot">توقيع المندوب: ____________________    توقيع المسؤول: ____________________</div>
    </body></html>`;
  }
  throw new Error('نوع PDF غير معروف / unknown pdf kind: ' + kind);
}

async function renderPdf(html) {
  const win = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { offscreen: true } });
  try {
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    await new Promise(r => setTimeout(r, 350));
    const buf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
    return buf;
  } finally { win.destroy(); }
}

async function exportFile(kind, filters, parentWin) {
  filters = filters || {};
  if (kind.startsWith('csv:')) {
    const { name, body } = csvFor(kind.slice(4), filters);
    const defaultPath = path.join(require('electron').app.getPath('documents'), name);
    if (process.env.MASAR_TEST_EXPORT_DIR) {
      const out = path.join(process.env.MASAR_TEST_EXPORT_DIR, name);
      fs.mkdirSync(process.env.MASAR_TEST_EXPORT_DIR, { recursive: true });
      fs.writeFileSync(out, body, 'utf8');
      return { ok: true, path: out };
    }
    const res = await dialog.showSaveDialog(parentWin, { title: 'حفظ CSV', defaultPath, filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(res.filePath, body, 'utf8');
    return { ok: true, path: res.filePath };
  }
  if (kind.startsWith('pdf:')) {
    const sub = kind.slice(4);
    const html = pdfHtml(sub, filters);
    const buf = await renderPdf(html);
    const rep = sub === 'report' ? svc.reports(filters) : null;
    const name = (sub === 'settlement'
      ? 'settlement-' + (filters.day || svc.todayLocal()) + '-driver-' + filters.driver_id
      : 'report-' + rep.from + '_' + rep.to) + '.pdf';
    if (process.env.MASAR_TEST_EXPORT_DIR) {
      const out = path.join(process.env.MASAR_TEST_EXPORT_DIR, name);
      fs.mkdirSync(process.env.MASAR_TEST_EXPORT_DIR, { recursive: true });
      fs.writeFileSync(out, buf);
      return { ok: true, path: out };
    }
    const res = await dialog.showSaveDialog(parentWin, { title: 'حفظ PDF', defaultPath: path.join(require('electron').app.getPath('documents'), name), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(res.filePath, buf);
    return { ok: true, path: res.filePath };
  }
  throw new Error('نوع غير معروف / unknown kind');
}

module.exports = { exportFile, csvFor, pdfHtml, renderPdf };
