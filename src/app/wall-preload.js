const { ipcRenderer, contextBridge } = require('electron');
let paused = true,
  listener;
contextBridge.exposeInMainWorld('wallState', {
  listen(fn) {
    listener = fn;
  }
});
ipcRenderer.on('wall:home', (_, value) => listener?.('home', value));
function sync() {
  const video = document.querySelector('video');
  if (!video || video.hidden) return;
  if (paused) video.pause();
  else video.play().catch(() => {});
}
window.addEventListener('DOMContentLoaded', () => {
  const video = document.querySelector('video');
  const key = new URLSearchParams(location.search).get('name');
  if (key === 'live' || !/^[a-z-]+$/.test(key)) return;
  video.poster = 'media/living/' + key + '.jpg';
  video.src = 'media/living/' + key + '.mp4';
  sync();
});
ipcRenderer.on('wall:pause', (_, value) => {
  paused = value;
  listener?.('pause', value);
  sync();
});
