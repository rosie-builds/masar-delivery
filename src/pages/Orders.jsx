import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money } from '../i18n.jsx';
import { Card, Badge, statusLabel, Btn, Icon, Empty, Input, Select, useToast } from '../ui.jsx';

const STATUSES = ['all', 'new', 'assigned', 'out_for_delivery', 'delivered', 'failed', 'cancelled'];

export default function Orders() {
  const { t, lang } = useLang();
  const { tick, meta, openOrder, openNewOrder } = useApp();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [gov, setGov] = useState('');
  const [driver, setDriver] = useState('');
  const [day, setDay] = useState('');

  async function load() {
    const r = await window.masar.call('ordersList', {
      status, q: q || undefined, gov_id: gov || undefined, driver_id: driver || undefined, day: day || undefined, limit: 300
    });
    if (r.ok) { setRows(r.data.orders); setCounts(r.data.counts); }
  }
  useEffect(() => { load(); }, [tick, status, q, gov, driver, day]);

  async function quickAssign(id, driverId) {
    if (!driverId) return;
    const r = await window.masar.call('orderAssign', id, Number(driverId));
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم التوزيع', 'Assigned'), 'ok');
    load();
  }

  const total = rows.reduce((s, o) => s + Number(o.total_due || 0), 0);
  const cod = rows.reduce((s, o) => s + (o.status === 'delivered' ? Number(o.collected_amount || 0) : 0), 0);

  return (
    <div className="page" data-testid="orders-page">
      <Card pad={false}>
        <div style={{ padding: 14, borderBottom: '1px solid var(--line-2)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="filters">
            <div className="search-box">
              <Icon name="search" size={15} />
              <Input placeholder={t('ابحث بكود الأوردر أو اسم العميل أو التليفون', 'Search code, customer or phone')} value={q} onChange={(e) => setQ(e.target.value)} data-testid="orders-search" />
            </div>
            <Select value={gov} onChange={(e) => setGov(e.target.value)} style={{ width: 150 }}>
              <option value="">{t('كل المحافظات', 'All governorates')}</option>
              {meta.governorates.map((g) => <option key={g.id} value={g.id}>{t(g.name_ar, g.name_en)}</option>)}
            </Select>
            <Select value={driver} onChange={(e) => setDriver(e.target.value)} style={{ width: 160 }}>
              <option value="">{t('كل المندوبين', 'All drivers')}</option>
              {meta.drivers.map((d) => <option key={d.id} value={d.id}>{t(d.name, d.name_en || d.name)}</option>)}
            </Select>
            <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} style={{ width: 150 }} />
            {(q || gov || driver || day || status !== 'all') ? (
              <Btn variant="ghost" icon="refresh" onClick={() => { setQ(''); setGov(''); setDriver(''); setDay(''); setStatus('all'); }}>{t('مسح', 'Clear')}</Btn>
            ) : null}
            <Btn variant="primary" icon="plus" onClick={openNewOrder} style={{ marginInlineStart: 'auto' }}>{t('أوردر جديد', 'New order')}</Btn>
          </div>
          <div className="chip-row" data-testid="status-chips">
            {STATUSES.map((s) => (
              <button key={s} className={'chip' + (status === s ? ' on' : '')} onClick={() => setStatus(s)}>
                {s === 'all' ? t('الكل', 'All') : statusLabel(s, t)[0]}
                <b>{s === 'all' ? Object.values(counts).reduce((a, b) => a + b, 0) : (counts[s] || 0)}</b>
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? <Empty text={t('مفيش أوردرات بالفلتر ده', 'No orders match this filter')} /> : (
          <div className="tbl-wrap" style={{ maxHeight: 'calc(100vh - 300px)' }}>
            <table className="tbl" data-testid="orders-table">
              <thead>
                <tr>
                  <th>{t('الكود', 'Code')}</th><th>{t('العميل', 'Customer')}</th><th>{t('المكان', 'Location')}</th>
                  <th>{t('المندوب', 'Driver')}</th><th>{t('الإجمالي', 'Total')}</th><th>{t('الحالة', 'Status')}</th><th>{t('وقت الاستلام', 'Received')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => openOrder(o.id)}>
                    <td className="mono tiny strong">{o.code}</td>
                    <td>
                      <div className="strong">{o.customer_name}</div>
                      <div className="tiny muted mono">{o.customer_phone}</div>
                    </td>
                    <td className="tiny">{o.area_ar ? t(o.area_ar, o.area_en) : '—'}<div className="soft tiny">{t(o.gov_ar, o.gov_en)}</div></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {o.driver_id ? (
                        <span className="tiny">{t(o.driver_name, o.driver_name_en || o.driver_name)}</span>
                      ) : (
                        <Select value="" onChange={(e) => quickAssign(o.id, e.target.value)} style={{ padding: '3px 7px', fontSize: 11 }}>
                          <option value="">{t('توزيع', 'Assign')}</option>
                          {meta.drivers.filter((d) => d.status === 'active').map((d) => <option key={d.id} value={d.id}>{t(d.name, d.name_en || d.name)}</option>)}
                        </Select>
                      )}
                    </td>
                    <td className="num-cell strong">{money(o.total_due, lang)}</td>
                    <td><Badge status={o.status}>{statusLabel(o.status, t)[0]}</Badge></td>
                    <td className="tiny muted mono">{o.created_at.slice(5, 16)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ display: 'flex', gap: 22, padding: '11px 16px', borderTop: '1px solid var(--line-2)', fontSize: 12, color: 'var(--muted)' }}>
          <span>{rows.length} {t('أوردر', 'orders')}</span>
          <span>{t('إجمالي القيمة', 'Total value')}: <b style={{ color: 'var(--text)' }}>{money(total, lang)}</b></span>
          <span>{t('محصّل', 'Collected')}: <b style={{ color: 'var(--green)' }}>{money(cod, lang)}</b></span>
        </div>
      </Card>
    </div>
  );
}
