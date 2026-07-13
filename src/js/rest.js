// ============================================
// 久坐提醒SQ版 — 锁屏休息界面逻辑
// ============================================

const countdownText = document.getElementById('countdownText');
const ringProgress = document.getElementById('ringProgress');
const encouragementText = document.getElementById('encouragementText');
const bottomHint = document.getElementById('bottomHint');

const RING_RADIUS = 130;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

ringProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
ringProgress.style.strokeDashoffset = 0;

let totalRestSeconds = 0;

window.api.onRestStart((data) => {
  totalRestSeconds = data.seconds;
  if (data.encouragement) {
    encouragementText.textContent = data.encouragement;
  }
  bottomHint.textContent = '键盘和鼠标已锁定，请站起来活动';
  ringProgress.style.strokeDashoffset = 0;
  updateDisplay(data.seconds);
});

window.api.onRestTick((seconds) => {
  updateDisplay(seconds);
  if (seconds <= 0) {
    countdownText.textContent = '00:00';
  }
});

function updateDisplay(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  countdownText.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (totalRestSeconds > 0) {
    const progress = 1 - (seconds / totalRestSeconds);
    const offset = RING_CIRCUMFERENCE * progress;
    ringProgress.style.strokeDashoffset = offset;
  }
  if (seconds <= 5 && seconds > 0) {
    countdownText.style.color = '#E8A55A';
    ringProgress.style.stroke = '#E8A55A';
  }
}
