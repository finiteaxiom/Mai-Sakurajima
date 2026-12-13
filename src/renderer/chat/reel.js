// 照片、画布和编码数据只在本次对话框存活。时间轴由预览和导出共用。
(() => {
  const api = window.maiPet;
  const modal = document.querySelector('#mai-reel');
  const find = (selector) => modal.querySelector(selector);
  const month = find('[type=month]'),
    slider = find('[type=range]');
  const preview = find('[data-preview]'),
    save = find('[data-export]');
  const picture = find('[data-picture]'),
    forget = find('[data-forget]');
  const status = find('[role=status]');
  const canvas = find('canvas'),
    ctx = canvas.getContext('2d');
  const write = find('[data-write-end]'),
    ending = find('[data-end]'),
    music = find('[data-music]');
  const controls = [slider, preview, save, month, picture, forget, write, ending, music];
  let score,
    writing = false,
    movie,
    activeKey;
  function releaseMovie() {
    if (!movie) return;
    movie.pause();
    movie.removeAttribute('src');
    movie.load();
    movie = null;
    activeKey = null;
  }
  function motion(slide, time) {
    if (slide.key === activeKey) return;
    releaseMovie();
    if (!slide.key) return;
    const video = document.createElement('video');
    movie = video;
    activeKey = slide.key;
    video.muted = true;
    video.loop = true;
    video.src = 'media/living/' + slide.key + '.mp4';
    video.onloadedmetadata = () => {
      if (movie === video) video.currentTime = time % video.duration;
    };
    video.play().catch(() => {});
  }
  let generation = 0,
    photo,
    frames = [],
    frameId,
    recorder,
    busy = false;
  function setBusy(value) {
    busy = value;
    for (const node of controls)
      node.disabled = busy || (!frames.length && [slider, preview, save, write].includes(node));
  }
  async function decode(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  }
  function drawSlide(slide, progress, opacity) {
    const { title, label } = slide;
    const text = slide === frames.at(-1) && ending.value.trim() ? ending.value.trim() : slide.text;
    const image = movie && slide.key === activeKey && movie.readyState >= 2 ? movie : slide.image;
    if (slide.personal) {
      // 保留照片的完整边缘，竖图和截图也不裁切。
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = '#211f32';
      ctx.fillRect(0, 0, 1280, 720);
      const ratio = Math.min(840 / image.width, 650 / image.height);
      const w = image.width * ratio,
        h = image.height * ratio;
      ctx.drawImage(image, 840 - w / 2, 360 - h / 2, w, h);
      ctx.fillStyle = '#ffdeb8';
      ctx.font = '26px "Microsoft YaHei",sans-serif';
      ctx.fillText(label, 70, 330);
      ctx.fillStyle = '#fffaf6';
      ctx.font = 'bold 52px "Microsoft YaHei",sans-serif';
      ctx.fillText(title, 70, 410);
      ctx.restore();
      return;
    }
    const w = image.videoWidth || image.width,
      h = image.videoHeight || image.height;
    // Keep the entire panorama above the titles, including during the slow zoom.
    const scale = Math.min(canvas.width / w, 440 / h) * (0.97 + progress * 0.03);
    const width = w * scale,
      height = h * scale;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = '#18172a';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.drawImage(image, (1280 - width) / 2, (440 - height) / 2, width, height);
    const shade = ctx.createLinearGradient(0, 310, 0, 720);
    shade.addColorStop(0, '#0c122400');
    shade.addColorStop(0.32, '#14122cce');
    shade.addColorStop(1, '#14122cf2');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.translate(86, 466 - progress * 12);
    ctx.fillStyle = '#ffdeb8';
    ctx.font = '26px "Microsoft YaHei",sans-serif';
    ctx.fillText(label, 0, 0);
    ctx.fillStyle = '#fffaf6';
    ctx.font = 'bold 54px "Microsoft YaHei",sans-serif';
    const fit = (chars, limit) => {
      while (chars.length && ctx.measureText(chars.join('')).width > limit) chars.pop();
      return chars.join('');
    };
    const heading = fit(Array.from(title).slice(0, 80), 1040);
    ctx.fillText(heading + (heading === title ? '' : '…'), 0, 86);
    ctx.font = '30px "Microsoft YaHei",sans-serif';
    const words = Array.from(text.replace(/\s+/g, ' '));
    for (let i = 0; i < 2 && words.length; i++) {
      const line = fit(words.slice(0, 120), 1050);
      words.splice(0, Array.from(line).length);
      ctx.fillText(line + (i && words.length ? '…' : ''), 0, 151 + i * 46);
    }
    ctx.restore();
  }
  function draw(time) {
    if (!frames.length) return;
    const cursor = (time * frames.length) / 30;
    const index = Math.min(frames.length - 1, Math.floor(cursor));
    const t = cursor - index;
    if (
      frameId &&
      (recorder ||
        (!document.body.classList.contains('quiet-motion') && !document.querySelector('.message--pending')))
    )
      motion(frames[index], (t * 30) / frames.length);
    else releaseMovie();
    drawSlide(frames[index], t, 1);
    if (t > 0.85 && frames[index + 1]) drawSlide(frames[index + 1], 0, (t - 0.85) / 0.15);
    slider.value = time;
  }
  function stop() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    releaseMovie();
    score?.close();
    score = null;
    preview.textContent = '播放预览';
    if (recorder?.state === 'recording') recorder.stop();
  }
  async function load() {
    stop();
    frames = [];
    ctx.clearRect(0, 0, 1280, 720);
    const ticket = ++generation;
    setBusy(true);
    status.textContent = '正在整理这个月的记录…';
    try {
      const data = await api.getMonth(month.value);
      if (ticket !== generation) return;
      const { days, minutes, first, highlights, completed } = data;
      if (!days && !minutes && !highlights.length && !completed.length && !photo) {
        status.textContent = '这个月还没有可用记录。换个月份，或选一张照片。';
        return;
      }
      const label = month.value.replace('-', ' 年 ') + ' 月';
      const items = [
        [
          'tea',
          label,
          '我们的时光',
          days ? '这个月有 ' + days + ' 天，我们在这里聊过天。' : '把这一页，留给这个月。'
        ]
      ];
      if (minutes)
        items.push([
          'desk',
          '一起专注',
          minutes + ' 分钟',
          first ? '从「' + first + '」开始。' : '留给手边的事。'
        ]);
      for (const item of highlights.slice(0, 2))
        items.push(['coast', item.day, item.title || '星标回忆', item.text || '']);
      if (completed.length)
        items.push(['festival', '这个月更新的已完成计划', completed[0], completed.slice(1).join(' · ')]);
      if (photo) items.push([null, label, '这一刻', '你选中的照片']);
      items.push(['night', label, '下个月见。', days ? '还有没讲完的事，就留到下一次吧。' : '今晚，早点休息。']);
      const ready = await Promise.all(
        items.map(async ([key, label, title, text]) => ({
          label,
          title,
          text,
          key,
          personal: !key,
          image: key ? await decode('media/living/' + key + '.jpg') : photo
        }))
      );
      if (ticket !== generation) return;
      frames = ready;
      draw(0);
      status.textContent = '仅在本机预览。导出前请确认画面中的私人内容。';
    } catch {
      if (ticket === generation) status.textContent = '无法制作短片，请检查月份和本地资料。';
    } finally {
      if (ticket === generation) setBusy(false);
    }
  }
  function play(start) {
    if (music.checked && !recorder) score = window.startReelScore(start, false);
    const base = performance.now() - start * 1000;
    preview.textContent = '暂停';
    function tick(now) {
      const time = Math.min(30, Math.max(0, (now - base) / 1000));
      draw(time);
      if (recorder) status.textContent = '正在生成视频　' + Math.floor(time) + ' / 30 秒';
      if (time >= 30) stop();
      else frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
  }
  save.onclick = async () => {
    stop();
    const ticket = generation;
    setBusy(true);
    let stream;
    try {
      draw(0);
      stream = canvas.captureStream(24);
      if (music.checked) {
        score = window.startReelScore(0, true);
        stream.addTrack(score.track);
      }
      const encoder = new MediaRecorder(stream, {
        mimeType: music.checked ? 'video/webm;codecs=vp8,opus' : 'video/webm;codecs=vp8',
        videoBitsPerSecond: 3500000
      });
      recorder = encoder;
      const parts = [];
      const done = new Promise((resolve, reject) => {
        encoder.ondataavailable = (event) => parts.push(event.data);
        encoder.onstop = resolve;
        encoder.onerror = reject;
        encoder.start(1000);
      });
      play(0);
      await done;
      if (ticket !== generation) return;
      const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
      if (ticket !== generation) return;
      const saved = await api.saveReel(bytes);
      if (ticket === generation) status.textContent = saved ? '已保存到你选择的位置。' : '已取消保存。';
    } catch {
      if (ticket === generation) status.textContent = '导出失败，请尝试新的本地文件名并检查可用空间。';
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      if (ticket === generation) {
        stop();
        recorder = null;
        setBusy(false);
      }
    }
  };
  picture.onclick = async () => {
    stop();
    const ticket = generation;
    setBusy(true);
    try {
      const url = await api.pickReelImage();
      if (!url || ticket !== generation) return;
      const image = await decode(url);
      if (ticket !== generation) return;
      photo = image;
      forget.hidden = false;
      load();
    } catch {
      if (ticket === generation) status.textContent = '请选择 8 MiB 以内的本地 PNG 或 JPEG。';
    } finally {
      if (ticket === generation) setBusy(false);
    }
  };
  forget.onclick = () => {
    photo = null;
    forget.hidden = true;
    load();
  };
  preview.onclick = () => (frameId ? stop() : play(+slider.value >= 29.95 ? 0 : +slider.value));
  slider.oninput = () => {
    stop();
    draw(+slider.value);
  };
  music.onchange = stop;
  ending.oninput = () => {
    stop();
    draw(29.95);
  };
  write.onclick = async () => {
    stop();
    const ticket = generation;
    setBusy(true);
    writing = true;
    status.textContent = '麻衣正在本机写片尾…';
    try {
      const text = await api.narrateMonth(month.value);
      if (ticket !== generation) return;
      ending.value = text;
      draw(29.95);
      status.textContent = '片尾已写好。请核对内容，也可以直接修改。';
    } catch {
      if (ticket === generation) status.textContent = '这次没写成。请确认有当月记录，稍后重试或自己填写。';
    } finally {
      if (ticket === generation) {
        writing = false;
        setBusy(false);
      }
    }
  };
  month.onchange = () => {
    ending.value = '';
    load();
  };
  for (const button of document.querySelectorAll('[data-reel-open]'))
    button.onclick = () => {
      const now = new Date();
      month.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      modal.showModal();
      load();
    };
  modal.onclose = () => {
    generation++;
    if (writing) api.cancelNarration?.().catch(() => {});
    writing = false;
    ending.value = '';
    stop();
    recorder = photo = null;
    forget.hidden = true;
    frames = [];
    ctx.clearRect(0, 0, 1280, 720);
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (recorder && modal.open) modal.close();
    else stop();
  });
})();
