import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money } from '../i18n.jsx';
import { Btn, Icon, Select, useToast, Avatar } from '../ui.jsx';

const COLS = [
  { id: 'new', dot: '#9aa1ad', ar: 'جديد', en: 'New' },
  { id: 'assigned', dot: 'var(--teal)', ar: 'مُوزّع', en: 'Assigned' },
  { id: 'out_for_delivery', dot: 'var(--amber)', ar: 'في الطريق', en: 'On the road' },
  { id: 'delivered', dot: 'var(--green)', ar: 'تم التسليم', en: 'Delivered' },
  { id: 'failed', dot: 'var(--red)', ar: 'فشل', en: 'Failed' }
];

export default function Board() {
  const { t, lang } = useLang();
  const { tick, meta, openOrder, refresh } = useApp();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [dragId, setDragId] = useState(null);
  const [over, setOver] = useState(null);
  const [assignFor, setAssignFor] = useState(null);
  const [driverFilter, setDriverFilter] = useState('');

  async function load() {
    const r = await window.masar.call('ordersList', { status: ['new', 'assigned', 'out_for_delivery', 'delivered', 'failed'], limit: 400 });
    if (r.ok) setRows(r.data.orders);
  }
  useEffect(() => { load(); }, [tick]);

  const today = new Date().toISOString().slice(0, 10);
  const byCol = useMemo(() => {
    const m = {};
    for (const c of COLS) m[c.id] = [];
    for (const o of rows) {
      if (!m[o.status]) continue;
      if ((o.status === 'delivered' || o.status === 'failed') && String(o.delivered_at || o.failed_at || '').slice(0, 10) !== today) continue;
      if (driverFilter && String(o.driver_id) !== String(driverFilter)) continue;
      m[o.status].push(o);
    }
    return m;
  }, [rows, driverFilter, today]);

  async function setStatus(id, status, extra) {
    const r = await window.masar.call('orderSetStatus', id, status, extra || {});
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم تحديث حالة الأوردر', 'Order status updated'), 'ok');
    refresh(); load();
  }

  async function assign(id, driverId) {
    const r = await window.masar.call('orderAssign', id, Number(driverId));
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم التوزيع', 'Assigned'), 'ok');
    setAssignFor(null); refresh(); load();
  }

  function onDrop(colId) {
    setOver(null);
    const o = rows.find((x) => x.id === dragId);
    setDragId(null);
    if (!o || o.status === colId) return;
    if (colId === 'new') { toast.push(t('مش ممكن ترجّع الأوردر لـ«جديد»', 'Cannot move back to New'), 'err'); return; }
    if (!o.driver_id && ['assigned', 'out_for_delivery', 'delivered'].includes(colId)) { setAssignFor({ order: o, then: colId }); return; }
    if (colId === 'delivered') return setStatus(o.id, 'delivered', { collected_amount: o.cod_amount });
    if (colId === 'failed') return setStatus(o.id, 'failed', { fail_reason: 'فشل التسليم من لوحة التوزيع' });
    return setStatus(o.id, colId, {});
  }

  return (
    <div className="page" data-testid="board-page">
      <div className="hint-strip">
        <Icon name="board" size={16} />
        {t('اسحب الأوردر بين الأعمدة لتغيير حالته، أو وزّعه على مندوب من القائمة.', 'Drag an order between columns to change its status, or assign a driver.')}
        <div style={{ marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="tiny">{t('مندوب', 'Driver')}</span>
          <Select value={driverFilter} onChange={(e) => setDriverFilter(e.target.value)} style={{ width: 170, flex: '0 0 170px', padding: '5px 9px', fontSize: 12 }}>
            <option value="">{t('الكل', 'All')}</option>
            {meta.drivers.map((d) => <option key={d.id} value={d.id}>{t(d.name, d.name_en || d.name)}</option>)}
          </Select>
        </div>
      </div>

      <div className="board">
        {COLS.map((c) => (
          <div key={c.id} className={'col' + (over === c.id ? ' over' : '')}
            onDragOver={(e) => { e.preventDefault(); setOver(c.id); }}
            onDragLeave={() => setOver((x) => (x === c.id ? null : x))}
            onDrop={() => onDrop(c.id)}
            data-testid={'col-' + c.id}>
            <div className="col-head">
              <span className="col-dot" style={{ background: c.dot }} />
              {t(c.ar, c.en)}
              <span className="n">{byCol[c.id].length}</span>
            </div>
            {byCol[c.id].length === 0 ? <div className="tiny soft" style={{ padding: '10px 4px', textAlign: 'center' }}>{t('فاضي', 'Empty')}</div> : null}
            {byCol[c.id].map((o) => (
              <div key={o.id} className={'ocard' + (dragId === o.id ? ' dragging' : '')}
                draggable
                onDragStart={() => setDragId(o.id)}
                onDragEnd={() => setDragId(null)}
                onClick={() => openOrder(o.id)}
                data-testid={'card-' + o.code}>
                <div className="code">{o.code} · {o.created_at.slice(11, 16)}</div>
                <div className="cust">{o.customer_name}</div>
                <div className="addr">{o.area_ar ? t(o.area_ar, o.area_en) : t(o.gov_ar, o.gov_en)} · {String(o.address).slice(0, 34)}</div>
                <div className="foot">
                  {o.driver_name ? <span className="drv-tag"><Icon name="user" size={10} />{t(o.driver_name, o.driver_name_en || o.driver_name)}</span>
                    : <span className="drv-tag" style={{ color: 'var(--accent)' }}>{t('بدون مندوب', 'No driver')}</span>}
                  <span className="amt">{money(o.total_due, lang)}</span>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {assignFor ? (
        <div className="modal-wrap">
          <div className="modal-backdrop" onClick={() => setAssignFor(null)} />
          <div className="modal" style={{ width: 380 }}>
            <header className="modal-head"><div><h2>{t('اختار مندوب', 'Pick a driver')}</h2><p>{assignFor.order.code} · {assignFor.order.customer_name}</p></div></header>
            <div className="modal-body">
              {meta.drivers.filter((d) => d.status === 'active').map((d, i) => (
                <div key={d.id} className="drv-row" style={{ cursor: 'pointer' }} onClick={() => assign(assignFor.order.id, d.id)}>
                  <Avatar name={d.name} tone={i} />
                  <div className="drv-meta"><b>{t(d.name, d.name_en || d.name)}</b><span>{d.code}</span></div>
                  <Icon name="arrow" size={15} />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
