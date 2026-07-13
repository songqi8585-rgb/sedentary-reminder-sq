// ============================================
// 久坐提醒SQ版 — 主界面逻辑
// ============================================

const btnStart = document.getElementById('btnStart');
const btnStop = document.getElementById('btnStop');
const btnCollapse = document.getElementById('btnCollapse');
const runningActions = document.getElementById('runningActions');
const statusSection = document.getElementById('statusSection');
const statusText = document.getElementById('statusText');
const countdownText = document.getElementById('countdownText');
const settingsView = document.getElementById('settingsView');
const miniView = document.getElementById('miniView');
const titlebar = document.getElementById('titlebar');
const windowFrame = document.getElementById('windowFrame');
const miniStatus = document.getElementById('miniStatus');
const miniTime = document.getElementById('miniTime');
const miniDot = document.getElementById('miniDot');

let isMiniMode = false;
let isWarning = false;

// ---------- Stepper buttons ----------
document.querySelectorAll('.num-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.target;
    const input = document.getElementById(target);
    const change = btn.classList.contains('num-inc') ? 1 : -1;
    const min = parseInt(input.min);
    const max = parseInt(input.max);
    let val = parseInt(input.value) + change;
    val = Math.max(min, Math.min(max, val));
    input.value = val;
  });
});

// ---------- Direct keyboard input ----------
['workMinutes', 'restMinutes'].forEach(id => {
  const input = document.getElementById(id);
  input.addEventListener('input', () => {
    let val = parseInt(input.value);
    if (isNaN(val)) return;
    const min = parseInt(input.min);
    const max = parseInt(input.max);
    if (val < min) val = min;
    if (val > max) val = max;
    input.value = val;
  });
  input.addEventListener('blur', () => {
    let val = parseInt(input.value);
    if (isNaN(val)) val = parseInt(input.min);
    input.value = val;
  });
});

// ---------- Start button ----------
btnStart.addEventListener('click', async () => {
  const workMinutes = parseInt(document.getElementById('workMinutes').value);
  const restMinutes = parseInt(document.getElementById('restMinutes').value);
  const blockInput = document.getElementById('blockInput').checked;
  const encouragement = document.getElementById('encouragement').value.trim();
  // 立即切到mini模式，不等IPC往返
  isMiniMode = true;
  titlebar.style.display = 'none';
  settingsView.style.display = 'none';
  miniView.style.display = 'flex';
  windowFrame.classList.add('mini');
  await window.api.startApp({ workMinutes, restMinutes, blockInput, encouragement });
  showRunningState();
});

// ---------- Stop button ----------
btnStop.addEventListener('click', async () => {
  // 立即切回主窗口模式，不等IPC往返
  isMiniMode = false;
  titlebar.style.display = 'flex';
  settingsView.style.display = 'flex';
  miniView.style.display = 'none';
  windowFrame.classList.remove('mini');
  await window.api.stopApp();
});

// ---------- Collapse button ----------
btnCollapse.addEventListener('click', async () => {
  // 立即切换前端状态，不等IPC往返
  isMiniMode = true;
  titlebar.style.display = 'none';
  settingsView.style.display = 'none';
  miniView.style.display = 'flex';
  windowFrame.classList.add('mini');
  await window.api.shrinkWindow();
});

// ---------- Mini view: 纯展示，不可点击 ----------
// mini窗口通过托盘图标打开主窗口，点击mini窗口本身不做任何操作

// ---------- IPC: work tick ----------
window.api.onWorkTick((seconds) => {
  // Reset warning state when new work cycle starts
  if (seconds > 10 && isWarning) {
    isWarning = false;
    miniDot.classList.remove('warning');
    miniStatus.classList.remove('warning');
    miniTime.classList.remove('warning');
  }
  
  if (isMiniMode) {
    miniTime.textContent = formatTime(seconds);
    miniStatus.textContent = isWarning ? '即将休息' : '工作中';
  } else {
    showRunningState();
    countdownText.textContent = formatTime(seconds);
  }
});

// ---------- IPC: work warning (last 10 seconds) ----------
window.api.onWorkWarning((seconds) => {
  isWarning = true;
  if (isMiniMode) {
    miniDot.classList.add('warning');
    miniStatus.classList.add('warning');
    miniTime.classList.add('warning');
    miniStatus.textContent = '即将休息';
  } else {
    statusText.textContent = '即将休息';
    statusText.style.color = '#E8A55A';
    countdownText.style.color = '#E8A55A';
  }
});

// ---------- IPC: app stopped ----------
window.api.onAppStopped(() => {
  isWarning = false;
  // 确保切回主窗口模式
  isMiniMode = false;
  titlebar.style.display = 'flex';
  settingsView.style.display = 'flex';
  miniView.style.display = 'none';
  windowFrame.classList.remove('mini');
  showIdleState();
});

// ---------- IPC: mode change ----------
window.api.onModeChange((mode) => {
  if (mode === 'mini') {
    isMiniMode = true;
    titlebar.style.display = 'none';
    settingsView.style.display = 'none';
    miniView.style.display = 'flex';
    windowFrame.classList.add('mini');
    if (isWarning) {
      miniDot.classList.add('warning');
      miniStatus.classList.add('warning');
      miniTime.classList.add('warning');
      miniStatus.textContent = '即将休息';
    } else {
      miniStatus.textContent = '工作中';
    }
  } else {
    isMiniMode = false;
    titlebar.style.display = 'flex';
    settingsView.style.display = 'flex';
    miniView.style.display = 'none';
    windowFrame.classList.remove('mini');
  }
});

// ---------- State helpers ----------
function showRunningState() {
  btnStart.style.display = 'none';
  runningActions.style.display = 'flex';
  statusSection.style.display = 'flex';
  if (isWarning) {
    statusText.textContent = '即将休息';
    statusText.style.color = '#E8A55A';
    countdownText.style.color = '#E8A55A';
  } else {
    statusText.textContent = '工作中';
    statusText.style.color = '';
    countdownText.style.color = '';
  }
}

function showIdleState() {
  btnStart.style.display = 'flex';
  runningActions.style.display = 'none';
  statusSection.style.display = 'none';
  statusText.style.color = '';
  countdownText.style.color = '';
  // Reset mini view warning state
  miniDot.classList.remove('warning');
  miniStatus.classList.remove('warning');
  miniTime.classList.remove('warning');
  miniStatus.textContent = '工作中';
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
