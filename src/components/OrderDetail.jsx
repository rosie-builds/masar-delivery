import React, { useCallback, useEffect, useState } from 'react';
import { useLang, money } from '../i18n.jsx';
import { Drawer, Btn, Badge, statusLabel, Select, Input, Icon, useToast } from '../ui.jsx';

export default function OrderDetail({ orderId, onClose, meta, onChanged }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [mode, setMode] = useState(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    if (!orderId) return;
    const r = await window.masar.call('orderGet', orderId);
    if (r.ok) { setData(r.data); setAmount(String(r.data.order.cod_amount || 0)); }
  }, [orderId]);

  useEffect(() => { load(); setMode(null); }, [load]);

  async function call(method, ...args) {
    const r = await window.masar.call(method, ...args);
    if (!r.ok) { toast.push(r.error, 'err'); return false; }
    toast.push(t('تم تحديث الأوردر', 'Order updated'), 'ok');
    await load();
    onChanged && onChanged();
    setMode(null);
    return true;
  }

  if (!orderId) return null;
  const o = data?.order;

  return (
    <Drawer open={!!orderId} onClose={onClose} width={480}>
      {!o ? <div className="empty">{t('جاري التحميل…', 'Loading…')}</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }} data-testid="order-detail">
          <header className="modal-head" style={{ borderRadius: 0 }}>
            <div>
              <div className="tiny soft mono">{o.code} · {o.created_at}</div>
              <h2 style={{ marginTop: 3 }}>{o.customer_name}</h2>
              <div style={{ marginTop: 5 }}><Badge status={o.status}>{statusLabel(o.status, t)[0]}</Badge></div>
            </div>
            <button className="icon-btn" onClick={onClose} data-testid="close-detail"><Icon name="x" size={18} /></button>
          </header>

          <div className="modal-body" style={{ flex: 1 }}>
            <div className="kv"><span className="k">{t('التليفون', 'Phone')}</span><span className="v mono">{o.customer_phone}</span></div>
            <div className="kv"><span className="k">{t('المحافظة', 'Governorate')}</span><span className="v">{t(o.gov_ar, o.gov_en)}</span></div>
            <div className="kv"><span className="k">{t('المنطقة', 'Area')}</span><span className="v">{o.area_ar ? t(o.area_ar, o.area_en) : '—'}</span></div>
            <div className="kv"><span className="k">{t('العنوان', 'Address')}</span><span className="v" style={{ maxWidth: 240, textAlign: 'end' }}>{o.address}</span></div>
            <div className="kv"><span className="k">{t('الطلب', 'Items')}</span><span className="v">{o.items_text || '—'}</span></div>
            <div className="kv"><span className="k">{t('المصدر', 'Source')}</span><span className="v">{o.source === 'phone' ? t('تليفون', 'Phone') : o.source === 'whatsapp' ? t('واتساب', 'WhatsApp') : t('يدوي', 'Manual')}</span></div>
            {o.notes ? <div className="kv"><span className="k">{t('ملاحظات', 'Notes')}</span><span className="v">{o.notes}</span></div> : null}

            <div className="section-title" style={{ marginTop: 14 }}>{t('الحساب', 'Money')}<span className="line" /></div>
            <div className="kv"><span className="k">{t('قيمة البضاعة', 'Items value')}</span><span className="v">{money(o.items_total, lang)}</span></div>
            <div className="kv"><span className="k">{t('قيمة التوصيل', 'Delivery fee')}</span><span className="v">{money(o.delivery_fee, lang)}</span></div>
            <div className="kv"><span className="k">{t('طريقة الدفع', 'Payment')}</span><span className="v">{o.payment_method === 'cod' ? t('تحصيل كاش', 'Cash on delivery') : t('مدفوع مقدمًا', 'Prepaid')}</span></div>
            <div className="kv total"><span className="k">{t('المطلوب تحصيله', 'To collect')}</span><span className="v">{money(o.payment_method === 'cod' ? o.total_due : 0, lang)}</span></div>
            {o.status === 'delivered' ? <div className="kv"><span className="k">{t('المحصّل فعليًا', 'Collected')}</span><span className="v" style={{ color: 'var(--green)' }}>{money(o.collected_amount, lang)}</span></div> : null}

            <div className="section-title" style={{ marginTop: 16 }}>{t('المندوب', 'Driver')}<span className="line" /></div>
            <Select value={o.driver_id || ''} data-testid="assign-select"
              onChange={(e) => e.target.value && call('orderAssign', o.id, Number(e.target.value))}>
              <option value="">{t('غير مُوزّع', 'Unassigned')}</option>
              {meta.drivers.filter((d) => d.status === 'active' || d.id === o.driver_id).map((d) => (
                <option key={d.id} value={d.id}>{d.code} — {t(d.name, d.name_en || d.name)}</option>
              ))}
            </Select>

            <div className="section-title" style={{ marginTop: 16 }}>{t('سجل الأوردر', 'Timeline')}<span className="line" /></div>
            <div className="timeline">
              {data.events.map((e) => (
                <div className="tl-item" key={e.id}>
                  <span className={'tl-dot ' + e.type} />
                  <div className="tl-body">
                    <b>{statusLabel(e.type, t)[0]}</b> — {e.note}
                    <div className="tl-time">{e.created_at} · {e.actor}</div>
                  </div>
                </div>
              ))}
            </div>

            {mode === 'deliver' ? (
              <div style={{ background: 'var(--green-soft)', borderRadius: 10, padding: 12, marginTop: 12 }}>
                <div className="field-label">{t('المبلغ المحصّل من العميل', 'Amount collected')}</div>
                <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="collect-input" />
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <Btn variant="primary" icon="check" testid="confirm-deliver"
                    onClick={() => call('orderSetStatus', o.id, 'delivered', { collected_amount: Number(amount) })}>
                    {t('تأكيد التسليم', 'Confirm delivery')}
                  </Btn>
                  <Btn variant="ghost" onClick={() => setMode(null)}>{t('رجوع', 'Back')}</Btn>
                </div>
              </div>
            ) : null}

            {mode === 'fail' ? (
              <div style={{ background: 'var(--red-soft)', borderRadius: 10, padding: 12, marginTop: 12 }}>
                <div className="field-label">{t('سبب الفشل', 'Failure reason')}</div>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('العميل رفض / العنوان غلط', 'Refused / wrong address')} data-testid="fail-input" />
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <Btn variant="danger" icon="x" testid="confirm-fail"
                    onClick={() => call('orderSetStatus', o.id, 'failed', { fail_reason: reason || 'غير محدد' })}>
                    {t('تأكيد الفشل', 'Confirm failure')}
                  </Btn>
                  <Btn variant="ghost" onClick={() => setMode(null)}>{t('رجوع', 'Back')}</Btn>
                </div>
              </div>
            ) : null}
          </div>

          <footer className="modal-foot" style={{ borderRadius: 0 }}>
            {o.status === 'assigned' ? (
              <Btn variant="ghost" icon="truck" testid="btn-road"
                onClick={() => call('orderSetStatus', o.id, 'out_for_delivery', {})}>
                {t('خرج للتسليم', 'Out for delivery')}
              </Btn>
            ) : null}
            {o.status === 'out_for_delivery' ? (
              <>
                <Btn variant="ghost" icon="x" onClick={() => setMode('fail')}>{t('فشل التسليم', 'Failed')}</Btn>
                <Btn variant="primary" icon="check" testid="btn-deliver" onClick={() => setMode('deliver')}>{t('تم التسليم', 'Delivered')}</Btn>
              </>
            ) : null}
            {o.status === 'new' ? (
              <span className="tiny muted">{t('وزّع الأوردر على مندوب من القائمة فوق', 'Assign a driver above')}</span>
            ) : null}
            {['delivered', 'failed', 'cancelled'].includes(o.status) ? (
              <span className="tiny muted">{t('الأوردر مقفول', 'Order closed')}</span>
            ) : null}
          </footer>
        </div>
      )}
    </Drawer>
  );
}
