(() => {
  const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  window.createReplyReveal = (bubble, { image = false } = {}) => {
    let previous = '';
    let started = false;
    return text => {
      if (started && previous === text) return;
      if (!started) bubble.replaceChildren();
      started = true;
      const incremental = text.startsWith(previous);
      const suffix = text.slice(previous.length);
      previous = text;
      const selection = getSelection();
      const reading = selection && !selection.isCollapsed;
      if (!incremental || document.body.classList.contains('eco-session') || reduced.matches || document.hidden || reading || !bubble.checkVisibility({ visibilityProperty: true }) || document.body.dataset.maiMotion !== 'full') {
        if (incremental) bubble.append(suffix);
        else bubble.textContent = text;
        return;
      }
      // Burst output catches up immediately; only its trailing phrase moves.
      const chars = [...segmenter.segment(suffix)].map(item => item.segment);
      const tail = [];
      if ((image || chars.length > 24) && chars.length > 12) {
        // 视觉引擎也可能成段输出，以有限数量的连续字组完成同一轮渐显。
        const groupSize = Math.ceil(chars.length / 12);
        for (let i = 0; i < chars.length; i += groupSize) tail.push(chars.slice(i, i + groupSize).join(''));
        chars.length = 0;
      } else {
        tail.push(...chars.splice(Math.max(0, chars.length - 12)));
      }
      if (chars.length) bubble.append(chars.join(''));
      const batch = document.createElement('span');
      tail.forEach((char, i) => {
        const glyph = document.createElement('span');
        glyph.textContent = char;
        if (char.length > 2 || /\s/.test(char)) glyph.className = 'reply-phrase';
        batch.append(glyph);
        glyph.animate([{ opacity: 0.2, transform: 'translateY(3px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 150, delay: i * 14, fill: 'backwards', easing: 'ease-out' });
      });
      batch.className = 'reply-reveal';
      bubble.append(batch);
      setTimeout(() => {
        if (batch.parentNode === bubble && !getSelection()?.containsNode(batch, true)) {
          batch.replaceWith(batch.textContent);
          bubble.normalize();
        }
      }, 340);
    };
  };
})();
