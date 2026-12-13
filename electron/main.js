'use strict';
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const path = require('node:path');
const os = require('node:os');

if (process.env.MASAR_RD) app.commandLine.appendSwitch('remote-debugging-port', String(process.env.MASAR_RD));
app.disableHardwareAcceleration();

const db = require('./db');
const seed = require('./seed');
const svc = require('./service');
const api = require('./api');
const { exportFile } = require('./export');

let win = null;
let apiPort = 0;

const METHODS = {
  meta: svc.meta, settings: svc.settings, saveSettings: svc.saveSettings,
  dashboard: svc.dashboard,
  ordersList: svc.ordersList, orderGet: svc.orderGet, orderCreate: svc.orderCreate,
  orderAssign: svc.orderAssign, orderSetStatus: svc.orderSetStatus,
  driversList: svc.driversList, driverSave: svc.driverSave, driverSetStatus: svc.driverSetStatus,
  settlementPreview: svc.settlementPreview, settlementCreate: svc.settlementCreate,
  settlementClose: svc.settlementClose, settlementsList: svc.settlementsList,
  expensesList: svc.expensesList, expenseCreate: svc.expenseCreate, expenseRemove: svc.expenseRemove,
  reports: svc.reports
};

function lanIps() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const i of ifaces[name] || []) {
      if (i.family === 'IPv4' && !i.internal) out.push({ iface: name, address: i.address });
    }
  }
  return out;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 940, minWidth: 1180, minHeight: 720,
    backgroundColor: '#0f131c',
    show: false,
    title: 'Masar Delivery — مسار',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.show(); if (process.env.MASAR_SHOT) win.maximize(); });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.webContents.on('did-finish-load', () => {
    win.webContents.send('data:changed', { scope: 'boot', port: apiPort });
  });
}

app.whenReady().then(async () => {
  db.open();
  seed.seedIfEmpty();
  const s = svc.settings();
  try {
    const r = await api.start(Number(s.api_port) || 7717, (scope) => {
      if (win && !win.isDestroyed()) win.webContents.send('data:changed', { scope });
    });
    apiPort = r.port;
  } catch (e) {
    console.error('API server failed:', e.message);
  }
  createWindow();

  ipcMain.handle('svc:call', async (_e, { method, args }) => {
    try {
      const fn = METHODS[method];
      if (!fn) throw new Error('unknown method ' + method);
      return { ok: true, data: fn(...(args || [])) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    apiPort, ips: lanIps(),
    userData: app.getPath('userData'),
    dbPath: db.dbPath(),
    platform: process.platform
  }));

  ipcMain.handle('export:file', async (_e, { kind, filters }) => {
    try { return await exportFile(kind, filters, win); }
    catch (e) { return { ok: false, error: e.message }; }
  });

  ipcMain.handle('shell:openPath', (_e, p) => shell.showItemInFolder(p));

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { api.stop(); if (process.platform !== 'darwin') app.quit(); });
