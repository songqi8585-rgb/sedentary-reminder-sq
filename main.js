const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const koffi = require('koffi');

// ============================================
// Win32 API: BlockInput
// ============================================
const user32 = koffi.load('user32.dll');
const BlockInput = user32.func('bool BlockInput(bool fBlockInput)');

// ============================================
// State
// ============================================
let tray = null;
let mainWin = null;
let restWin = null;
let warnWin = null;
let workTimer = null;
let restTimer = null;
let warnTimer = null;
let blockInterval = null;

let isRunning = false;
let isMiniMode = false;
let workSeconds = 0;
let restSeconds = 0;
let remainingWork = 0;
let remainingRest = 0;
let remainingWarning = 10;
let blockInputSetting = false;
let isCurrentlyBlocking = false;
let encouragement = '';

// ============================================
// Tray Icon (programmatically generated)
// ============================================
function createTrayIcon() {
  const size = 16;
  const buffer = Buffer.alloc(size * size * 4);
  const center = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - center + 0.5;
      const dy = y - center + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const i = (y * size + x) * 4;
      if (dist <= 7.5) {
        buffer[i] = 15; buffer[i+1] = 15; buffer[i+2] = 18; buffer[i+3] = 255;
      } else {
        buffer[i+3] = 0;
      }
      if (dist <= 2.5) {
        buffer[i] = 110; buffer[i+1] = 90; buffer[i+2] = 232; buffer[i+3] = 255;
      }
    }
  }
  return nativeImage.createFromBuffer(buffer, { width: size, height: size });
}

// ============================================
// Main Window
// ============================================
function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 420,
    height: 720,
    frame: false,
    resizable: false,
    maximizable: false,
    show: true,
    backgroundColor: '#0F0F12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWin.loadFile(path.join(__dirname, 'src', 'index.html'));
  mainWin.on('close', (e) => {
    e.preventDefault();
    if (isMiniMode) {
      expandToSettings();
    } else {
      mainWin.hide();
    }
  });
}

// ============================================
// Mini Mode
// ============================================
function shrinkToMini() {
  if (!mainWin || mainWin.isDestroyed()) return;
  isMiniMode = true;
  // 先通知前端切DOM，再缩窗口，避免渲染不同步
  mainWin.webContents.send('mode-change', 'mini');
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  mainWin.setSize(120, 70);
  mainWin.setPosition(width - 140, height - 90);
  mainWin.setAlwaysOnTop(true, 'floating');
}

function expandToSettings() {
  if (!mainWin || mainWin.isDestroyed()) return;
  isMiniMode = false;
  // 先通知前端切DOM，再放大窗口，避免渲染不同步
  mainWin.webContents.send('mode-change', 'settings');
  mainWin.setSize(420, 720);
  mainWin.center();
  mainWin.setAlwaysOnTop(false);
}

// ============================================
// Warning Window (10-second pre-rest countdown)
// ============================================
function createWarningWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  warnWin = new BrowserWindow({
    width: 340,
    height: 160,
    x: Math.round((width - 340) / 2),
    y: Math.round((height - 160) / 2),
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    show: false,
    backgroundColor: '#1C1C24',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  warnWin.loadFile(path.join(__dirname, 'src', 'warning.html'));
  warnWin.once('ready-to-show', () => { warnWin.show(); });
  warnWin.on('closed', () => { warnWin = null; });
}

// ============================================
// Rest Window (semi-transparent lock screen)
// ============================================
function createRestWindow() {
  const primary = screen.getPrimaryDisplay();
  const { width, height } = primary.workAreaSize;
  restWin = new BrowserWindow({
    width: width,
    height: height,
    x: 0,
    y: 0,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    focusable: true
  });
  restWin.setAlwaysOnTop(true, 'screen-saver');
  restWin.loadFile(path.join(__dirname, 'src', 'rest.html'));
  restWin.once('ready-to-show', () => {
    restWin.show();
    restWin.focus();
    if (blockInputSetting) {
      isCurrentlyBlocking = true;
      doBlockInput(true);
      blockInterval = setInterval(() => {
        if (isCurrentlyBlocking) doBlockInput(true);
      }, 1000);
    }
  });
  restWin.on('closed', () => { restWin = null; });
}

// ============================================
// Block Input
// ============================================
function doBlockInput(block) {
  try { BlockInput(block); } catch (e) { console.error('BlockInput failed:', e); }
}

// ============================================
// Timer Logic
// ============================================
function startApp(data) {
  workSeconds = data.workMinutes * 60;
  restSeconds = data.restMinutes * 60;
  blockInputSetting = data.blockInput;
  encouragement = data.encouragement || '';
  isRunning = true;
  remainingWork = workSeconds;
  shrinkToMini();
  startWorkTimer();
  updateTrayMenu();
}

function startWorkTimer() {
  remainingWork = workSeconds;
  workTimer = setInterval(() => {
    remainingWork--;
    if (remainingWork >= 0 && mainWin && !mainWin.isDestroyed()) {
      mainWin.webContents.send('work-tick', remainingWork);
    }
    if (remainingWork <= 0) {
      clearInterval(workTimer);
      workTimer = null;
      startWarning();
    }
  }, 1000);
}

function startWarning() {
  remainingWarning = 10;
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('work-warning', remainingWarning);
  }
  createWarningWindow();
  warnWin.webContents.once('did-finish-load', () => {
    warnWin.webContents.send('warning-start', remainingWarning);
    warnTimer = setInterval(() => {
      remainingWarning--;
      if (warnWin && !warnWin.isDestroyed()) {
        warnWin.webContents.send('warning-tick', remainingWarning);
      }
      if (remainingWarning <= 0) {
        clearInterval(warnTimer);
        warnTimer = null;
        if (warnWin) { warnWin.destroy(); warnWin = null; }
        startRest();
      }
    }, 1000);
  });
}

