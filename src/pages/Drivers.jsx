import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money } from '../i18n.jsx';
import { Btn, Avatar, Badge, statusLabel, Modal, Field, Input, Select, useToast, Icon } from '../ui.jsx';

export default function Drivers() {
  const { t, lang } = useLang();
  const { tick, meta, refresh, goto } = useApp();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);

  async function load() {
    const r = await window.masar.call('driversList');
    if (r.ok) setRows(r.data);
  }
  useEffect(() => { load(); }, [tick]);

  async function toggle(d) {
    const r = await window.masar.call('driverSetStatus', d.id, d.status === 'active' ? 'off' : 'active');
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(d.status === 'active' ? t('المندوب خرج من الشيفت', 'Driver is off shift') : t('المندوب دخل الشيفت', 'Driver is on shift'), 'ok');
    refresh(); load();
  }

  async function save(form) {
    const r = await window.masar.call('driverSave', form);
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم حفظ بيانات المندوب', 'Driver saved'), 'ok');
    setEdit(null); refresh(); load();
  }

  function settle(d) {
    localStorage.setItem('masar.settleDriver', String(d.id));
    goto('settlements');
  }

  const active = rows.filter((d) => d.status === 'active');
  const cashTotal = rows.reduce((s, d) => s + Number(d.cash_in_hand || 0), 0);

  return (
    <div className="page" data-testid="drivers-page">
      <div className="grid g4">
        <div className="stat tone-teal"><div className="stat-ico"><Icon name="drivers" size={18} /></div>
          <div className="stat-label">{t('في الشيفت', 'On shift')}</div><div className="stat-value">{active.length}</div>
          <div className="stat-sub">{t('من إجمالي ', 'of ') + rows.length}</div></div>
        <div className="stat tone-green"><div className="stat-ico"><Icon name="cash" size={18} /></div>
          <div className="stat-label">{t('كاش في إيد المندوبين', 'Cash in hand')}</div><div className="stat-value">{money(cashTotal, lang)}</div>
          <div className="stat-sub">{t('لسه ما اتسوّاش', 'not settled yet')}</div></div>
        <div className="stat"><div className="stat-ico"><Icon name="truck" size={18} /></div>
          <div className="stat-label">{t('أوردرات شغّالة', 'Active orders')}</div><div className="stat-value">{rows.reduce((s, d) => s + Number(d.active_orders || 0), 0)}</div>
          <div className="stat-sub">{t('مع كل المندوبين', 'across drivers')}</div></div>
        <div className="stat tone-accent"><div className="stat-ico"><Icon name="check" size={18} /></div>
          <div className="stat-label">{t('تسليمات النهاردة', 'Deliveries today')}</div><div className="stat-value">{rows.reduce((s, d) => s + Number(d.delivered_today || 0), 0)}</div>
          <div className="stat-sub">{t('كل المندوبين', 'all drivers')}</div></div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="section-title" style={{ flex: 1 }}>{t('كل المندوبين', 'All drivers')}<span className="line" /></div>
        <Btn variant="primary" icon="plus" onClick={() => setEdit({})} testid="add-driver">{t('مندوب جديد', 'New driver')}</Btn>
      </div>

      <div className="grid g3">
        {rows.map((d, i) => (
          <div key={d.id} className={'drv-card' + (d.status === 'off' ? ' off' : '')} data-testid={'driver-' + d.code}>
            <div className="drv-card-top">
              <Avatar name={d.name} tone={i} />
              <div className="drv-meta" style={{ flex: 1 }}>
                <b>{t(d.name, d.name_en || d.name)}</b>
                <span>{d.code} · {d.phone}</span>
              </div>
              <Badge status={d.status}>{statusLabel(d.status, t)[0]}</Badge>
            </div>
            <div className="drv-stats">
              <div className="drv-stat"><div className="l">{t('شغّال', 'Active')}</div><div className="v">{d.active_orders}</div></div>
              <div className="drv-stat"><div className="l">{t('تسليم النهاردة', 'Today')}</div><div className="v">{d.delivered_today}</div></div>
              <div className="drv-stat"><div className="l">{t('كاش', 'Cash')}</div><div className="v" style={{ fontSize: 12 }}>{money(d.cash_in_hand, lang)}</div></div>
            </div>
            <div className="tiny muted" style={{ marginBottom: 10 }}>
              {d.gov_ar ? t(d.gov_ar, d.gov_en) : '—'} {d.area_ar ? '· ' + t(d.area_ar, d.area_en) : ''} · {d.vehicle} · {t('عمولة', 'commission')} {d.commission_rate}%
            </div>
            <div style={{ display: 'flex', gap: 7 }}>
              <Btn variant="ghost" className="btn-sm" icon="settle" onClick={() => settle(d)}>{t('تسوية اليوم', "Today's settlement")}</Btn>
              <Btn variant="ghost" className="btn-sm" onClick={() => setEdit(d)}>{t('تعديل', 'Edit')}</Btn>
              <Btn variant={d.status === 'active' ? 'danger' : 'soft'} className="btn-sm" onClick={() => toggle(d)}>
                {d.status === 'active' ? t('إنهاء الشيفت', 'End shift') : t('بدء الشيفت', 'Start shift')}
              </Btn>
            </div>
          </div>
        ))}
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} width={560}
        title={edit?.id ? t('تعديل مندوب', 'Edit driver') : t('مندوب جديد', 'New driver')}
        footer={<>
          <Btn variant="ghost" onClick={() => setEdit(null)}>{t('إلغاء', 'Cancel')}</Btn>
          <Btn variant="primary" icon="check" onClick={() => save(edit)}>{t('حفظ', 'Save')}</Btn>
        </>}>
        {edit ? (
          <div className="form-grid">
            <Field label={t('الاسم', 'Name')}><Input value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={t('الاسم بالإنجليزي', 'English name')}><Input value={edit.name_en || ''} onChange={(e) => setEdit({ ...edit, name_en: e.target.value })} /></Field>
            <Field label={t('التليفون', 'Phone')}><Input value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label={t('الكود', 'Code')} hint={t('يستخدمه المندوب في الدخول', 'used to sign in')}>
              <Input value={edit.code || ''} onChange={(e) => setEdit({ ...edit, code: e.target.value })} disabled={!!edit.id} />
            </Field>
            <Field label={t('الرقم السري', 'PIN')}><Input value={edit.pin || '1234'} onChange={(e) => setEdit({ ...edit, pin: e.target.value })} /></Field>
            <Field label={t('المركبة', 'Vehicle')}>
              <Select value={edit.vehicle || 'motorcycle'} onChange={(e) => setEdit({ ...edit, vehicle: e.target.value })}>
                <option value="motorcycle">{t('موتوسيكل', 'Motorcycle')}</option>
                <option value="pickup">{t('نصف نقل', 'Pickup')}</option>
                <option value="van">{t('فان', 'Van')}</option>
                <option value="car">{t('عربية', 'Car')}</option>
              </Select>
            </Field>
            <Field label={t('المحافظة', 'Governorate')}>
              <Select value={edit.gov_id || ''} onChange={(e) => setEdit({ ...edit, gov_id: Number(e.target.value) })}>
                <option value="">—</option>
                {meta.governorates.map((g) => <option key={g.id} value={g.id}>{t(g.name_ar, g.name_en)}</option>)}
              </Select>
            </Field>
            <Field label={t('نسبة العمولة %', 'Commission %')}>
              <Input type="number" value={edit.commission_rate || 5} onChange={(e) => setEdit({ ...edit, commission_rate: Number(e.target.value) })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
