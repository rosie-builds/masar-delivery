import React, { useEffect, useMemo, useState } from 'react';
import { useLang, money } from '../i18n.jsx';
import { Modal, Btn, Field, Input, Select, useToast } from '../ui.jsx';

const SOURCES = [
  { id: 'phone', ar: 'تليفون', en: 'Phone' },
  { id: 'whatsapp', ar: 'واتساب', en: 'WhatsApp' },
  { id: 'manual', ar: 'يدوي', en: 'Manual' }
];

export default function OrderForm({ open, onClose, onSaved, meta, defaultDriver }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setF({
      source: 'phone', customer_name: '', customer_phone: '', gov_id: meta.governorates[0]?.id || 1,
      area_id: '', address: '', items_text: '', items_total: '', delivery_fee: meta.settings.default_fee || 40,
      payment_method: 'cod', priority: 0, driver_id: defaultDriver || '', notes: ''
    });
  }, [open, meta, defaultDriver]);

  const areas = useMemo(
    () => meta.areas.filter((a) => Number(a.gov_id) === Number(f.gov_id)),
    [meta.areas, f.gov_id]
  );

  const total = (Number(f.items_total) || 0) + (Number(f.delivery_fee) || 0);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function save() {
    setBusy(true);
    const r = await window.masar.call('orderCreate', {
      ...f,
      items_total: Number(f.items_total) || 0,
      delivery_fee: Number(f.delivery_fee) || 0,
      area_id: f.area_id || null,
      driver_id: f.driver_id || null
    });
    setBusy(false);
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم استلام الأوردر ', 'Order created ') + r.data.order.code, 'ok');
    onSaved && onSaved(r.data.order);
    onClose();
  }

  return (
    <Modal
      open={open} onClose={onClose} width={720} testid="order-form"
      title={t('أوردر جديد', 'New order')}
      subtitle={t('استلام أوردر من تليفون أو واتساب أو إدخال يدوي', 'Take an order from phone, WhatsApp or manual entry')}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>{t('إلغاء', 'Cancel')}</Btn>
          <Btn variant="primary" icon="check" onClick={save} disabled={busy} testid="save-order">
            {t('حفظ الأوردر', 'Save order')}
          </Btn>
        </>
      }
    >
      <div className="form-grid">
        <div className="wide">
          <span className="field-label">{t('مصدر الأوردر', 'Order source')}</span>
          <div className="seg" style={{ marginTop: 6 }} data-testid="source-seg">
            {SOURCES.map((s) => (
              <button key={s.id} className={f.source === s.id ? 'on' : ''} onClick={() => setF((x) => ({ ...x, source: s.id }))}>
                {t(s.ar, s.en)}
              </button>
            ))}
          </div>
        </div>

        <Field label={t('اسم العميل', 'Customer name')}>
          <Input value={f.customer_name || ''} onChange={set('customer_name')} placeholder={t('مثال: أحمد سمير', 'e.g. Ahmed Samir')} data-testid="f-name" />
        </Field>
        <Field label={t('تليفون العميل', 'Customer phone')}>
          <Input value={f.customer_phone || ''} onChange={set('customer_phone')} placeholder="010xxxxxxxx" data-testid="f-phone" />
        </Field>

        <Field label={t('المحافظة', 'Governorate')}>
          <Select value={f.gov_id || ''} onChange={(e) => setF((s) => ({ ...s, gov_id: Number(e.target.value), area_id: '' }))} data-testid="f-gov">
            {meta.governorates.map((g) => <option key={g.id} value={g.id}>{t(g.name_ar, g.name_en)}</option>)}
          </Select>
        </Field>
        <Field label={t('المنطقة', 'Area')}>
          <Select value={f.area_id || ''} onChange={set('area_id')} data-testid="f-area">
            <option value="">{t('اختر المنطقة', 'Select area')}</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{t(a.name_ar, a.name_en)}</option>)}
          </Select>
        </Field>

        <Field label={t('العنوان بالتفصيل', 'Full address')} wide>
          <Input value={f.address || ''} onChange={set('address')} placeholder={t('شارع، مبنى، دور، علامة مميزة', 'Street, building, floor, landmark')} data-testid="f-address" />
        </Field>

        <Field label={t('وصف الطلب', 'Items')}>
          <Input value={f.items_text || ''} onChange={set('items_text')} placeholder={t('٢ تيشيرت + بنطلون', '2 t-shirts + trousers')} data-testid="f-items-text" />
        </Field>
        <Field label={t('قيمة البضاعة', 'Items value')}>
          <Input type="number" value={f.items_total || ''} onChange={set('items_total')} placeholder="0" data-testid="f-items" />
        </Field>

        <Field label={t('قيمة التوصيل', 'Delivery fee')} hint={t('بتتحدد تلقائيًا من المحافظة', 'Auto-filled from governorate')}>
          <Input type="number" value={f.delivery_fee || ''} onChange={set('delivery_fee')} data-testid="f-fee" />
        </Field>
        <Field label={t('طريقة الدفع', 'Payment')}>
          <div className="seg" style={{ marginTop: 2 }} data-testid="pay-seg">
            <button className={f.payment_method === 'cod' ? 'on' : ''} onClick={() => setF((s) => ({ ...s, payment_method: 'cod' }))}>
              {t('تحصيل كاش', 'Cash on delivery')}
            </button>
            <button className={f.payment_method === 'prepaid' ? 'on' : ''} onClick={() => setF((s) => ({ ...s, payment_method: 'prepaid' }))}>
              {t('مدفوع مقدمًا', 'Prepaid')}
            </button>
          </div>
        </Field>

        <Field label={t('توزيع على مندوب (اختياري)', 'Assign driver (optional)')}>
          <Select value={f.driver_id || ''} onChange={set('driver_id')} data-testid="f-driver">
            <option value="">{t('سيبها للتوزيع', 'Leave for dispatch')}</option>
            {meta.drivers.filter((d) => d.status === 'active').map((d) => (
              <option key={d.id} value={d.id}>{d.code} — {t(d.name, d.name_en || d.name)}</option>
            ))}
          </Select>
        </Field>
        <Field label={t('ملاحظات', 'Notes')}>
          <Input value={f.notes || ''} onChange={set('notes')} placeholder={t('الاتصال قبل الوصول', 'Call before arrival')} />
        </Field>

        <div className="wide" style={{ background: 'var(--paper)', borderRadius: 10, padding: '10px 12px', display: 'flex', gap: 18, alignItems: 'center' }}>
          <span className="tiny muted">{t('الإجمالي المستحق على العميل', 'Total due from customer')}</span>
          <b style={{ marginInlineStart: 'auto', fontSize: 17 }} data-testid="order-total">
            {money(f.payment_method === 'cod' ? total : 0, lang)}
          </b>
          {f.payment_method === 'prepaid' ? <span className="badge b-done">{t('مدفوع', 'Prepaid')}</span> : null}
        </div>
      </div>
    </Modal>
  );
}
