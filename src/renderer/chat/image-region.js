(() => {
  const dialog = document.getElementById('image-region');
  const canvas = dialog.querySelector('canvas');
  const fields = [...dialog.querySelectorAll('input')];
  const apply = dialog.querySelector('[data-apply]');
  const keys = ['x', 'y', 'width', 'height'];

  window.chooseImageRegion = async attachment => {
    if (dialog.open) return null;
    const { width, height } = attachment;
    const save = dialog.querySelector('[data-save-region]');
    const status = dialog.querySelector('[data-save-status]');
    status.textContent = '';
    const sessionId = activeChatSessionId();
    let saving = false;
    const image = new Image();
    const context = canvas.getContext('2d');
    let start, result;
    const lens = document.createElement('canvas');
    lens.width = lens.height = 144;
    lens.className = 'region-lens';
    lens.hidden = true;
    lens.setAttribute('aria-hidden', 'true');
    dialog.append(lens);
    const zoom = lens.getContext('2d');
    function magnify(event) {
      const [x, y] = point(event);
      const box = canvas.getBoundingClientRect(), frame = dialog.getBoundingClientRect();
      const scale = box.width * 3 / width;
      zoom.clearRect(0, 0, 144, 144);
      zoom.drawImage(image, 72 - x * scale, 72 - y * scale, width * scale, height * scale);
      zoom.fillStyle = '#ae7bc8';
      zoom.fillRect(64, 71, 16, 2);
      zoom.fillRect(71, 64, 2, 16);
      lens.style.left = (event.clientX > box.left + box.width / 2 ? 16 : dialog.clientWidth - 164) + 'px';
      lens.style.top = (box.top - frame.top + dialog.scrollTop) + 'px';
      lens.hidden = false;
    }
    const events = new AbortController();
    const listen = (element, type, handler) => element.addEventListener(type, handler, { signal: events.signal });
    const read = () => Object.fromEntries(fields.map((field, i) => [keys[i], field.valueAsNumber]));
    const write = rect => fields.forEach((field, i) => { field.value = rect[keys[i]]; });
    function paint() {
      const { x, y, width: w, height: h } = read();
      apply.disabled = ![x,y,w,h].every(Number.isInteger) || x < 0 || y < 0 || w < 1 || h < 1
        || x + w > width || y + h > height;
      save.disabled = saving || apply.disabled;
      if (!image.naturalWidth) return;
      context.drawImage(image, 0, 0);
      if (apply.disabled) return;
      const sx = canvas.width / width, sy = canvas.height / height;
      context.fillStyle = 'rgba(20, 18, 28, 0.48)';
      context.beginPath();
      context.rect(0, 0, canvas.width, canvas.height);
      context.rect(x*sx, y*sy, w*sx, h*sy);
      context.fill('evenodd');
      context.strokeStyle = '#bca4f0';
      context.lineWidth = 2;
      context.strokeRect(x*sx, y*sy, w*sx, h*sy);
    }
    function point(event) {
      const box = canvas.getBoundingClientRect();
      return [Math.max(0, Math.min(width, Math.round((event.clientX-box.left)*width/box.width))),
        Math.max(0, Math.min(height, Math.round((event.clientY-box.top)*height/box.height)))];
    }
    function update(event) {
      if (!start || !canvas.hasPointerCapture(event.pointerId)) return;
      const [x,y] = point(event);
      write({ x: Math.min(start[0],x), y: Math.min(start[1],y), width: Math.abs(start[0]-x), height: Math.abs(start[1]-y) });
      paint();
    }
    // 每次打开独立订阅，切换会话或 Esc 关闭时也释放解码后的图片。
    dialog.showModal();
    const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
    try {
      apply.disabled = save.disabled = true;
      listen(save, 'click', async () => {
        saving = save.disabled = true;
        try {
          const saved = await api.saveChatRegion({ sessionId, id: attachment.id, region: read() });
          if (!events.signal.aborted) status.textContent = saved.ok ? (saved.saved ? '选区已保存为本地 PNG，不会加入聊天记录。' : '') : saved.error.userMessage;
        } catch { if (!events.signal.aborted) status.textContent = '无法保存选区。'; }
        finally {
          saving = false;
          if (!events.signal.aborted) save.disabled = apply.disabled;
        }
      });
      listen(dialog.querySelector('[data-cancel]'), 'click', () => dialog.close());
      image.src = attachment.preview;
      await image.decode();
      if (!dialog.open) return null;
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      write(attachment.region || { x: 0, y: 0, width, height });
      fields.forEach(field => listen(field, 'input', paint));
      listen(canvas, 'pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        start = point(event);
        canvas.setPointerCapture(event.pointerId);
      });
      listen(canvas, 'pointermove', event => { update(event); magnify(event); });
      listen(canvas, 'pointerleave', () => { lens.hidden = true; });
      listen(canvas, 'pointerup', () => { lens.hidden = true; });
      listen(canvas, 'pointerup', event => { update(event); start = null; });
      listen(canvas, 'lostpointercapture', () => { start = null; });
      listen(apply, 'click', () => {
        const region = read();
        const thumb = document.createElement('canvas');
        const scale = 80 / Math.max(region.width, region.height);
        thumb.width = Math.max(1, Math.round(region.width * scale));
        thumb.height = Math.max(1, Math.round(region.height * scale));
        thumb.getContext('2d').drawImage(image, region.x*canvas.width/width, region.y*canvas.height/height,
          region.width*canvas.width/width, region.height*canvas.height/height, 0, 0, thumb.width, thumb.height);
        result = { region, regionThumbnail: thumb.toDataURL() };
        dialog.close();
      });
      paint();
      await closed;
      return result;
    } finally {
      events.abort();
      lens.remove();
      if (dialog.open) dialog.close();
      canvas.width = canvas.height = 1;
    }
  };
})();
