import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money, num, timeOf } from '../i18n.jsx';
import { Card, Stat, Bars, Btn, Avatar, Progress, Empty, Select, useToast } from '../ui.jsx';

export default function Dashboard() {
  const { t, lang } = useLang();
  const { tick, openOrder, goto, refresh } = useApp();
  const toast = useToast();
  const [d, setD] = useState(null);

  useEffect(() => {
    (async () => {
      const r = await window.masar.call('dashboard');
      if (r.ok) setD(r.data);
    })();
  }, [tick]);

  if (!d) return <div className="page"><div className="empty">{t('جاري التحميل…', 'Loading…')}</div></div>;
  const k = d.kpi;
  const activeDrivers = d.drivers.filter((x) => x.status === 'active');

  async function assign(orderId, driverId) {
    if (!driverId) return;
    const r = await window.masar.call('orderAssign', orderId, Number(driverId));
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم توزيع الأوردر', 'Order assigned'), 'ok');
    refresh();
  }

  return (
    <div className="page" data-testid="dashboard">
      <div className="grid g5">
        <Stat icon="orders" label={t('أوردرات النهاردة', "Today's orders")} value={num(k.total)} sub={t('إجمالي مستلم اليوم', 'received today')} tone="accent" />
        <Stat icon="check" label={t('تم التسليم', 'Delivered')} value={num(k.delivered)} sub={t('كاش محصّل ', 'collected ') + money(k.cod_today, lang)} tone="green" />
        <Stat icon="truck" label={t('في الطريق', 'On the road')} value={num(k.on_road)} sub={t('أوردر مع المندوبين', 'with drivers now')} tone="teal" />
        <Stat icon="clock" label={t('محتاج توزيع', 'Needs dispatch')} value={num(k.new_orders)} sub={t('مستني مندوب', 'waiting for a driver')} />
        <Stat icon="alert" label={t('فشل التسليم', 'Failed')} value={num(k.failed)} sub={t('محتاج متابعة', 'needs follow-up')} />
      </div>

      <div className="grid g-2-1">
        <Card title={t('حركة آخر ٧ أيام', 'Last 7 days')}
          action={
            <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--muted)' }}>
              <span><span style={{ display: 'inline-block', width: 8, height: 8, background: '#d9d3c6', borderRadius: 2, marginInlineEnd: 5 }} />{t('مستلم', 'Received')}</span>
              <span><span style={{ display: 'inline-block', width: 8, height: 8, background: 'var(--accent)', borderRadius: 2, marginInlineEnd: 5 }} />{t('مسلّم', 'Delivered')}</span>
            </div>
          }>
          <Bars data={d.series} lang={lang} />
          <div className="grid g3" style={{ marginTop: 14 }}>
            <div className="kv"><span className="k">{t('متوسط زمن التسليم', 'Avg delivery time')}</span><span className="v">{d.avg_minutes} {t('دقيقة', 'min')}</span></div>
            <div className="kv"><span className="k">{t('كاش في الطريق', 'Cash on the road')}</span><span className="v">{money(d.open.cash_on_road, lang)}</span></div>
            <div className="kv"><span className="k">{t('إيراد توصيل اليوم', 'Delivery revenue today')}</span><span className="v">{money(k.fees_today, lang)}</span></div>
          </div>
        </Card>

        <Card title={t('كاش في إيد المندوبين', 'Cash in drivers hands')} action={<Btn variant="ghost" className="btn-sm" onClick={() => goto('settlements')}>{t('تسوية', 'Settle')}</Btn>}>
          {activeDrivers.length === 0 ? <Empty text={t('مفيش مندوبين في الشيفت', 'No drivers on shift')} /> : activeDrivers.map((x, i) => (
            <div className="drv-row" key={x.id}>
              <Avatar name={x.name} tone={i} />
              <div className="drv-meta">
                <b>{t(x.name, x.name_en || x.name)}</b>
                <span>{t(x.gov_ar, x.gov_en)} · {x.active_orders} {t('أوردر شغّال', 'active')}</span>
              </div>
              <div className="drv-num">
                <b style={{ fontSize: 13 }}>{money(x.cash_today, lang)}</b>
                <div className="tiny soft">{x.delivered_today} {t('تسليم', 'delivered')}</div>
              </div>
            </div>
          ))}
        </Card>
      </div>

      <div className="grid g-2-1">
        <Card title={t('أوردرات محتاجة توزيع', 'Waiting for dispatch')}
          action={<Btn variant="ghost" className="btn-sm" onClick={() => goto('board')}>{t('لوحة التوزيع', 'Board')}</Btn>}>
          {d.unassigned.length === 0 ? <Empty text={t('كل الأوردرات موزّعة', 'Everything is assigned')} /> : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr><th>{t('الكود', 'Code')}</th><th>{t('العميل', 'Customer')}</th><th>{t('المنطقة', 'Area')}</th><th>{t('المطلوب', 'To collect')}</th><th>{t('توزيع', 'Assign')}</th></tr>
                </thead>
                <tbody>
                  {d.unassigned.map((o) => (
                    <tr key={o.id} className="clickable" onClick={() => openOrder(o.id)}>
                      <td className="mono tiny">{o.code}</td>
                      <td><div className="strong">{o.customer_name}</div><div className="tiny muted">{o.items_text || o.customer_phone}</div></td>
                      <td className="tiny">{o.area_ar ? t(o.area_ar, o.area_en) : '—'}<div className="soft tiny">{t(o.gov_ar, o.gov_en)}</div></td>
                      <td className="num-cell strong">{money(o.total_due, lang)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Select value="" onChange={(e) => assign(o.id, e.target.value)} style={{ padding: '4px 8px', fontSize: 11.5 }}>
                          <option value="">{t('اختار مندوب', 'Pick driver')}</option>
                          {activeDrivers.map((x) => <option key={x.id} value={x.id}>{t(x.name, x.name_en || x.name)}</option>)}
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t('آخر الحركة', 'Live activity')}>
          {d.feed.map((f) => (
            <div className="feed-item" key={f.id}>
              <span className="feed-dot" style={{ background: f.type === 'delivered' ? 'var(--green)' : f.type === 'failed' ? 'var(--red)' : f.type === 'assigned' ? 'var(--teal)' : 'var(--accent)' }} />
              <div>
                <b>{f.order_code}</b> · {f.customer_name}
                <div className="tiny muted">{f.note}</div>
              </div>
              <span className="t">{timeOf(f.created_at)}</span>
            </div>
          ))}
        </Card>
      </div>

      <div className="grid g-1-2">
        <Card title={t('المناطق النشطة النهاردة', 'Busiest areas today')}>
          {d.areas.map((a) => (
            <div key={a.gov_ar} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span>{t(a.gov_ar, a.gov_en)}</span>
                <span className="muted">{a.orders} {t('أوردر', 'orders')}</span>
              </div>
              <Progress value={a.orders} max={Math.max(...d.areas.map((x) => x.orders))} />
            </div>
          ))}
        </Card>

        <Card title={t('حِمل المندوبين', 'Driver load')} action={<Btn variant="ghost" className="btn-sm" onClick={() => goto('drivers')}>{t('كل المندوبين', 'All drivers')}</Btn>}>
          <div className="grid g2">
            {d.drivers.map((x, i) => (
              <div className="drv-row" key={x.id} style={{ borderBottom: 0 }}>
                <Avatar name={x.name} tone={i} />
                <div className="drv-meta">
                  <b>{t(x.name, x.name_en || x.name)}</b>
                  <span>{x.code} · {x.status === 'active' ? t('في الشيفت', 'on shift') : t('خارج الشيفت', 'off')}</span>
                </div>
                <div className="drv-num" style={{ minWidth: 90 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                    <span className="tiny muted">{x.active_orders}</span>
                    <div style={{ width: 56 }}><Progress value={x.active_orders} max={6} tone={x.active_orders > 4 ? 'accent' : 'teal'} /></div>
                  </div>
                  <div className="tiny soft">{money(x.cash_today, lang)}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
