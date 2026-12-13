import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getBase, setBase, getDriver, saveSession, clearSession } from './api.js';

const money = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ج.م';

function Pin({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
    </svg>
  );
}

export default function App() {
  const [base, setBaseState] = useState(getBase());
  const [driver, setDriver] = useState(getDriver());
  const [screen, setScreen] = useState(getDriver() ? 'app' : 'login');
  const [toast, setToast] = useState(null);

  const notify = useCallback((msg, kind = 'ok') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), kind === 'err' ? 5000 : 2600);
  }, []);

  if (screen === 'setup') return <Setup base={base} onSaved={(b) => { setBase(b); setBaseState(b); setScreen('login'); }} />;
  if (!driver) return <Login base={base} onBase={setBaseState} onDone={(t, d) => { saveSession(t, d); setDriver(d); setScreen('app'); }} notify={notify} toast={toast} />;
  return <Main driver={driver} base={base} notify={notify} toast={toast} onLogout={() => { clearSession(); setDriver(null); setScreen('login'); }} />;
}

function Toast({ toast }) {
  if (!toast) return null;
  return <div className={'toast ' + (toast.kind === 'err' ? 'toast-err' : '')}>{toast.msg}</div>;
}

function Setup({ base, onSaved }) {
  const [v, setV] = useState(base || 'http://192.168.1.10:7717');
  return (
    <div className="wrap center">
      <div className="brand-block">
        <div className="logo"><Pin size={26} /></div>
        <h1>مسار</h1>
        <p>Masar Driver</p>
      </div>
      <div className="card">
        <h2>عنوان سيرفر الشركة</h2>
        <p className="muted">اكتب عنوان الكمبيوتر اللي عليه برنامج الشركة، زي ما هو ظاهر في شاشة الإعدادات.</p>
        <input value={v} onChange={(e) => setV(e.target.value)} dir="ltr" placeholder="http://192.168.1.10:7717" />
        <button className="primary" onClick={() => onSaved(v)}>حفظ ومتابعة</button>
      </div>
    </div>
  );
}

function Login({ base, onBase, onDone, notify, toast }) {
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [showBase, setShowBase] = useState(!base);

  async function submit(e) {
    e && e.preventDefault();
    if (!base) { setShowBase(true); notify('اكتب عنوان السيرفر الأول', 'err'); return; }
    setBusy(true);
    try {
      const r = await api.login(code.trim().toUpperCase(), pin.trim());
      onDone(r.token, r.driver);
    } catch (err) {
      notify(err.message, 'err');
    } finally { setBusy(false); }
  }

  return (
    <div className="wrap center">
      <Toast toast={toast} />
      <div className="brand-block">
        <div className="logo"><Pin size={26} /></div>
        <h1>مسار</h1>
        <p>تطبيق المندوب · Masar Driver</p>
      </div>

      <form className="card" onSubmit={submit}>
        <h2>تسجيل دخول المندوب</h2>
        <label>كود المندوب</label>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="DR-01" dir="ltr" autoCapitalize="characters" data-testid="code" />
        <label>الرقم السري</label>
        <input value={pin} onChange={(e) => setPin(e.target.value)} placeholder="••••" type="password" inputMode="numeric" data-testid="pin" />
        <button className="primary" disabled={busy} data-testid="login-btn">{busy ? 'جاري الدخول…' : 'دخول'}</button>
        <button type="button" className="link" onClick={() => setShowBase((x) => !x)}>
          {showBase ? 'إخفاء عنوان السيرفر' : 'تغيير عنوان السيرفر'}
        </button>
        {showBase ? (
          <input value={base} onChange={(e) => onBase(e.target.value)} onBlur={(e) => setBase(e.target.value)} dir="ltr" placeholder="http://192.168.1.10:7717" data-testid="base" />
        ) : null}
      </form>
      <p className="foot-note">المندوب بيشوف أوردراته بس، ويعلّم التسليم والتحصيل.</p>
    </div>
  );
}