function stopApp() {
  isRunning = false;
  if (workTimer) { clearInterval(workTimer); workTimer = null; }
  if (restTimer) { clearInterval(restTimer); restTimer = null; }
  if (warnTimer) { clearInterval(warnTimer); warnTimer = null; }
  if (blockInterval) { clearInterval(blockInterval); blockInterval = null; }
  if (isCurrentlyBlocking) { doBlockInput(false); isCurrentlyBlocking = false; }
  if (restWin) { restWin.destroy(); restWin = null; }
  if (warnWin) { warnWin.destroy(); warnWin = null; }
  remainingWork = 0; remainingRest = 0; remainingWarning = 10;
  if (mainWin && !mainWin.isDestroyed()) {
    isMiniMode = false;
    // 先通知前端切DOM，再设窗口大小
    mainWin.webContents.send('mode-change', 'settings');
    mainWin.webContents.send('app-stopped');
    mainWin.setSize(420, 720);
    mainWin.center();
    mainWin.setAlwaysOnTop(false);
    mainWin.show();
    mainWin.focus();
  }
  updateTrayMenu();
}

function startRest() {
  remainingRest = restSeconds;
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.hide();
  }
  createRestWindow();
  restWin.webContents.once('did-finish-load', () => {
    restWin.webContents.send('rest-start', {
      seconds: remainingRest,
      encouragement: encouragement
    });
    restTimer = setInterval(() => {
      remainingRest--;
      if (remainingRest >= 0 && restWin && !restWin.isDestroyed()) {
        restWin.webContents.send('rest-tick', remainingRest);
      }
      if (remainingRest <= 0) {
        clearInterval(restTimer);
        restTimer = null;
        endRest();
      }
    }, 1000);
  });
}

function endRest() {
  if (isCurrentlyBlocking) { doBlockInput(false); isCurrentlyBlocking = false; }
  if (blockInterval) { clearInterval(blockInterval); blockInterval = null; }
  if (restWin) { restWin.destroy(); restWin = null; }
  if (mainWin && !mainWin.isDestroyed() && isRunning) {
    mainWin.show();
    startWorkTimer();
  }
}

// ============================================
// Tray Menu
// ============================================
function updateTrayMenu() {
  const menu = Menu.buildFromTemplate([
    { label: isRunning ? '运行中' : '已停止', enabled: false },
    { type: 'separator' },
    {
      label: '显示主窗口',
      click: () => {
        if (mainWin && !mainWin.isDestroyed()) {
          expandToSettings();
          mainWin.show();
          mainWin.focus();
        }
      }
    },
    {
      label: '停止运行',
      enabled: isRunning,
      click: () => { stopApp(); }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        stopApp();
        if (mainWin) { mainWin.destroy(); }
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
}

// ============================================
// IPC Handlers
// ============================================
ipcMain.handle('start-app', (event, data) => { startApp(data); return true; });
ipcMain.handle('stop-app', () => { stopApp(); return true; });
ipcMain.handle('close-window', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win === mainWin) { mainWin.hide(); }
  else if (win) { win.close(); }
  return true;
});
ipcMain.handle('minimize-window', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.minimize();
  return true;
});
ipcMain.handle('expand-window', () => { expandToSettings(); return true; });
ipcMain.handle('shrink-window', () => { shrinkToMini(); return true; });

// ============================================
// App Lifecycle
// ============================================
app.whenReady().then(() => {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('久坐提醒SQ版');
  createMainWindow();
  updateTrayMenu();
  tray.on('click', () => {
    if (mainWin && !mainWin.isDestroyed()) {
      if (isRunning) {
        // 运行中：mini ↔ full 通过托盘切换
        if (isMiniMode) {
          // mini → 主窗口
          isMiniMode = false;
          mainWin.webContents.send('mode-change', 'settings');
          mainWin.setSize(420, 720);
          mainWin.center();
          mainWin.setAlwaysOnTop(false);
          mainWin.show();
          mainWin.focus();
        } else {
          // 主窗口 → mini
          if (mainWin.isVisible()) {
            isMiniMode = true;
            mainWin.webContents.send('mode-change', 'mini');
            const { width, height } = screen.getPrimaryDisplay().workAreaSize;
            mainWin.setSize(120, 70);
            mainWin.setPosition(width - 140, height - 90);
            mainWin.setAlwaysOnTop(true, 'floating');
          } else {
            mainWin.show();
            mainWin.focus();
          }
        }
      } else {
        // 未运行：显示/隐藏设置界面
        if (mainWin.isVisible()) {
          mainWin.hide();
        } else {
          mainWin.show();
          mainWin.focus();
        }
      }
    }
  });
});

app.on('window-all-closed', () => {});
app.on('before-quit', () => {
  if (isCurrentlyBlocking) { doBlockInput(false); }
});
