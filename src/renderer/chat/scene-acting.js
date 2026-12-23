'use strict';

// Only the selected clip owns a canvas and decoded sheet. No inference or message storage.
(() => {
  const subjects = {
    aquarium: /鲸|鱼群|水母|玻璃/, beach: /海浪|裙摆|浪花/, campus: /学校|校园|校舍/,
    coast: /夕阳|晚霞|海风/, desk: /写字|停笔|作业/, festival: /烟花|烟火/,
    ginkgo: /银杏|叶子/, lanterns: /扇子|团扇|灯笼/, library: /翻页|翻书|翻一页|看书/,
    lights: /围巾|好冷|下雪/, night: /醒醒|睡着/, rain: /兔子|小兔|画画/,
    snow: /喝|杯子|暖手/, station: /头发|发丝|列车/, tea: /喝|红茶|茶杯/, train: /困|打盹|睡觉/
  };

  function response(key, text, emotion) {
    if (/难过|累了|好累|很累|伤心|不开心|焦虑|害怕|想哭|失眠|不舒服/.test(text)) return 'care';
    if (/喜欢你|爱你|真可爱|好可爱|真漂亮/.test(text)) return 'shy';
    if (/回来了|回家啦|看我|^麻衣[呀啊吗？?！!～~。\s]*$/.test(text)) return 'call';
    if (key === 'library' && /头发|发丝/.test(text)) return 'small';
    if (subjects[key]?.test(text)) return 'story';
    if (['serious', 'concerned', 'sad', 'worried'].includes(emotion)) return 'care';
    if (emotion === 'shy') return 'shy';
    if (['warm', 'happy', 'excited'].includes(emotion)) return 'call';
    return 'look';
  }

  function attach(video, key, focused) {
    const { rect: [x, y, width, height], tile: [w, h, cols], actions } = window.MaiCels[key];
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.className = 'scene-acting';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    video.after(canvas);
    const ctx = canvas.getContext('2d', { alpha: false });
    const sheet = new Image();
    let timer, step = 0, action = '', pending = '', ready = false, disposed = false;
    const later = (min, max) => performance.now() + (min + Math.random() * (max - min)) * 1000;
    const due = { story: later(4, 7), small: later(25, 50), look: later(10, 18), call: later(300, 900) };

    function layout() {
      const scale = Math.min(video.clientWidth / video.videoWidth, video.clientHeight / video.videoHeight);
      const sx = video.closest('#mai-art') ? scale : video.clientWidth / video.videoWidth;
      const sy = video.closest('#mai-art') ? scale : video.clientHeight / video.videoHeight;
      Object.assign(canvas.style, {
        left: (video.clientWidth / 2 + (x - video.videoWidth / 2) * sx) + 'px',
        top: (video.clientHeight / 2 + (y - video.videoHeight / 2) * sy) + 'px',
        width: width * sx + 'px', height: height * sy + 'px'
      });
    }
    const observer = new ResizeObserver(layout);
    observer.observe(video);

    function tick() {
      clearTimeout(timer);
      timer = null;
      if (!ready || disposed || video.paused) return;
      if (!action) {
        const now = performance.now();
        action = pending || Object.keys(due).find(k => due[k] <= now);
        if (!action) {
          timer = setTimeout(tick, Math.max(1, Math.min(...Object.values(due)) - now));
          return;
        }
        const user = Boolean(pending);
        pending = '';
        if (!user && focused() && ['call', 'look'].includes(action)) {
          due[action] = later(45, 90);
          action = '';
          timer = setTimeout(tick, 1000);
          return;
        }
        step = 0;
        canvas.dataset.action = action;
        canvas.hidden = false;
      }
      const track = actions[action];
      if (step === track.length) {
        if (action === 'story') due.story = later(60, 180);
        if (action === 'small') due.small = later(25, 60);
        if (action === 'call') due.call = later(300, 900);
        due.look = later(10, 20);
        canvas.hidden = true;
        canvas.dataset.action = 'idle';
        action = '';
        timer = setTimeout(tick, pending ? 70 : 1200);
        return;
      }
      const [id, ms] = track[step++];
      ctx.drawImage(sheet, id % cols * w, Math.floor(id / cols) * h, w, h, 0, 0, w, h);
      timer = setTimeout(tick, ms);
    }
    // Seeking/buffering can emit playing repeatedly during a single held drawing.
    function resume() {
      if (!timer) tick();
    }
    video.addEventListener('playing', resume);
    sheet.src = 'media/living/acting/' + key + '.webp';
    sheet.decode().then(() => {
      if (disposed) return;
      layout();
      ready = true;
      canvas.dataset.action = 'idle';
      tick();
    }).catch(() => { /* The original film keeps playing without the optional layer. */ });
    return {
      react(next) {
        pending = next;
        if (!action) tick();
      },
      dispose() {
        disposed = true;
        clearTimeout(timer);
        observer.disconnect();
        video.removeEventListener('playing', resume);
        canvas.remove();
        canvas.width = canvas.height = 0;
        sheet.removeAttribute('src');
      }
    };
  }

  if (typeof module !== 'undefined') module.exports = { response };
  else window.MaiActing = { attach, response };
})();
