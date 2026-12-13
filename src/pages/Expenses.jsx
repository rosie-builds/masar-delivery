import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money } from '../i18n.jsx';
import { Card, Btn, Field, Input, Select, Modal, Empty, Icon, useToast } from '../ui.jsx';

export default function Expenses() {
  const { t, lang } = useLang();
  const { tick, meta, refresh } = useApp();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [driver, setDriver] = useState('');
  const [kind, setKind] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [add, setAdd] = useState(null);

  async function load() {
    const r = await window.masar.call('expensesList', { driver_id: driver || undefined, kind: kind || undefined, from: from || undefined, to: to || undefined });
    if (r.ok) setRows(r.data);
  }
  useEffect(() => { load(); }, [tick, driver, kind, from, to]);

  async function save() {
    const r = await window.masar.call('expenseCreate', add);
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم تسجيل المصروف', 'Expense recorded'), 'ok');
    setAdd(null); refresh(); load();
  }

  async function remove(id) {
    const r = await window.masar.call('expenseRemove', id);
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم حذف المصروف', 'Expense deleted'), 'ok');
    refresh(); load();
  }

  async function exportCsv() {
    const r = await window.masar.exportFile('csv:expenses', { driver_id: driver || undefined, from: from || undefined, to: to || undefined });
    if (r.ok) toast.push(t('تم حفظ الملف', 'File saved') + ' — ' + r.path, 'ok');
    else if (!r.canceled) toast.push(r.error, 'err');
  }

  const totalFuel = rows.filter((r) => r.kind === 'fuel').reduce((s, r) => s + Number(r.amount), 0);
  const totalOther = rows.filter((r) => r.kind !== 'fuel').reduce((s, r) => s + Number(r.amount), 0);

  return (
    <div className="page" data-testid="expenses-page">
      <div className="grid g4">
        <div className="stat tone-accent"><div className="stat-ico"><Icon name="fuel" size={18} /></div>
          <div className="stat-label">{t('بنزين', 'Fuel')}</div><div className="stat-value">{money(totalFuel, lang)}</div>
          <div className="stat-sub">{rows.filter((r) => r.kind === 'fuel').length} {t('عملية', 'entries')}</div></div>
        <div className="stat"><div className="stat-ico"><Icon name="cash" size={18} /></div>
          <div className="stat-label">{t('مصاريف أخرى', 'Other expenses')}</div><div className="stat-value">{money(totalOther, lang)}</div>
          <div className="stat-sub">{t('باركينج، رسوم، صيانة', 'parking, fees, maintenance')}</div></div>
        <div className="stat tone-green"><div className="stat-ico"><Icon name="reports" size={18} /></div>
          <div className="stat-label">{t('الإجمالي', 'Total')}</div><div className="stat-value">{money(totalFuel + totalOther, lang)}</div>
          <div className="stat-sub">{t('في الفلتر الحالي', 'in this filter')}</div></div>
        <div className="stat tone-teal"><div className="stat-ico"><Icon name="drivers" size={18} /></div>
          <div className="stat-label">{t('مندوبين عندهم مصاريف', 'Drivers with expenses')}</div>
          <div className="stat-value">{new Set(rows.map((r) => r.driver_id)).size}</div>
          <div className="stat-sub">{t('من إجمالي ', 'of ') + meta.drivers.length}</div></div>
      </div>

      <Card pad={false}>
        <div className="filters" style={{ padding: 14, borderBottom: '1px solid var(--line-2)' }}>
          <Select value={driver} onChange={(e) => setDriver(e.target.value)} style={{ width: 170 }}>
            <option value="">{t('كل المندوبين', 'All drivers')}</option>
            {meta.drivers.map((d) => <option key={d.id} value={d.id}>{t(d.name, d.name_en || d.name)}</option>)}
          </Select>
          <Select value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: 140 }}>
            <option value="">{t('كل الأنواع', 'All kinds')}</option>
            <option value="fuel">{t('بنزين', 'Fuel')}</option>
            <option value="other">{t('أخرى', 'Other')}</option>
          </Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: 150 }} />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: 150 }} />
          <Btn variant="ghost" icon="download" onClick={exportCsv}>{t('CSV', 'CSV')}</Btn>
          <Btn variant="primary" icon="plus" style={{ marginInlineStart: 'auto' }} onClick={() => setAdd({ kind: 'fuel', amount: '', note: '', spent_at: new Date().toISOString().slice(0, 10), driver_id: meta.drivers[0]?.id })} testid="add-expense">
            {t('مصروف جديد', 'New expense')}
          </Btn>
        </div>

        {rows.length === 0 ? <Empty text={t('مفيش مصاريف في الفترة دي', 'No expenses in this range')} /> : (
          <div className="tbl-wrap">
            <table className="tbl" data-testid="expenses-table">
              <thead><tr><th>{t('التاريخ', 'Date')}</th><th>{t('المندوب', 'Driver')}</th><th>{t('النوع', 'Kind')}</th><th>{t('المبلغ', 'Amount')}</th><th>{t('ملاحظات', 'Notes')}</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="mono tiny">{r.spent_at}</td>
                    <td className="tiny strong">{r.driver_name ? t(r.driver_name, r.driver_name_en || r.driver_name) : '—'}</td>
                    <td><span className={'badge ' + (r.kind === 'fuel' ? 'b-road' : 'b-new')}>{r.kind === 'fuel' ? t('بنزين', 'Fuel') : t('أخرى', 'Other')}</span></td>
                    <td className="num-cell strong">{money(r.amount, lang)}</td>
                    <td className="tiny muted">{r.note || '—'}</td>
                    <td><button className="icon-btn" onClick={() => remove(r.id)} title={t('حذف', 'Delete')}><Icon name="x" size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={!!add} onClose={() => setAdd(null)} width={520} title={t('مصروف جديد', 'New expense')}
        footer={<>
          <Btn variant="ghost" onClick={() => setAdd(null)}>{t('إلغاء', 'Cancel')}</Btn>
          <Btn variant="primary" icon="check" onClick={save} testid="save-expense">{t('حفظ', 'Save')}</Btn>
        </>}>
        {add ? (
          <div className="form-grid">
            <Field label={t('المندوب', 'Driver')}>
              <Select value={add.driver_id || ''} onChange={(e) => setAdd({ ...add, driver_id: Number(e.target.value) })}>
                {meta.drivers.map((d) => <option key={d.id} value={d.id}>{t(d.name, d.name_en || d.name)}</option>)}
              </Select>
            </Field>
            <Field label={t('النوع', 'Kind')}>
              <Select value={add.kind} onChange={(e) => setAdd({ ...add, kind: e.target.value })}>
                <option value="fuel">{t('بنزين', 'Fuel')}</option>
                <option value="other">{t('أخرى', 'Other')}</option>
              </Select>
            </Field>
            <Field label={t('المبلغ', 'Amount')}><Input type="number" value={add.amount} onChange={(e) => setAdd({ ...add, amount: e.target.value })} data-testid="expense-amount" /></Field>
            <Field label={t('التاريخ', 'Date')}><Input type="date" value={add.spent_at} onChange={(e) => setAdd({ ...add, spent_at: e.target.value })} /></Field>
            <Field label={t('ملاحظات', 'Notes')} wide><Input value={add.note} onChange={(e) => setAdd({ ...add, note: e.target.value })} placeholder={t('بنزين الصبح', 'Morning fuel')} /></Field>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
