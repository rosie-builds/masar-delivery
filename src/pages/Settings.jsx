import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { useLang, money } from '../i18n.jsx';
import { Card, Btn, Field, Input, Icon, useToast, Badge, statusLabel } from '../ui.jsx';

export default function Settings() {
  const { t, lang } = useLang();
  const { meta, info, refresh } = useApp();
  const toast = useToast();
  const [s, setS] = useState(meta.settings);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setS(meta.settings); }, [meta.settings]);

  async function save() {
    setBusy(true);
    const r = await window.masar.call('saveSettings', s);
    setBusy(false);
    if (!r.ok) { toast.push(r.error, 'err'); return; }
    toast.push(t('تم حفظ الإعدادات', 'Settings saved'), 'ok');
    refresh();
  }

  const url = `http://${info?.ips?.[0]?.address || '127.0.0.1'}:${info?.apiPort || 7717}/driver`;

  return (
    <div className="page" data-testid="settings-page">
      <div className="grid g2">
        <Card title={t('بيانات الشركة', 'Company profile')}
          action={<Btn variant="primary" icon="check" onClick={save} disabled={busy} testid="save-settings">{t('حفظ', 'Save')}</Btn>}>
          <div className="form-grid">
            <Field label={t('اسم الشركة بالعربي', 'Company name (Arabic)')}>
              <Input value={s.company_name || ''} onChange={(e) => setS({ ...s, company_name: e.target.value })} />
            </Field>
            <Field label={t('اسم الشركة بالإنجليزي', 'Company name (English)')}>
              <Input value={s.company_name_en || ''} onChange={(e) => setS({ ...s, company_name_en: e.target.value })} />
            </Field>
            <Field label={t('تليفون', 'Phone')}>
              <Input value={s.phone || ''} onChange={(e) => setS({ ...s, phone: e.target.value })} />
            </Field>
            <Field label={t('العملة', 'Currency')}>
              <Input value={s.currency || 'EGP'} onChange={(e) => setS({ ...s, currency: e.target.value })} />
            </Field>
            <Field label={t('العنوان', 'Address')} wide>
              <Input value={s.address || ''} onChange={(e) => setS({ ...s, address: e.target.value })} />
            </Field>
            <Field label={t('قيمة التوصيل الافتراضية', 'Default delivery fee')}>
              <Input type="number" value={s.default_fee || ''} onChange={(e) => setS({ ...s, default_fee: e.target.value })} />
            </Field>
            <Field label={t('بورت سيرفر المندوب', 'Driver server port')} hint={t('يحتاج إعادة تشغيل', 'needs a restart')}>
              <Input type="number" value={s.api_port || ''} onChange={(e) => setS({ ...s, api_port: e.target.value })} />
            </Field>
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="pair-box">
            <h3>{t('ربط تطبيق المندوب', 'Pair the driver app')}</h3>
            <div className="tiny" style={{ opacity: .8 }}>
              {t('المندوب يفتح الرابط ده من موبايله على نفس شبكة الواي فاي، أو يكتبه في تطبيق الأندرويد.', 'The driver opens this on the phone on the same Wi-Fi, or types it into the Android app.')}
            </div>
            <div className="pair-url" data-testid="pair-url">{url}</div>
            <div className="pair-row">
              <Icon name="wifi" size={13} />
              {info?.ips?.length > 1 ? t('عناوين الشبكة: ', 'LAN addresses: ') + info.ips.map((i) => i.address).join(' · ') : t('التليفون والكمبيوتر لازم يكونوا على نفس الشبكة', 'Phone and PC must share the network')}
            </div>
          </div>

          <Card title={t('دخول المندوبين', 'Driver access')}>
            <table className="tbl">
              <thead><tr><th>{t('الكود', 'Code')}</th><th>{t('المندوب', 'Driver')}</th><th>{t('الرقم السري', 'PIN')}</th><th>{t('الحالة', 'Status')}</th></tr></thead>
              <tbody>
                {meta.drivers.map((d) => (
                  <tr key={d.id}>
                    <td className="mono strong tiny">{d.code}</td>
                    <td className="tiny">{t(d.name, d.name_en || d.name)}</td>
                    <td className="mono tiny">{d.pin}</td>
                    <td><Badge status={d.status}>{statusLabel(d.status, t)[0]}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>

      <div className="grid g2">
        <Card title={t('المحافظات وأسعار التوصيل', 'Governorates & fees')}>
          <table className="tbl">
            <thead><tr><th>{t('المحافظة', 'Governorate')}</th><th>{t('قيمة التوصيل', 'Fee')}</th><th>{t('مناطق', 'Areas')}</th></tr></thead>
            <tbody>
              {meta.governorates.map((g) => (
                <tr key={g.id}>
                  <td className="tiny strong">{t(g.name_ar, g.name_en)}</td>
                  <td className="num-cell">{money(g.default_fee, lang)}</td>
                  <td className="num-cell">{meta.areas.filter((a) => a.gov_id === g.id).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={t('عن البرنامج', 'About')}>
          <div className="kv"><span className="k">{t('الإصدار', 'Version')}</span><span className="v">{info?.version || '1.0.0'}</span></div>
          <div className="kv"><span className="k">{t('قاعدة البيانات', 'Database')}</span><span className="v tiny" style={{ direction: 'ltr' }}>masar.db (SQLite)</span></div>
          <div className="kv"><span className="k">{t('مسار البيانات', 'Data folder')}</span><span className="v tiny" style={{ direction: 'ltr', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>{info?.userData}</span></div>
          <div className="kv"><span className="k">{t('سيرفر المندوب', 'Driver server')}</span><span className="v">:{info?.apiPort}</span></div>
          <div className="hint-strip" style={{ marginTop: 12 }}>
            <Icon name="layers" size={16} />
            {t('البرنامج بيشتغل أوفلاين بالكامل؛ السيرفر المحلي للتطبيق المندوب بس.', 'The desktop app is fully offline; the local server only serves the driver app.')}
          </div>
        </Card>
      </div>
    </div>
  );
}
