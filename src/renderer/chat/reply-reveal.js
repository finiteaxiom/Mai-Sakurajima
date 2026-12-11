(() => {
  const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  window.createReplyReveal = bubble => {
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
      if (!incremental || reduced.matches || document.hidden || reading || !bubble.checkVisibility({ visibilityProperty: true }) || document.body.dataset.maiMotion !== 'full') {
        if (incremental) bubble.append(suffix);
        else bubble.textContent = text;
        return;
      }
      // Burst output catches up immediately; only its trailing phrase moves.
      const chars = [...segmenter.segment(suffix)].map(item => item.segment);
      const tail = chars.splice(Math.max(0, chars.length - 12));
      if (chars.length) bubble.append(chars.join(''));
      const batch = document.createElement('span');
      tail.forEach((char, i) => {
        const glyph = document.createElement('span');
        glyph.textContent = char;
        batch.append(glyph);
        glyph.animate([{ opacity: 0.2, top: '3px' }, { opacity: 1, top: '0px' }],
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
