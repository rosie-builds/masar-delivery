import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLang } from './i18n.jsx';

/* ----------------------------------------------------------------- icons */
const P = {
  dashboard: 'M3 3h7v7H3zM14 3h7v4h-7zM14 10h7v11h-7zM3 13h7v8H3z',
  orders: 'M7 3h10a2 2 0 0 1 2 2v16l-3.5-2-3.5 2-3.5-2L5 21V5a2 2 0 0 1 2-2zM9 8h6M9 12h6',
  board: 'M4 4h5v13H4zM10.5 4h5v8h-5zM17 4h3v16h-3z',
  drivers: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  settle: 'M4 7h16v10H4zM4 11h16M8 15h3',
  expenses: 'M12 3v18M7 7h7a3 3 0 0 1 0 6H7h8a3 3 0 0 1 0 6H7',
  reports: 'M4 20V9M10 20V4M16 20v-7M22 20H2',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.5-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  truck: 'M3 7h11v9H3zM14 11h4l3 3v2h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z',
  pin: 'M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  check: 'M20 6L9 17l-5-5',
  x: 'M18 6L6 18M6 6l12 12',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 7v5l3 2',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2.4 17a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  printer: 'M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  refresh: 'M21 12a9 9 0 1 1-3-6.7M21 3v6h-6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  cash: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  fuel: 'M3 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 12h10M15 8l3 3v7a2 2 0 0 0 4 0V9l-3-3M6 21h8',
  wifi: 'M5 12.5a10 10 0 0 1 14 0M8.5 16a5.5 5.5 0 0 1 7 0M12 19.5h.01M2 9a15 15 0 0 1 20 0',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  layers: 'M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5'
};

export function Icon({ name, size = 18, className = '' }) {
  const d = P[name] || P.dashboard;
  return (
    <svg className={'ico ' + className} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/* ---------------------------------------------------------------- inputs */
export function Btn({ children, variant = 'ghost', icon, onClick, disabled, testid, type = 'button', className = '' }) {
  return (
    <button type={type} data-testid={testid} className={`btn btn-${variant} ${className}`} onClick={onClick} disabled={disabled}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}

export function Field({ label, hint, children, wide }) {
  return (
    <label className={'field' + (wide ? ' wide' : '')}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Input(props) { return <input className="input" {...props} />; }
export function Select({ children, ...props }) { return <select className="input select" {...props}>{children}</select>; }

export function Badge({ status, children }) {
  const map = {
    new: 'b-new', assigned: 'b-assigned', out_for_delivery: 'b-road', delivered: 'b-done',
    failed: 'b-fail', cancelled: 'b-cancel', active: 'b-done', off: 'b-cancel',
    open: 'b-assigned', closed: 'b-done'
  };
  return <span className={'badge ' + (map[status] || 'b-new')}>{children}</span>;
}

export function statusLabel(status, t) {
  const m = {
    new: [t('جديد', 'New'), 'new'], assigned: [t('مُوزّع', 'Assigned'), 'assigned'],
    out_for_delivery: [t('في الطريق', 'On the road'), 'out_for_delivery'],
    delivered: [t('تم التسليم', 'Delivered'), 'delivered'], failed: [t('فشل', 'Failed'), 'failed'],
    cancelled: [t('ملغي', 'Cancelled'), 'cancelled'], active: [t('في الشيفت', 'On shift'), 'active'],
    off: [t('خارج الشيفت', 'Off shift'), 'off'], open: [t('مفتوحة', 'Open'), 'open'],
    closed: [t('مقفولة', 'Closed'), 'closed']
  };
  return m[status] || [status, 'new'];
}

export function Stat({ label, value, sub, tone = '', icon }) {
  return (
    <div className={'stat ' + tone}>
      {icon ? <div className="stat-ico"><Icon name={icon} size={18} /></div> : null}
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub ? <div className="stat-sub">{sub}</div> : null}
    </div>
  );
}

export function Card({ title, action, children, className = '', pad = true }) {
  return (
    <section className={'card ' + className}>
      {title ? (
        <header className="card-head">
          <h3>{title}</h3>
          {action}
        </header>
      ) : null}
      <div className={pad ? 'card-body' : ''}>{children}</div>
    </section>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, width = 640, testid }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose && onClose(); };
    if (open) window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-wrap" data-testid={testid}>
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal" style={{ width }}>
        <header className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="close"><Icon name="x" size={18} /></button>
        </header>
        <div className="modal-body">{children}</div>
        {footer ? <footer className="modal-foot">{footer}</footer> : null}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, children, width = 460 }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose && onClose(); };
    if (open) window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="drawer-wrap">
      <div className="modal-backdrop" onClick={onClose} />
      <aside className="drawer" style={{ width }}>{children}</aside>
    </div>
  );
}

/* ---------------------------------------------------------------- toasts */
const ToastCtx = createContext({ push: () => {} });
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((msg, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((s) => [...s, { id, msg, kind }]);
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), kind === 'err' ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="toasts" data-testid="toasts">
        {items.map((i) => (
          <div key={i.id} className={'toast toast-' + i.kind}>
            <Icon name={i.kind === 'err' ? 'alert' : 'check'} size={16} />
            <span>{i.msg}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ----------------------------------------------------------------- misc */
export function Bars({ data, lang }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.created, d.delivered)));
  return (
    <div className="bars">
      {data.map((d) => (
        <div className="bar-col" key={d.day}>
          <div className="bar-pair">
            <div className="bar bar-a" style={{ height: Math.max(3, (d.created / max) * 100) + '%' }} title={String(d.created)} />
            <div className="bar bar-b" style={{ height: Math.max(3, (d.delivered / max) * 100) + '%' }} title={String(d.delivered)} />
          </div>
          <span className="bar-lab">{String(d.day).slice(8, 10)}/{String(d.day).slice(5, 7)}</span>
        </div>
      ))}
    </div>
  );
}

export function Empty({ text }) {
  return <div className="empty"><Icon name="layers" size={22} /><span>{text}</span></div>;
}

export function Progress({ value, max, tone = 'accent' }) {
  const pct = Math.min(100, Math.round((Number(value) / Math.max(1, Number(max))) * 100));
  return <div className="prog"><div className={'prog-fill prog-' + tone} style={{ width: pct + '%' }} /></div>;
}

export function Avatar({ name, tone = 0 }) {
  const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  return <span className={'avatar av-' + (tone % 5)}>{initials}</span>;
}
