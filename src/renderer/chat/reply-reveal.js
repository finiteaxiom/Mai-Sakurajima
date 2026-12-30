(() => {
  // 用户自己输入的换行属于同一条。段落分隔符仅用于保留连续发送的气泡边界。
  const separator = '\u2029';
  function userParts(text) {
    const parts = text.split(separator, 9);
    return parts.length <= 8 && parts.every(part => part.trim()) ? parts : [text];
  }

  function replyParts(text, prompt = '') {
    // 结构化内容、原样抄录及长文应当整体阅读和复制。不要拆开引号内的句子。
    if (text.length > 180 || /抄录|照抄|原样|逐字|逐行|一字不|转录|转写|识别.{0,6}(?:字|文本)|提取.{0,6}(?:字|文本|字段)|OCR|代码|翻译|誊写|transcri(?:be|pt)|verbatim/i.test(prompt)
      || /[`{}<>|\t]|~~~|https?:\/\/|^\s*(?:#{1,6}\s|[-*+•]\s|\d+[.、)]\s*|[一二三四五六七八九十]+、)|[：:]\s*\S+\s*\n|(?:^|\n)\s*[A-Za-z_$][\w.$]*\s*[=(]/m.test(text)
      || /[“”「」『』"]/.test(text) || !/[\u3400-\u9fff]/.test(text)) return [text];
    const paragraphs = text.split(/\r?\n(?:\s*\r?\n)*/).map(line => line.trim()).filter(Boolean);
    if (paragraphs.length > 1) return paragraphs.length <= 3 ? paragraphs : [text];
    if (text.length < 9) return [text];
    const sentences = text.split(/(?<=[。？！!?])(?=[^。？！!?\s])/u);
    if (sentences.length > 3) return [sentences[0], sentences[1], sentences.slice(2).join('')];
    return sentences;
  }

  const parts = { separator, userParts, replyParts };
  if (typeof module === 'object' && module.exports) module.exports = parts;
  if (typeof window === 'undefined') return;
  window.MaiChatBubbles = parts;
  // 新消息到来时让上一条完整呈现，只处理回复文字的渐显，不打断头像或场景动效。
  parts.finishReply = article => {
    if (!article?.classList.contains('message--assistant')) return;
    for (const animation of article.getAnimations({ subtree: true })) {
      if (animation.id === 'mai-reply-reveal') animation.finish();
    }
  };
  const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function animateReply(bubble) {
    const selection = getSelection();
    return !document.body.classList.contains('eco-session') && !document.body.classList.contains('quiet-motion')
      && !reduced.matches && !document.hidden && (!selection || selection.isCollapsed)
      && document.body.dataset.maiMotion === 'full' && bubble.checkVisibility({ visibilityProperty: true });
  }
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
      if (!incremental || !animateReply(bubble)) {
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
          { id: 'mai-reply-reveal', duration: 150, delay: i * 14, fill: 'backwards', easing: 'ease-out' });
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

  // 同一助手记录只维护一个待定节点。流式前缀按气泡增量更新，最终正文可纠正前缀。
  window.createReplyBubbles = (article, options) => {
    const bubbles = [];
    return text => {
      const lines = replyParts(text, options.prompt);
      while (bubbles.length > lines.length) bubbles.pop().node.remove();
      lines.forEach((line, index) => {
        if (!bubbles[index]) {
          const node = index ? document.createElement('div') : article.querySelector('.bubble');
          if (index) {
            node.className = 'bubble';
            bubbles[index - 1].node.after(node);
          }
          const now = performance.now();
          const delay = index && animateReply(node) ? Math.max(0, bubbles[index - 1].nextAt - now) : 0;
          if (delay) node.animate([{ opacity: 0 }, { opacity: 1 }], { id: 'mai-reply-reveal', duration: 140, delay, fill: 'backwards' });
          bubbles.push({ node, startAt: now + delay, reveal: window.createReplyReveal(node, options) });
        }
        const bubble = bubbles[index];
        if (bubble.line === line) return;
        bubble.line = line;
        bubble.nextAt = Math.max(bubble.startAt, performance.now()) + 360;
        bubble.reveal(line);
      });
    };
  };
})();
