import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LangProvider, useLang, money } from './i18n.jsx';
import { Icon, Btn, ToastProvider, statusLabel } from './ui.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Orders from './pages/Orders.jsx';
import Board from './pages/Board.jsx';
import Drivers from './pages/Drivers.jsx';
import Settlements from './pages/Settlements.jsx';
import Expenses from './pages/Expenses.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';
import OrderForm from './components/OrderForm.jsx';
import OrderDetail from './components/OrderDetail.jsx';

export const AppCtx = createContext({});
export const useApp = () => useContext(AppCtx);

const NAV = [
  { id: 'dashboard', ar: 'لوحة التحكم', en: 'Dashboard', icon: 'dashboard' },
  { id: 'orders', ar: 'الأوردرات', en: 'Orders', icon: 'orders' },
  { id: 'board', ar: 'لوحة التوزيع', en: 'Dispatch board', icon: 'board' },
  { id: 'drivers', ar: 'المندوبين', en: 'Drivers', icon: 'drivers' },
  { id: 'settlements', ar: 'تسويات الحساب', en: 'Settlements', icon: 'settle' },
  { id: 'expenses', ar: 'المصاريف والبنزين', en: 'Expenses & fuel', icon: 'expenses' },
  { id: 'reports', ar: 'التقارير', en: 'Reports', icon: 'reports' },
  { id: 'settings', ar: 'الإعدادات', en: 'Settings', icon: 'settings' }
];

function Shell() {
  const { t, lang, setLang } = useLang();
  const [route, setRoute] = useState('dashboard');
  const [meta, setMeta] = useState(null);
  const [info, setInfo] = useState(null);
  const [tick, setTick] = useState(0);
  const [newOrder, setNewOrder] = useState(false);
  const [orderId, setOrderId] = useState(null);

  const refresh = useCallback(async () => {
    const r = await window.masar.call('meta');
    if (r.ok) setMeta(r.data);
    setTick((x) => x + 1);
  }, []);

  useEffect(() => {
    refresh();
    window.masar.info().then(setInfo);
    const off = window.masar.onDataChanged(() => setTick((x) => x + 1));
    return off;
  }, [refresh]);

  const ctx = useMemo(() => ({
    meta, info, tick, refresh, t, lang,
    openOrder: setOrderId,
    openNewOrder: () => setNewOrder(true),
    goto: setRoute
  }), [meta, info, tick, refresh, t, lang]);

  if (!meta) {
    return <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--muted)' }}>{t('جاري التحميل…', 'Loading…')}</div>;
  }

  const nav = NAV.find((n) => n.id === route) || NAV[0];
  const ip = info?.ips?.[0]?.address;
  const today = new Date();
  const dateLabel = today.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  const pages = { dashboard: Dashboard, orders: Orders, board: Board, drivers: Drivers, settlements: Settlements, expenses: Expenses, reports: Reports, settings: Settings };
  const Page = pages[route];

  return (
    <AppCtx.Provider value={ctx}>
      <div className="app">
        <aside className="side">
          <div className="brand">
            <div className="brand-mark"><Icon name="truck" size={20} /></div>
            <div className="brand-text">
              <b>{t(meta.settings.company_name || 'مسار للتوصيل', meta.settings.company_name_en || 'Masar Delivery')}</b>
              <span>Masar Ops</span>
            </div>
          </div>
          <nav className="nav">
            {NAV.map((n) => (
              <button key={n.id} className={'nav-item' + (route === n.id ? ' on' : '')} onClick={() => setRoute(n.id)} data-testid={'nav-' + n.id}>
                <Icon name={n.icon} size={17} />
                <span>{t(n.ar, n.en)}</span>
              </button>
            ))}
            <div className="nav-sep">{t('تطبيق المندوب', 'Driver app')}</div>
            <button className="nav-item" onClick={() => setRoute('settings')}>
              <Icon name="wifi" size={17} />
              <span>{t('ربط الموبايل', 'Pair phone')}</span>
            </button>
          </nav>
          <div className="side-foot">
            <div className="pair-card">
              <b><span className="pair-dot" /> {t('سيرفر المندوب شغّال', 'Driver server online')}</b>
              <div className="addr">http://{ip || '127.0.0.1'}:{info?.apiPort || 7717}/driver</div>
              <div style={{ marginTop: 4 }}>{t('المندوب يفتح الرابط من الموبايل على نفس الواي فاي', 'Drivers open this on the phone, same Wi-Fi')}</div>
            </div>
          </div>
        </aside>

        <div className="main">
          <header className="top">
            <div>
              <h1>{t(nav.ar, nav.en)}</h1>
              <div className="sub">{t(meta.settings.company_name, meta.settings.company_name_en)} · {t('إدارة أوردرات وتوزيع وتحصيل', 'Orders, dispatch and cash collection')}</div>
            </div>
            <div className="top-right">
              <div className="date-chip"><Icon name="clock" size={14} />{dateLabel}</div>
              <div className="lang-toggle">
                <button className={lang === 'ar' ? 'on' : ''} onClick={() => setLang('ar')}>عربي</button>
                <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} data-testid="lang-en">EN</button>
              </div>
              <Btn variant="primary" icon="plus" onClick={() => setNewOrder(true)} testid="new-order">{t('أوردر جديد', 'New order')}</Btn>
            </div>
          </header>
          <div className="content">
            <Page />
          </div>
        </div>

        <OrderForm open={newOrder} onClose={() => setNewOrder(false)} meta={meta} onSaved={() => setTick((x) => x + 1)} />
        <OrderDetail orderId={orderId} onClose={() => setOrderId(null)} meta={meta} onChanged={() => setTick((x) => x + 1)} />
      </div>
    </AppCtx.Provider>
  );
}

export default function App() {
  return (
    <LangProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </LangProvider>
  );
}
