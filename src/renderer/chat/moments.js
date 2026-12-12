function setMomentsStatus(message, isError = false) {
  momentsStatus.textContent = message;
  momentsStatus.classList.toggle('settings-status--error', isError);
}

function momentTimestamp(value) {
  const timestamp = messageTimestamp(value);
  return timestamp.label || '刚刚';
}

function visibleMomentCommentText(comment) {
  const original = String(comment?.content || '').trim();
  if (comment?.role !== 'assistant' || !original) return original;
  let normalized = original
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  for (let depth = 0; depth < 3; depth += 1) {
    try {
      const parsed = JSON.parse(normalized);
      if (typeof parsed === 'string') {
        normalized = parsed.trim();
        continue;
      }
      const candidate = parsed?.reply ?? parsed?.content ?? parsed?.message ?? parsed?.answer ?? parsed?.text;
      if (candidate !== undefined) {
        normalized = String(candidate).trim();
        continue;
      }
    } catch {
      // The backend repairs persisted data; this is a final display guard for partial JSON.
    }
    break;
  }
  const replyField = normalized.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/s);
  if (!replyField) return normalized;
  try {
    return JSON.parse(`"${replyField[1]}"`);
  } catch {
    return replyField[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
}

const momentDrafts = new Map();

function renderMoments() {
  const moments = Array.isArray(momentsState.moments) ? momentsState.moments : [];
  momentsList.innerHTML = '';
  momentsEmpty.classList.toggle('memory-empty--hidden', moments.length > 0);
  const enabled = momentsState.automaticEnabled !== false;
  const nextAt = Number(momentsState.meta?.nextPostAt) || 0;
  momentsAutoStatus.textContent = enabled
    ? `自动更新已开启${nextAt ? ` · 下次约 ${momentTimestamp(nextAt)}` : ''}`
    : '自动更新已关闭 · 仍可手动发布';
  momentsAutoStatus.classList.toggle('moments-auto-status--off', !enabled);

  let previousDate;
  for (const moment of moments) {
    const created = new Date(moment.createdAt);
    const date = Number.isFinite(created.getTime()) ? created.toLocaleDateString('zh-CN', { dateStyle: 'long' }) : '';
    if (date && date !== previousDate) {
      const day = document.createElement('h3');
      day.className = 'moment-date';
      day.textContent = date;
      momentsList.append(day);
      previousDate = date;
    }
    const article = document.createElement('article');
    article.className = 'moment-card';

    const header = document.createElement('header');
    header.className = 'moment-card__header';
    const avatar = document.createElement('img');
    avatar.src = '../../assets/mai-profile.png';
    avatar.alt = '';
    avatar.className = 'moment-avatar';
    const author = document.createElement('div');
    author.className = 'moment-author';
    const authorName = document.createElement('strong');
    authorName.textContent = '樱岛麻衣';
    const postedAt = document.createElement('time');
    postedAt.textContent = date ? created.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : momentTimestamp(moment.createdAt);
    postedAt.dateTime = moment.createdAt || '';
    author.append(authorName, postedAt);
    header.append(avatar, author);

    const body = document.createElement('p');
    body.className = 'moment-card__content';
    body.textContent = moment.content;

    const comments = document.createElement('div');
    comments.className = 'moment-comments';
    for (const comment of Array.isArray(moment.comments) ? moment.comments : []) {
      const row = document.createElement('div');
      row.className = `moment-comment moment-comment--${comment.role}`;
      const commentMain = document.createElement('p');
      const name = document.createElement('strong');
      name.textContent = comment.role === 'user' ? '你：' : '麻衣：';
      const text = document.createElement('span');
      text.textContent = visibleMomentCommentText(comment);
      commentMain.append(name, text);
      const time = document.createElement('time');
      time.textContent = momentTimestamp(comment.createdAt);
      time.dateTime = comment.createdAt || '';
      row.append(commentMain, time);
      comments.appendChild(row);
    }

    const form = document.createElement('form');
    form.className = 'moment-reply-form';
    const input = document.createElement('textarea');
    input.rows = 1;
    input.maxLength = 600;
    input.placeholder = '回复麻衣…';
    input.value = momentDrafts.get(moment.id) || '';
    input.addEventListener('input', () => {
      if (input.value) momentDrafts.set(moment.id, input.value);
      else momentDrafts.delete(moment.id);
    });
    input.setAttribute('aria-label', '回复这条动态');
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'moment-reply-button';
    submit.textContent = momentRepliesInFlight.has(moment.id) ? '回复中…' : '回复';
    input.disabled = momentRepliesInFlight.has(moment.id);
    submit.disabled = momentRepliesInFlight.has(moment.id);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      sendMomentComment(moment.id, input.value);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    form.append(input, submit);

    article.append(header, body);
    window.maiLiving?.postcard(article, moment);
    if (comments.childElementCount) {
      article.appendChild(comments);
    }
    article.appendChild(form);
    momentsList.appendChild(article);
  }
}

async function refreshMoments() {
  try {
    momentsState = await api.getMomentsState();
    renderMoments();
  } catch (error) {
    setMomentsStatus(errorText(error), true);
  }
}

async function openMoments() {
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  closeHistory();
  setMomentsStatus('');
  momentsOverlay.classList.remove('overlay--hidden');
  closeMomentsButton.focus({ preventScroll: true });
  await refreshMoments();
}

function closeMoments() {
  momentsOverlay.classList.add('overlay--hidden');
  momentsButton.focus({ preventScroll: true });
}

async function generateMoment() {
  generateMomentButton.disabled = true;
  setMomentsStatus('麻衣正在想写点什么…');
  try {
    momentsState = await api.generateMoment();
    renderMoments();
    setMomentsStatus('新动态已经发好了。');
  } catch (error) {
    setMomentsStatus(errorText(error), true);
  } finally {
    generateMomentButton.disabled = false;
  }
}

async function sendMomentComment(postId, rawContent) {
  const content = String(rawContent || '').trim();
  if (!content || momentRepliesInFlight.has(postId)) {
    return;
  }
  momentRepliesInFlight.add(postId);
  renderMoments();
  setMomentsStatus('麻衣正在回复你…');
  try {
    momentsState = await api.commentOnMoment({ postId, content });
    momentDrafts.delete(postId);
    setMomentsStatus('麻衣回复了你的评论。');
  } catch (error) {
    setMomentsStatus(errorText(error), true);
  } finally {
    momentRepliesInFlight.delete(postId);
    renderMoments();
  }
}
