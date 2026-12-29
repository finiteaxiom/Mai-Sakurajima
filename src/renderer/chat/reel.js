// 照片、画布和编码数据只在本次对话框存活。时间轴由预览和导出共用。
(() => {
  const api = window.maiPet;
  const modal = document.querySelector('#mai-reel');
  const find = (selector) => modal.querySelector(selector);
  const month = find('[type=month]'),
    slider = find('[type=range]'),
    timecode = find('#reel-time');
  const preview = find('[data-preview]'),
    save = find('[data-export]');
  const picture = find('[data-picture]'),
    forget = find('[data-forget]');
  const status = find('[role=status]');
  const canvas = find('canvas'),
    ctx = canvas.getContext('2d');
  const write = find('[data-write-end]'),
    ending = find('[data-end]'),
    music = find('[data-music]'),
    personal = find('#reel-personal'),
    options = find('[aria-controls="reel-personal"]');
  options.onclick = () => {
    personal.hidden = !personal.hidden;
    options.setAttribute('aria-expanded', String(!personal.hidden));
    if (!personal.hidden) personal.scrollIntoView({ block: 'nearest' });
  };
  const year = find('[data-year]'),
    yearNumber = find('[data-year-number]');
  const period = () => (year.checked ? yearNumber.value : month.value);
  const lengthPick = find('#film-length'),
    order = find('#shot-order'),
    earlier = find('#earlier'),
    later = find('#later');
  const duration = () => Number(lengthPick.value) || (year.checked ? 60 : 30);
  const template = find('[data-template]');
  const controls = [
    template,
    order,
    earlier,
    later,
    lengthPick,
    year,
    yearNumber,
    slider,
    preview,
    save,
    month,
    picture,
    forget,
    write,
    ending,
    music
  ];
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
    if (!slide.key || slide.key.startsWith('seasons/')) return;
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
    photos = [],
    serial = 0,
    frames = [],
    frameId,
    recorder,
    busy = false;
  function setBusy(value) {
    busy = value;
    for (const node of controls)
      node.disabled = busy || (!frames.length && [slider, preview, save, write].includes(node));
    picture.disabled = busy || photos.length >= 6;
    picture.textContent = '添加照片 ' + photos.length + '/6';
    earlier.hidden = later.hidden = photos.length < 2;
    earlier.disabled = busy || order.selectedIndex <= 0;
    later.disabled = busy || order.selectedIndex >= photos.length - 1;
  }
  async function decode(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  }
  function drawAlbum(slide, image, text, t, opacity) {
    const paper = template.value === 'journal';
    const drift = Math.min(1, t * 4),
      ease = 1 - (1 - drift) ** 3;
    const w = image.videoWidth || image.width,
      h = image.videoHeight || image.height;
    const s = Math.min(540 / w, 405 / h);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = paper ? '#f6ebd6' : '#1b2232';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = paper ? '#a0644327' : '#9fc4cc33';
    if (paper) {
      for (let y = 92; y < 680; y += 54) ctx.fillRect(64, y, 1152, 1);
      ctx.fillRect(640, 0, 2, 720);
    } else {
      for (let x = -60; x < 1340; x += 56) {
        for (const y of [24, 676]) ctx.fillRect(x - t * 56, y, 32, 18);
      }
      ctx.fillRect(90, 559, 1100, 2);
      ctx.fillStyle = '#fbd398';
      ctx.beginPath();
      ctx.arc(90 + (1100 * (frames.indexOf(slide) + t)) / frames.length, 560, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(335, paper ? 340 : 295 - (1 - ease) * 32);
    ctx.rotate(paper ? -0.046 : 0.045 + (1 - ease) * 0.045);
    ctx.shadowColor = '#281f2133';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#fffcf4';
    ctx.fillRect(-286, (-h * s) / 2 - 16, 572, h * s + 62);
    ctx.shadowColor = 'transparent';
    ctx.drawImage(image, (-w * s) / 2, (-h * s) / 2, w * s, h * s);
    ctx.fillStyle = '#574938';
    ctx.font = '22px "Microsoft YaHei"';
    ctx.fillText(slide.label, -260, (h * s) / 2 + 32, 520);
    ctx.restore();
    ctx.translate(700, 192 + (1 - ease) * 20);
    ctx.fillStyle = paper ? '#9a5c49' : '#ffcb87';
    ctx.font = '24px "Microsoft YaHei"';
    ctx.fillText(
      (paper ? '日记  /  ' : '沿途  /  ') + String(frames.indexOf(slide) + 1).padStart(2, '0'),
      0,
      0
    );
    ctx.fillStyle = paper ? '#44342f' : '#fffcf6';
    function lines(value, y, max, lineHeight) {
      let line = '',
        n = 0;
      for (const ch of Array.from(value)) {
        if (ctx.measureText(line + ch).width > 464) {
          ctx.fillText(line + (n === max - 1 ? '…' : ''), 0, y + n * lineHeight);
          if (++n === max) return;
          line = '';
        }
        line += ch;
      }
      ctx.fillText(line, 0, y + n * lineHeight);
    }
    ctx.font = '600 39px "Microsoft YaHei"';
    lines(slide.title, 74, 2, 51);
    ctx.font = '27px "Microsoft YaHei"';
    lines(text.replace(/\s+/g, ' '), 190, 4, 42);
    ctx.restore();
    if (paper && t < 0.18 && t > 0) {
      ctx.save();
      ctx.fillStyle = '#ecdac0';
      ctx.globalAlpha = 0.65 * (1 - t / 0.18);
      ctx.translate(640, 0);
      ctx.transform(Math.cos((t / 0.18) * Math.PI), -0.06, 0, 1, 0, 0);
      ctx.fillRect(0, 0, 640, 770);
      ctx.restore();
    }
  }
  function drawSlide(slide, progress, opacity) {
    const { title, label } = slide;
    const text = slide === frames.at(-1) && ending.value.trim() ? ending.value.trim() : slide.text;
    const image = movie && slide.key === activeKey && movie.readyState >= 2 ? movie : slide.image;
    if (template.value !== 'sea') return drawAlbum(slide, image, text, progress, opacity);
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
    if (year.checked && slide.key === 'train') {
      // A tear-off calendar marks the first recorded chat of the year.
      const turn = Math.min(1, progress * 5);
      ctx.save();
      ctx.translate(115, 95);
      ctx.rotate(-0.07 + 0.07 * turn);
      ctx.fillStyle = '#fff6df';
      ctx.fillRect(0, 0, 180, 178);
      ctx.fillStyle = '#a95449';
      ctx.fillRect(0, 0, 180, 49);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff6df';
      ctx.font = '24px "Microsoft YaHei",sans-serif';
      ctx.fillText(label.slice(0, 7), 90, 33);
      ctx.fillStyle = '#392937';
      ctx.font = 'bold 76px sans-serif';
      ctx.fillText(label.slice(-2), 90, 139);
      ctx.fillStyle = '#eadfc9';
      ctx.fillRect(0, 49, 180, 129 * (1 - turn));
      ctx.restore();
    }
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
  function updateTime(time) {
    slider.value = time;
    const seconds = Math.floor(time);
    const format = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
    const text = format(seconds) + ' / ' + format(duration());
    if (timecode.textContent !== text) {
      timecode.textContent = text;
      slider.setAttribute('aria-valuetext', '第 ' + seconds + ' 秒，共 ' + duration() + ' 秒');
    }
  }
  function draw(time, photo) {
    if (!frames.length) return;
    // 96 BPM. Long captions and personal photographs get a longer hold.
    const weights = frames.map((f) =>
      f.personal ? 1.55 : 1 + Math.min(0.8, Array.from(f.text).length / 65)
    );
    const total = weights.reduce((a, b) => a + b, 0);
    const beat = 0.625;
    let index = 0,
      elapsed = 0,
      from = 0,
      to = 0;
    for (const weight of weights) {
      elapsed += weight;
      to = beat * (index + 1 + Math.round(((duration() / beat - frames.length) * elapsed) / total));
      if (photo ? frames[index].image === photo : time < to) break;
      if (index === frames.length - 1) break;
      index++;
      from = to;
    }
    // 选择照片时直接定位到对应镜头，播放和拖动都从同一个位置继续。
    if (photo) time = from;
    const t = Math.min(1, (time - from) / (to - from));
    if (
      frameId &&
      (recorder ||
        (!document.body.classList.contains('quiet-motion') && !document.querySelector('.message--pending')))
    )
      motion(frames[index], time - from);
    else releaseMovie();
    drawSlide(frames[index], t, 1);
    if (t > 0.85 && frames[index + 1]) drawSlide(frames[index + 1], 0, (t - 0.85) / 0.15);
    updateTime(time);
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
  async function load(photo) {
    stop();
    frames = [];
    canvas.toggleAttribute('data-poster', true);
    updateTime(0);
    ctx.clearRect(0, 0, 1280, 720);
    const ticket = ++generation;
    setBusy(true);
    status.textContent = '正在整理所选时段的记录…';
    try {
      const data = await api.getMonth(period());
      if (ticket !== generation) return;
      const { days, minutes, first, highlights, completed } = data;
      if (!days && !minutes && !highlights.length && !completed.length && !photos.length) {
        status.textContent = '所选时段还没有可用记录。换个时间，或选一张照片。';
        return;
      }
      const label = year.checked ? period() + ' 年' : month.value.replace('-', ' 年 ') + ' 月';
      const items = [
        [
          year.checked ? 'coast' : 'tea',
          label,
          year.checked ? '和麻衣度过的这一年' : '我们的时光',
          days
            ? (year.checked ? '这一年有 ' : '这个月有 ') + days + ' 天，我们在这里聊过天。'
            : '把这一页，留给我们。'
        ]
      ];
      if (data.annual) {
        if (data.firstDay) items.push(['train', data.firstDay, '这一年的第一段聊天', '从这一天开始。']);
        for (const [index, key] of ['station', 'beach', 'ginkgo', 'snow'].entries()) {
          const months = data.months.filter((m) => Math.floor(((Number(m) + 9) % 12) / 3) === index);
          if (months.length)
            items.push([
              'seasons/' + key,
              label,
              ['春日', '夏天', '秋日', '冬天'][index] + '的记忆',
              '聊过天的月份 · ' + months.join(' / ')
            ]);
        }
      }
      if (minutes)
        items.push([
          'desk',
          '一起专注',
          minutes + ' 分钟',
          first ? '从「' + first + '」开始。' : '留给手边的事。'
        ]);
      for (const item of [...new Map(highlights.map((item) => [item.day, item])).values()]
        .sort((a, b) => a.day.localeCompare(b.day))
        .filter(
          (_, i, a) =>
            a.length <= 5 || [0, 1, 2, 3, 4].some((k) => Math.round(((a.length - 1) * k) / 4) === i)
        ))
        items.push(['coast', item.day, item.title || '星标回忆', item.text || '']);
      if (completed.length)
        items.push([
          'festival',
          year.checked ? '这一年更新的已完成计划' : '这个月更新的已完成计划',
          completed[0],
          completed.slice(1).join(' · ')
        ]);
      for (const { image } of photos) items.push([null, label, '这一刻', '你选中的照片', image]);
      items.push([
        year.checked ? 'festival' : 'night',
        label,
        year.checked ? '明年见。' : '下个月见。',
        days ? '还有没讲完的事，就留到下一次吧。' : '今晚，早点休息。'
      ]);
      const ready = await Promise.all(
        items.map(async ([key, label, title, text, photo]) => ({
          label,
          title,
          text,
          key,
          personal: !key,
          image: key
            ? await decode('media/living/' + key + (key.startsWith('seasons/') ? '.png' : '.jpg'))
            : photo
        }))
      );
      if (ticket !== generation) return;
      frames = ready;
      canvas.removeAttribute('data-poster');
      draw(0, photo);
      status.textContent = '';
      if (photo) find('#album-order').scrollIntoView({ block: 'nearest' });
    } catch {
      if (ticket === generation) status.textContent = '无法制作短片，请检查日期和本地资料。';
    } finally {
      if (ticket === generation) setBusy(false);
    }
  }
  function play(start) {
    if (music.checked && !recorder) score = window.startReelScore(start, false, duration(), template.value);
    const base = performance.now() - start * 1000;
    preview.textContent = '暂停';
    function tick(now) {
      const time = Math.min(duration(), Math.max(0, (now - base) / 1000));
      draw(time);
      if (recorder) status.textContent = '正在生成视频　' + Math.floor(time) + ' / ' + duration() + ' 秒';
      if (time >= duration()) stop();
      else frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
  }
  save.onclick = encode;
  async function encode() {
    stop();
    const ticket = generation;
    setBusy(true);
    let stream;
    try {
      draw(0);
      stream = canvas.captureStream(24);
      if (music.checked) {
        score = window.startReelScore(0, true, duration(), template.value);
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
      const blob = new Blob(parts, { type: 'video/webm' });
      const bytes = new Uint8Array(await blob.arrayBuffer());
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
  }
  picture.onclick = async () => {
    stop();
    const ticket = generation;
    setBusy(true);
    try {
      const url = await api.pickReelImage();
      if (!url || ticket !== generation) return;
      const image = await decode(url);
      if (ticket !== generation) return;
      photos.push({ id: ++serial, image });
      refreshOrder(photos.length - 1);
    } catch {
      if (ticket === generation) status.textContent = '请选择 8 MiB 以内的本地 PNG 或 JPEG。';
    } finally {
      if (ticket === generation) setBusy(false);
    }
  };
  function refreshOrder(index) {
    order.replaceChildren(...photos.map(({ id }) => new Option('照片 ' + id, id)));
    order.selectedIndex = Math.min(index, photos.length - 1);
    find('#album-order').hidden = forget.hidden = !photos.length;
    load(photos[order.selectedIndex]?.image);
  }
  function move(delta) {
    const i = order.selectedIndex;
    if (!photos[i + delta]) return;
    photos.splice(i + delta, 0, ...photos.splice(i, 1));
    refreshOrder(i + delta);
  }
  earlier.onclick = () => move(-1);
  later.onclick = () => move(1);
  order.onchange = () => {
    stop();
    setBusy(false);
    draw(0, photos[order.selectedIndex]?.image);
  };
  forget.onclick = () => {
    const i = order.selectedIndex;
    photos.splice(i, 1);
    refreshOrder(i);
  };
  lengthPick.onchange = () => {
    stop();
    slider.max = duration() - 0.05;
    if (frames.length) draw(0);
    else updateTime(0);
  };
  preview.onclick = () => (frameId ? stop() : play(+slider.value >= +slider.max ? 0 : +slider.value));
  slider.oninput = () => {
    stop();
    draw(+slider.value);
  };
  template.onchange = () => {
    stop();
    draw(+slider.value);
  };
  music.onchange = stop;
  ending.oninput = () => {
    stop();
    draw(+slider.max);
  };
  write.onclick = async () => {
    stop();
    const ticket = generation;
    setBusy(true);
    writing = true;
    status.textContent = '麻衣正在本机写片尾…';
    try {
      const text = await api.narrateMonth(period());
      if (ticket !== generation) return;
      ending.value = text;
      draw(+slider.max);
      status.textContent = '片尾已写好。请核对内容，也可以直接修改。';
    } catch {
      if (ticket === generation)
        status.textContent = '这次没写成。请确认所选时段有记录，稍后重试或自己填写。';
    } finally {
      if (ticket === generation) {
        writing = false;
        setBusy(false);
      }
    }
  };
  year.onchange =
    yearNumber.onchange =
    month.onchange =
      () => {
        yearNumber.hidden = !year.checked;
        month.hidden = year.checked;
        slider.max = duration() - 0.05;
        ending.value = '';
        load();
      };
  for (const button of document.querySelectorAll('[data-reel-open]'))
    button.onclick = () => {
      const now = new Date();
      yearNumber.value = now.getFullYear();
      month.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      modal.showModal();
      modal.scrollTop = 0;
      load();
    };
  modal.onclose = () => {
    generation++;
    if (writing) api.cancelNarration?.().catch(() => {});
    writing = false;
    ending.value = '';
    personal.hidden = true;
    options.setAttribute('aria-expanded', 'false');
    stop();
    recorder = null;
    photos = [];
    serial = 0;
    order.replaceChildren();
    find('#album-order').hidden = true;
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
