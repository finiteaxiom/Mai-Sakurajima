// 计时窗口的显示与交互。按 Main 给出的结束时间计算剩余时间，计时与提醒状态由 Main 维护。
const api = window.maiPet;
const countdown = document.getElementById('countdown');
const timerLabel = document.getElementById('timer-label');
const timerStatus = document.getElementById('timer-status');
const timerForm = document.getElementById('timer-form');
const minutesInput = document.getElementById('minutes');
const labelInput = document.getElementById('reminder-label');
const modeInput = document.getElementById('focus-mode');
const presets = document.getElementById('presets');
const startButton = document.getElementById('start-button');
const cancelButton = document.getElementById('cancel-button');
const notice = document.getElementById('notice');

let pendingOperation = '';
let timerState;
let clockTimer;

function errorText(error) {
  return (error?.message || String(error) || '发生了未知错误。')
    .replace(/^Error invoking remote method '[^']+': Error:\s*/, '');
}

function formatTime(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function receiveTimer(state) {
  timerState = state;
  clearInterval(clockTimer);
  notice.textContent = '';
  // 在聊天页启动、打开小窗和小窗自行启动，都以 Main 返回的这一段专注为准。
  if (state.active) {
    labelInput.value = state.label;
    modeInput.value = state.mode || 'study';
    if (state.minutes) minutesInput.value = String(state.minutes);
    clockTimer = setInterval(updateClock, 500);
  }
  render();
}

function updateClock() {
  const remaining = timerState?.active
    ? timerState.endAt - Date.now()
    : Math.min(180, Number(minutesInput.value)) * 60000;
  const display = formatTime(remaining);
  if (countdown.textContent !== display) countdown.textContent = display;
  if (timerState?.active && !pendingOperation) {
    const phase = remaining <= 60000 ? '最后一分钟，慢慢收尾吧' : '专注中';
    const status = `${phase} · ${modeInput.selectedOptions[0].text} · ${minutesInput.value} 分钟`;
    if (timerStatus.textContent !== status) timerStatus.textContent = status;
  }
}

function render() {
  const active = Boolean(timerState?.active);
  const pending = !timerState || Boolean(pendingOperation);
  timerLabel.textContent = active ? timerState.label : '准备开始';
  if (!timerState) timerStatus.textContent = '正在读取计时…';
  else if (pendingOperation) timerStatus.textContent = pendingOperation === 'start' ? '正在开始计时…' : '正在取消计时…';
  else if (!active) timerStatus.textContent = '';
  updateClock();
  timerForm.hidden = active;
  startButton.hidden = active;
  cancelButton.hidden = !active;
  startButton.disabled = active || pending;
  cancelButton.disabled = !active || pending;
  startButton.textContent = pendingOperation === 'start' ? '正在开始…' : '开始专注';
  cancelButton.textContent = pendingOperation === 'cancel' ? '正在取消…' : '取消计时';
  for (const input of [minutesInput, labelInput, modeInput]) input.disabled = active || pending;
  for (const button of presets.querySelectorAll('button')) {
    const selected = Number(button.dataset.minutes) === Number(minutesInput.value);
    button.disabled = active || pending;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}

presets.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-minutes]');
  if (button && !button.disabled) {
    minutesInput.value = button.dataset.minutes;
    render();
  }
});

minutesInput.addEventListener('input', render);

async function changeTimer(operation, request) {
  const previous = timerState;
  notice.textContent = '';
  pendingOperation = operation;
  render();
  try {
    const next = await request();
    // Main 通常在 IPC 返回前就已广播。避免旧请求覆盖后来的广播。
    if (timerState === previous) receiveTimer(next);
  } catch (error) {
    notice.textContent = errorText(error);
  } finally { pendingOperation = ''; render(); }
}

timerForm.addEventListener('submit', event => {
  event.preventDefault();
  if (startButton.disabled) return;
  changeTimer('start', () => api.startTimer({
    minutes: Number(minutesInput.value),
    label: labelInput.value || '番茄钟',
    mode: modeInput.value
  }));
});

cancelButton.addEventListener('click', () => {
  if (cancelButton.disabled) return;
  changeTimer('cancel', () => api.cancelTimer());
});

render();
api.onTimerState(receiveTimer);
api.getTimerState().then((state) => {
  if (!timerState) receiveTimer(state);
}).catch((error) => {
  if (timerState) return;
  receiveTimer({ active: false });
  notice.textContent = errorText(error);
});