function Main({ driver, notify, toast, onLogout }) {
  const [tab, setTab] = useState('active');
  const [data, setData] = useState({ active: [], done: [] });
  const [summary, setSummary] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [o, s] = await Promise.all([api.orders(), api.summary()]);
      setData({ active: o.active, done: o.done });
      setSummary(s);
    } catch (err) {
      if (String(err.message).includes('الجلسة')) onLogout();
    } finally { setLoading(false); }
  }, [onLogout]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  async function act(order, status, extra) {
    try {
      await api.setStatus(order.id, status, extra);
      notify(status === 'delivered' ? 'تم تسجيل التسليم والتحصيل' : status === 'failed' ? 'تم تسجيل إن الأوردر ما اتسلّمش' : 'تم استلام الشحنة');
      setSheet(null);
      await load();
    } catch (err) { notify(err.message, 'err'); }
  }

  const list = tab === 'active' ? data.active : data.done;

  return (
    <div className="wrap">
      <Toast toast={toast} />
      <header className="app-head">
        <div className="row">
          <div className="avatar">{String(driver.name).slice(0, 1)}</div>
          <div>
            <div className="hi">أهلاً {driver.name.split(' ')[0]}</div>
            <div className="sub">{driver.code} · {driver.vehicle}</div>
          </div>
          <button className="icon" onClick={onLogout} title="خروج">⎋</button>
        </div>
        <div className="cash-box">
          <div>
            <span>كاش في إيدك</span>
            <b data-testid="cash-in-hand">{money(summary?.cash_in_hand)}</b>
          </div>
          <div>
            <span>تسليمات النهاردة</span>
            <b>{summary?.delivered_today ?? 0}</b>
          </div>
          <div>
            <span>عمولة اليوم</span>
            <b>{money(summary?.commission_today)}</b>
          </div>
        </div>
      </header>

      <nav className="tabs">
        <button className={tab === 'active' ? 'on' : ''} onClick={() => setTab('active')}>
          أوردراتي <span>{data.active.length}</span>
        </button>
        <button className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>
          خلصت النهاردة <span>{data.done.length}</span>
        </button>
        <button className={tab === 'me' ? 'on' : ''} onClick={() => setTab('me')}>حسابي</button>
      </nav>

      {tab === 'me' ? (
        <div className="card">
          <h2>حساب اليوم</h2>
          <div className="kv"><span>أوردرات مسلّمة</span><b>{summary?.delivered_today ?? 0}</b></div>
          <div className="kv"><span>أوردرات فاشلة</span><b>{summary?.failed_today ?? 0}</b></div>
          <div className="kv"><span>كاش محصّل النهاردة</span><b>{money(summary?.cash_today)}</b></div>
          <div className="kv"><span>عمولة النهاردة</span><b>{money(summary?.commission_today)}</b></div>
          <div className="kv"><span>مصاريف مسجّلة</span><b>{money(summary?.expenses_today)}</b></div>
          <div className="kv total"><span>كاش في إيدك</span><b>{money(summary?.cash_in_hand)}</b></div>
          <h2 style={{ marginTop: 18 }}>التسويات</h2>
          {(summary?.settlements || []).length === 0 ? <p className="muted">مفيش تسويات لسه.</p> : summary.settlements.map((s) => (
            <div className="kv" key={s.id}><span>{s.day} · {s.status === 'closed' ? 'مقفولة' : 'مفتوحة'}</span><b>{money(s.net_due)}</b></div>
          ))}
        </div>
      ) : (
        <div className="list">
          {loading ? <div className="empty">جاري التحميل…</div> : null}
          {!loading && list.length === 0 ? (
            <div className="empty">{tab === 'active' ? 'مفيش أوردرات معاك دلوقتي' : 'لسه ما سلّمتش حاجة النهاردة'}</div>
          ) : null}
          {list.map((o) => (
            <div className="ocard" key={o.id} data-testid={'order-' + o.code}>
              <div className="row">
                <span className="code">{o.code}</span>
                <span className={'pill ' + o.status}>
                  {o.status === 'out_for_delivery' ? 'في الطريق' : o.status === 'assigned' ? 'معاك' : o.status === 'delivered' ? 'تم التسليم' : 'فشل'}
                </span>
              </div>
              <div className="cust">{o.customer_name}</div>
              <div className="addr">{o.area_ar || o.gov_ar} · {o.address}</div>
              {o.items_text ? <div className="items">{o.items_text}</div> : null}
              <div className="row money-row">
                <span>المطلوب تحصيله</span>
                <b>{money(o.payment_method === 'cod' ? o.total_due : 0)}</b>
              </div>
              <div className="actions small">
                <a className="btn ghost" href={'tel:' + o.customer_phone}>اتصال</a>
                <a className="btn ghost" href={'https://maps.google.com/?q=' + encodeURIComponent((o.area_ar || '') + ' ' + o.address)} target="_blank" rel="noreferrer">خريطة</a>
              </div>
              {o.status === 'assigned' ? (
                <div className="actions">
                  <button className="btn dark" onClick={() => act(o, 'out_for_delivery')}>استلمت الشحنة</button>
                </div>
              ) : o.status === 'out_for_delivery' ? (
                <div className="actions">
                  <button className="btn ghost danger" onClick={() => setSheet({ order: o, mode: 'fail' })}>مش قادر</button>
                  <button className="btn primary" onClick={() => setSheet({ order: o, mode: 'deliver' })}>سلّمت</button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {sheet ? <Sheet sheet={sheet} onClose={() => setSheet(null)} onConfirm={act} /> : null}
    </div>
  );
}

function Sheet({ sheet, onClose, onConfirm }) {
  const o = sheet.order;
  const [amount, setAmount] = useState(String(o.cod_amount || 0));
  const [reason, setReason] = useState('العميل مش بيرد');
  const reasons = ['العميل مش بيرد', 'العميل رفض الاستلام', 'العنوان غلط', 'طلبت تأجيل'];

  return (
    <div className="sheet-wrap">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet">
        <h2>{sheet.mode === 'deliver' ? 'تأكيد التسليم' : 'سبب عدم التسليم'}</h2>
        <p className="muted">{o.code} · {o.customer_name}</p>
        {sheet.mode === 'deliver' ? (
          <>
            <label>المبلغ اللي استلمته</label>
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="collect" />
            <button className="primary" onClick={() => onConfirm(o, 'delivered', { collected_amount: Number(amount) })} data-testid="confirm-deliver">
              تأكيد التسليم والتحصيل
            </button>
          </>
        ) : (
          <>
            <div className="reasons">
              {reasons.map((r) => (
                <button key={r} className={'chip' + (reason === r ? ' on' : '')} onClick={() => setReason(r)}>{r}</button>
              ))}
            </div>
            <button className="primary danger" onClick={() => onConfirm(o, 'failed', { fail_reason: reason })} data-testid="confirm-fail">
              تأكيد
            </button>
          </>
        )}
        <button className="link" onClick={onClose}>إلغاء</button>
      </div>
    </div>
  );
}
