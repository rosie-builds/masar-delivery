import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money } from '../i18n.jsx';
import { Card, Btn, Badge, statusLabel, Select, Input, Empty, Icon, useToast, Avatar } from '../ui.jsx';

export default function Settlements() {
  const { t, lang } = useLang();
  const { tick, meta, refresh } = useApp();
  const toast = useToast();
  const [driverId, setDriverId] = useState('');
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [preview, setPreview] = useState(null);
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const pending = localStorage.getItem('masar.settleDriver');
    if (pending) { setDriverId(pending); localStorage.removeItem('masar.settleDriver'); }
  }, []);

  async function loadList() {
    const r = await window.masar.call('settlementsList', {});
    if (r.ok) setList(r.data);
  }
  useEffect(() => { loadList(); }, [tick]);

  async function loadPreview() {
    if (!driverId) { setPreview(null); return; }
    const r = await window.masar.call('settlementPreview', Number(driverId), day);
    if (r.ok) setPreview(r.data);
  }
  useEffect(() => { loadPreview(); }, [driverId, day, tick]);

  async function create() {
    setBusy(true);
    const r = await window.masar.call('settlementCreate', Number(driverId), day, null);
    setBusy(false);
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم إنشاء التسوية', 'Settlement created'), 'ok');
    refresh(); loadList(); loadPreview();
  }

  async function close(id) {
    const r = await window.masar.call('settlementClose', id, null);
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم قفل التسوية', 'Settlement closed'), 'ok');
    refresh(); loadList(); loadPreview();
  }

  async function pdf(driver, d) {
    const r = await window.masar.exportFile('pdf:settlement', { driver_id: driver, day: d });
    if (r.ok) toast.push(t('تم حفظ الـPDF', 'PDF saved') + ' — ' + r.path, 'ok');
    else if (!r.canceled) toast.push(r.error || t('فشل التصدير', 'Export failed'), 'err');
  }

  const p = preview;

  return (
    <div className="page" data-testid="settlements-page">
      <div className="grid g-1-2">
        <Card title={t('تسوية حساب مندوب', 'Driver settlement')}>
          <div className="form-grid">
            <label className="field">
              <span className="field-label">{t('المندوب', 'Driver')}</span>
              <Select value={driverId} onChange={(e) => setDriverId(e.target.value)} data-testid="settle-driver">
                <option value="">{t('اختار مندوب', 'Pick a driver')}</option>
                {meta.drivers.map((d) => <option key={d.id} value={d.id}>{d.code} — {t(d.name, d.name_en || d.name)}</option>)}
              </Select>
            </label>
            <label className="field">
              <span className="field-label">{t('اليوم', 'Day')}</span>
              <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} data-testid="settle-day" />
            </label>
          </div>

          {!p ? <Empty text={t('اختار مندوب لعرض حساب اليوم', 'Pick a driver to preview the day')} /> : (
            <div style={{ marginTop: 14 }} data-testid="settle-preview">
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                <Avatar name={p.driver.name} tone={2} />
                <div className="drv-meta"><b>{t(p.driver.name, p.driver.name_en || p.driver.name)}</b><span>{p.driver.code} · {p.day}</span></div>
                {p.existing ? <Badge status={p.existing.status}>{statusLabel(p.existing.status, t)[0]}</Badge> : null}
              </div>
              <div className="kv"><span className="k">{t('أوردرات مسلّمة', 'Delivered orders')}</span><span className="v">{p.delivered}</span></div>
              <div className="kv"><span className="k">{t('أوردرات فاشلة', 'Failed orders')}</span><span className="v">{p.failed}</span></div>
              <div className="kv"><span className="k">{t('كاش محصّل من العملاء', 'Cash collected')}</span><span className="v">{money(p.cod, lang)}</span></div>
              <div className="kv"><span className="k">{t('قيمة التوصيل', 'Delivery value')}</span><span className="v">{money(p.fees, lang)}</span></div>
              <div className="kv"><span className="k">{t('عمولة المندوب', 'Driver commission')} ({p.driver.commission_rate}%)</span><span className="v" style={{ color: 'var(--red)' }}>− {money(p.commission, lang)}</span></div>
              <div className="kv"><span className="k">{t('مصاريف وبنزين', 'Expenses & fuel')}</span><span className="v" style={{ color: 'var(--red)' }}>− {money(p.expenses, lang)}</span></div>
              <div className="kv total"><span className="k">{t('المستحق للشركة', 'Due to company')}</span><span className="v" style={{ color: 'var(--accent)' }}>{money(p.net_due, lang)}</span></div>

              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                {!p.existing ? (
                  <Btn variant="primary" icon="check" onClick={create} disabled={busy} testid="create-settlement">{t('إنشاء تسوية', 'Create settlement')}</Btn>
                ) : p.existing.status === 'open' ? (
                  <Btn variant="dark" icon="check" onClick={() => close(p.existing.id)} testid="close-settlement">{t('قفل التسوية', 'Close settlement')}</Btn>
                ) : null}
                <Btn variant="ghost" icon="printer" onClick={() => pdf(Number(driverId), day)} testid="settle-pdf">{t('طباعة PDF', 'Print PDF')}</Btn>
              </div>
            </div>
          )}
        </Card>

        <Card title={t('التسويات المسجّلة', 'Settlements log')} action={<Btn variant="ghost" className="btn-sm" icon="refresh" onClick={loadList}>{t('تحديث', 'Refresh')}</Btn>}>
          {list.length === 0 ? <Empty text={t('مفيش تسويات بعد', 'No settlements yet')} /> : (
            <div className="tbl-wrap" style={{ maxHeight: 420 }}>
              <table className="tbl">
                <thead><tr>
                  <th>{t('اليوم', 'Day')}</th><th>{t('المندوب', 'Driver')}</th><th>{t('مسلّمة', 'Delivered')}</th>
                  <th>{t('كاش', 'Cash')}</th><th>{t('عمولة', 'Commission')}</th><th>{t('مصاريف', 'Expenses')}</th>
                  <th>{t('المستحق', 'Due')}</th><th>{t('الحالة', 'Status')}</th><th /></tr></thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <td className="mono tiny">{s.day}</td>
                      <td className="tiny strong">{t(s.driver_name, s.driver_name_en || s.driver_name)}</td>
                      <td className="num-cell">{s.orders_delivered}</td>
                      <td className="num-cell">{money(s.cod_collected, lang)}</td>
                      <td className="num-cell muted">{money(s.commission, lang)}</td>
                      <td className="num-cell muted">{money(s.expenses_total, lang)}</td>
                      <td className="num-cell strong">{money(s.net_due, lang)}</td>
                      <td><Badge status={s.status}>{statusLabel(s.status, t)[0]}</Badge></td>
                      <td>
                        <div style={{ display: 'flex', gap: 5 }}>
                          {s.status === 'open' ? <Btn variant="ghost" className="btn-sm" onClick={() => close(s.id)}>{t('قفل', 'Close')}</Btn> : null}
                          <button className="icon-btn" title="PDF" onClick={() => pdf(s.driver_id, s.day)}><Icon name="printer" size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {p && p.orders.length > 0 ? (
        <Card title={t('أوردرات اليوم المسلّمة', 'Delivered orders that day')}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>{t('الكود', 'Code')}</th><th>{t('العميل', 'Customer')}</th><th>{t('المنطقة', 'Area')}</th><th>{t('وقت التسليم', 'Delivered at')}</th><th>{t('محصّل', 'Collected')}</th><th>{t('حالة التسوية', 'Settlement')}</th></tr></thead>
              <tbody>
                {p.orders.map((o) => (
                  <tr key={o.id}>
                    <td className="mono tiny">{o.code}</td>
                    <td className="tiny">{o.customer_name}</td>
                    <td className="tiny muted">{o.area_ar ? t(o.area_ar, o.area_en) : '—'}</td>
                    <td className="tiny mono">{String(o.delivered_at || '').slice(11, 16)}</td>
                    <td className="num-cell strong">{money(o.collected_amount, lang)}</td>
                    <td className="tiny">{o.settlement_id ? t('مضمومة لتسوية', 'In settlement') : t('مفتوحة', 'Open')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
