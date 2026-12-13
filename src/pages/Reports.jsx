import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money, num } from '../i18n.jsx';
import { Card, Btn, Bars, Progress, Icon, Empty, Input, useToast } from '../ui.jsx';

function iso(d) { return d.toISOString().slice(0, 10); }
function shift(n) { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }

export default function Reports() {
  const { t, lang } = useLang();
  const { tick } = useApp();
  const toast = useToast();
  const [from, setFrom] = useState(shift(-6));
  const [to, setTo] = useState(shift(0));
  const [r, setR] = useState(null);
  const [preset, setPreset] = useState('7');

  useEffect(() => {
    (async () => {
      const res = await window.masar.call('reports', { from, to });
      if (res.ok) setR(res.data);
    })();
  }, [from, to, tick]);

  function applyPreset(p) {
    setPreset(p);
    if (p === 'today') { setFrom(shift(0)); setTo(shift(0)); }
    if (p === '7') { setFrom(shift(-6)); setTo(shift(0)); }
    if (p === '30') { setFrom(shift(-29)); setTo(shift(0)); }
  }

  async function exportFile(kind, filters, label) {
    const res = await window.masar.exportFile(kind, filters);
    if (res.ok) toast.push(t('تم الحفظ', 'Saved') + ' — ' + res.path, 'ok');
    else if (!res.canceled) toast.push(res.error || t('فشل التصدير', 'Export failed'), 'err');
  }

  if (!r) return <div className="page"><div className="empty">{t('جاري التحميل…', 'Loading…')}</div></div>;
  const tt = r.totals;
  const success = tt.orders ? Math.round((tt.delivered / tt.orders) * 100) : 0;
  const net = Number(tt.fees || 0) - Number(r.expenses || 0);
  const maxDrv = Math.max(1, ...r.byDriver.map((d) => d.delivered || 0));

  return (
    <div className="page" data-testid="reports-page">
      <Card>
        <div className="filters">
          <div className="seg" data-testid="range-seg">
            <button className={preset === 'today' ? 'on' : ''} onClick={() => applyPreset('today')}>{t('النهاردة', 'Today')}</button>
            <button className={preset === '7' ? 'on' : ''} onClick={() => applyPreset('7')}>{t('٧ أيام', '7 days')}</button>
            <button className={preset === '30' ? 'on' : ''} onClick={() => applyPreset('30')}>{t('٣٠ يوم', '30 days')}</button>
          </div>
          <span className="tiny muted">{t('من', 'From')}</span>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset('custom'); }} style={{ width: 150 }} />
          <span className="tiny muted">{t('إلى', 'To')}</span>
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset('custom'); }} style={{ width: 150 }} />
          <div style={{ marginInlineStart: 'auto', display: 'flex', gap: 8 }}>
            <Btn variant="ghost" icon="download" onClick={() => exportFile('csv:orders', { from, to })}>{t('أوردرات CSV', 'Orders CSV')}</Btn>
            <Btn variant="ghost" icon="download" onClick={() => exportFile('csv:performance', { from, to })}>{t('أداء CSV', 'Performance CSV')}</Btn>
            <Btn variant="primary" icon="printer" onClick={() => exportFile('pdf:report', { from, to })} testid="export-pdf">{t('تقرير PDF', 'Report PDF')}</Btn>
          </div>
        </div>
      </Card>

      <div className="grid g5">
        <div className="stat"><div className="stat-ico"><Icon name="orders" size={18} /></div>
          <div className="stat-label">{t('أوردرات الفترة', 'Orders in range')}</div><div className="stat-value">{num(tt.orders)}</div>
          <div className="stat-sub">{r.from} → {r.to}</div></div>
        <div className="stat tone-green"><div className="stat-ico"><Icon name="check" size={18} /></div>
          <div className="stat-label">{t('تم التسليم', 'Delivered')}</div><div className="stat-value">{num(tt.delivered)}</div>
          <div className="stat-sub">{success}% {t('نسبة نجاح', 'success rate')}</div></div>
        <div className="stat tone-accent"><div className="stat-ico"><Icon name="cash" size={18} /></div>
          <div className="stat-label">{t('كاش محصّل', 'Cash collected')}</div><div className="stat-value" style={{ fontSize: 20 }}>{money(tt.cod, lang)}</div>
          <div className="stat-sub">{t('قيمة البضاعة', 'goods')} {money(tt.goods, lang)}</div></div>
        <div className="stat tone-teal"><div className="stat-ico"><Icon name="truck" size={18} /></div>
          <div className="stat-label">{t('إيراد التوصيل', 'Delivery revenue')}</div><div className="stat-value" style={{ fontSize: 20 }}>{money(tt.fees, lang)}</div>
          <div className="stat-sub">{t('بعد المصاريف', 'after expenses')} {money(net, lang)}</div></div>
        <div className="stat"><div className="stat-ico"><Icon name="clock" size={18} /></div>
          <div className="stat-label">{t('متوسط زمن التسليم', 'Avg delivery')}</div><div className="stat-value">{tt.avg_minutes ? Math.round(tt.avg_minutes) : 0}</div>
          <div className="stat-sub">{t('دقيقة', 'minutes')}</div></div>
      </div>

      <div className="grid g-2-1">
        <Card title={t('الأوردرات يوم بيوم', 'Orders by day')}>
          <Bars data={r.byDay.map((d) => ({ day: d.day, created: d.orders, delivered: d.delivered }))} lang={lang} />
        </Card>
        <Card title={t('مصادر الأوردرات', 'Order sources')}>
          {r.bySource.map((s) => (
            <div key={s.source} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span>{s.source === 'phone' ? t('تليفون', 'Phone') : s.source === 'whatsapp' ? t('واتساب', 'WhatsApp') : t('يدوي', 'Manual')}</span>
                <span className="muted">{s.n}</span>
              </div>
              <Progress value={s.n} max={tt.orders} tone="teal" />
            </div>
          ))}
          <div className="kv" style={{ marginTop: 10 }}><span className="k">{t('مصاريف الفترة', 'Expenses in range')}</span><span className="v">{money(r.expenses, lang)}</span></div>
        </Card>
      </div>

      <Card title={t('أداء المندوبين', 'Driver performance')} action={<Btn variant="ghost" className="btn-sm" icon="download" onClick={() => exportFile('csv:performance', { from, to })}>CSV</Btn>}>
        <div className="tbl-wrap">
          <table className="tbl" data-testid="performance-table">
            <thead><tr>
              <th>{t('المندوب', 'Driver')}</th><th>{t('أوردرات', 'Orders')}</th><th>{t('مسلّمة', 'Delivered')}</th>
              <th>{t('فاشلة', 'Failed')}</th><th>{t('كاش محصّل', 'Cash')}</th><th>{t('قيمة التوصيل', 'Fees')}</th>
              <th>{t('متوسط الوقت', 'Avg time')}</th><th style={{ width: 140 }}>{t('الحِمل', 'Load')}</th></tr></thead>
            <tbody>
              {r.byDriver.map((d) => (
                <tr key={d.id}>
                  <td className="strong tiny">{t(d.name, d.name_en || d.name)} <span className="soft mono">{d.code}</span></td>
                  <td className="num-cell">{d.orders}</td>
                  <td className="num-cell" style={{ color: 'var(--green)' }}>{d.delivered}</td>
                  <td className="num-cell" style={{ color: d.failed ? 'var(--red)' : 'var(--muted)' }}>{d.failed}</td>
                  <td className="num-cell">{money(d.cod, lang)}</td>
                  <td className="num-cell">{money(d.fees, lang)}</td>
                  <td className="num-cell">{d.avg_minutes ? Math.round(d.avg_minutes) + ' ' + t('د', 'm') : '—'}</td>
                  <td><Progress value={d.delivered || 0} max={maxDrv} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid g2">
        <Card title={t('المناطق والمحافظات', 'Areas & governorates')} action={<Btn variant="ghost" className="btn-sm" icon="download" onClick={() => exportFile('csv:areas', { from, to })}>CSV</Btn>}>
          <table className="tbl">
            <thead><tr><th>{t('المحافظة', 'Governorate')}</th><th>{t('أوردرات', 'Orders')}</th><th>{t('مسلّمة', 'Delivered')}</th><th>{t('كاش', 'Cash')}</th><th>{t('توصيل', 'Fees')}</th></tr></thead>
            <tbody>
              {r.byGov.map((g) => (
                <tr key={g.gov_ar}>
                  <td className="tiny strong">{t(g.gov_ar, g.gov_en)}</td>
                  <td className="num-cell">{g.orders}</td>
                  <td className="num-cell">{g.delivered}</td>
                  <td className="num-cell">{money(g.cod, lang)}</td>
                  <td className="num-cell">{money(g.fees, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={t('التسويات المقفولة في الفترة', 'Closed settlements in range')}>
          {r.settlements.length === 0 ? <Empty text={t('مفيش تسويات مقفولة', 'No closed settlements')} /> : (
            <table className="tbl">
              <thead><tr><th>{t('اليوم', 'Day')}</th><th>{t('المندوب', 'Driver')}</th><th>{t('كاش', 'Cash')}</th><th>{t('المستحق', 'Due')}</th></tr></thead>
              <tbody>
                {r.settlements.map((s) => (
                  <tr key={s.id}>
                    <td className="tiny mono">{s.day}</td>
                    <td className="tiny">{s.driver_name}</td>
                    <td className="num-cell">{money(s.cod_collected, lang)}</td>
                    <td className="num-cell strong">{money(s.net_due, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
