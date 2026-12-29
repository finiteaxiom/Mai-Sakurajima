function waitFor(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function setMindMeter(bar, valueElement, value) {
  const normalized = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  bar.style.width = `${normalized}%`;
  valueElement.textContent = String(normalized);
}

function lifeDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
}

// Calendar dates are local civil dates. Moving a week must also work over DST and year boundaries.
const agendaView = (() => {
  const get = id => document.getElementById(id);
  const form = get('agenda-form');
  const week = get('agenda-week');
  let day = new Date();
  let all = false;
  const {due: dateOf, sameDay: same} = dailyAgenda;
  function offset(date,n) { return new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12); }
  function select(next) {
    day = next;
    all = false;
    renderLifeState();
  }
  function toggle(id,open) {
    const trigger = get(id);
    trigger.setAttribute('aria-expanded', String(open));
    get(trigger.getAttribute('aria-controls')).hidden = !open;
  }
  function add() {
    if (form.hidden && !lifeTitleInput.value) {
      const due = new Date(Date.now() + 3600000);
      if (!all && !same(day,new Date())) due.setFullYear(day.getFullYear(),day.getMonth(),day.getDate());
      lifeDueAtInput.value = localDateTimeInputValue(due);
    }
    toggle('agenda-new',true);
    lifeTitleInput.focus();
  }
  function showInfo() {
    toggle('agenda-info',true);
    get('agenda-details').scrollIntoView({block:'nearest'});
  }
  get('agenda-new').onclick = () => form.hidden ? add() : toggle('agenda-new',false);
  get('agenda-info').onclick = () => get('agenda-details').hidden ? showInfo() : toggle('agenda-info',false);
  get('week-prev').onclick = () => select(offset(day,-7));
  get('week-next').onclick = () => select(offset(day,7));
  get('week-now').onclick = () => select(new Date());
  get('agenda-all').onclick = () => { all = !all; renderLifeState(); };
  function render(items) {
    const start = offset(day,-((day.getDay()+6)%7));
    const today = new Date();
    const first = new Date(start).setHours(0,0,0,0);
    const end = offset(start,7).setHours(0,0,0,0);
    const pending = items.filter(item => {
      const time = dateOf(item).getTime();
      return !item.completed && (all || (time >= first && time < end));
    });
    get('agenda-month').textContent = day.toLocaleDateString('zh-CN',{year:'numeric',month:'long'});
    get('agenda-label').textContent = all ? '全部日程' : same(day,today) ? '今天' :
      day.toLocaleDateString('zh-CN',{month:'long',day:'numeric'});
    get('agenda-all').textContent = all ? '按天查看' : '全部日程';
    get('agenda-summary').textContent = items.length
      ? (all ? '全部日程' : '这一周') + (pending.length ? '还有 ' + pending.length + ' 件事待完成。' : '没有待办了。')
      : '待办、约定与纪念日，都可以记在这里。';
    week.replaceChildren();
    for (let i=0;i<7;i++) {
      const date = offset(start,i);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '周'+'一二三四五六日'[i];
      const number = document.createElement('span');
      number.textContent = date.getDate();
      btn.append(number);
      const hasItems = items.some(item => same(date,dateOf(item)) && !item.completed);
      btn.classList.toggle('has-items',hasItems);
      btn.setAttribute('aria-label',date.toLocaleDateString('zh-CN',{dateStyle:'full'}) + (hasItems ? '，有待办' : ''));
      btn.setAttribute('aria-pressed',!all && same(day,date));
      if (same(date,today)) btn.setAttribute('aria-current','date');
      btn.onclick = () => { select(date); week.children[i].focus({preventScroll:true}); };
      week.append(btn);
    }
    return all ? items : items.filter(item=>same(dateOf(item),day)).sort((a,b)=>dateOf(a)-dateOf(b));
  }
  return {
    render, add, showInfo,
    showAll() { all = true; renderLifeState(); },
    showItem(id) {
      const item = lifeState.items?.find(entry => entry.id === id);
      if (!item) return;
      select(dateOf(item));
      const row = [...lifeList.children].find(entry => entry.dataset.itemId === id);
      if (!row) return;
      row.classList.add('agenda-selected');
      row.querySelector('input').focus({preventScroll:true});
      row.scrollIntoView({block:'nearest'});
    },
    rollover(priorDay) {
      if (same(day, priorDay)) day = new Date();
    },
    enter() {
      if (form.hidden) day = new Date();
      all = false;
    },
    saved(date) {
      day = Number.isFinite(date.getTime()) ? date : new Date();
      all = false;
      toggle('agenda-new',false);
      if (!lifeOverlay.classList.contains('overlay--hidden')) get('agenda-new').focus({preventScroll:true});
    }
  };
})();

function renderLifeState(changedId) {
  const mind = lifeState.mind || {};
  relationshipStage.textContent = mind.relationshipStageLabel || '熟悉';
  mindMood.textContent = MIND_MOOD_LABELS[mind.mood] || '平静';
  setMindMeter(intimacyBar, intimacyValue, mind.intimacy);
  setMindMeter(trustBar, trustValue, mind.trust);
  setMindMeter(energyBar, energyValue, mind.energy);
  activeTopic.textContent = mind.activeTopic
    ? `正在关注：${mind.activeTopic}`
    : '当前没有持续关注的话题。';
  pendingQuestion.textContent = mind.pendingQuestion
    ? `等待回答：${mind.pendingQuestion}`
    : '没有等待回答的问题。';

  const weather = lifeState.weather;
  if (weather) {
    weatherSummary.textContent = `${weather.locationName || weather.city} · ${weather.description} · ${weather.temperature}℃`;
    weatherDetail.textContent = `体感 ${weather.apparentTemperature}℃ · 风速 ${weather.windSpeed} km/h${weather.stale ? ' · 缓存数据' : ''}`;
  } else if (lifeState.weatherEnabled) {
    weatherSummary.textContent = `${lifeState.weatherCity || '所选城市'} · 等待刷新`;
    weatherDetail.textContent = '点击“刷新”获取当前天气。';
  } else {
    weatherSummary.textContent = '未开启';
    weatherDetail.textContent = '可以在 陪伴偏好中填写城市并开启。';
  }
  refreshWeatherButton.disabled = !lifeState.weatherEnabled;

  const items = agendaView.render(Array.isArray(lifeState.items) ? lifeState.items : []);
  lifeList.innerHTML = '';
  lifeEmpty.classList.toggle('memory-empty--hidden', items.length > 0);
  lifeEmpty.firstChild.textContent = lifeState.items?.length ? '这一天还没有安排。' : '还没有日程。可以手动添加，也可以在聊天里告诉麻衣。';
  document.getElementById('empty-life-add').textContent = '添加安排';
  for (const item of items) {
    const article = document.createElement('article');
    article.className = 'life-item';
    article.dataset.itemId = item.id;
    if (item.completed) {
      article.classList.add('life-item--completed');
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = item.completed === true;
    checkbox.setAttribute('aria-label', item.title);
    checkbox.title = item.completed ? '标记为未完成' : '标记为已完成';
    checkbox.addEventListener('change', async () => {
      checkbox.disabled = true;
      try {
        lifeState = await api.toggleLifeItem(item.id, checkbox.checked);
        renderLifeState(item.id);
      } catch (error) {
        checkbox.checked = item.completed === true;
        checkbox.disabled = false;
        window.maiPages.notify(errorText(error),true);
      }
    });

    const content = document.createElement('div');
    content.className = 'life-item__content';
    const title = document.createElement('p');
    title.textContent = item.title;
    const meta = document.createElement('small');
    const due = new Date(item.effectiveDueAt || item.dueAt);
    const date = Number.isFinite(due.getTime()) ? due.toLocaleDateString('zh-CN') : '未定';
    meta.textContent = [LIFE_KIND_LABELS[item.kind] || '待办', date,
      dailyAgenda.repeat[item.recurring], item.source === 'conversation' && '聊天识别'].filter(Boolean).join(' · ');
    content.append(title, meta);
    if (item.notes) {
      const notes = document.createElement('small');
      notes.textContent = item.notes;
      content.append(notes);
    }

    const deleteButton = document.createElement('button');
    deleteButton.className = 'life-item__delete';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = '删除';
    deleteButton.addEventListener('click', async () => {
      if (!confirm('删除这条安排？')) return;
      deleteButton.disabled = true;
      try {
        lifeState = await api.deleteLifeItem(item.id);
        renderLifeState();
      } catch (error) {
        deleteButton.disabled = false;
        window.maiPages.notify(errorText(error),true);
      }
    });
    const time = document.createElement('time');
    time.textContent = Number.isFinite(due.getTime()) ? due.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}) : '未定';
    deleteButton.setAttribute('aria-label', '删除安排 ' + item.title);
    article.append(time, checkbox, content, deleteButton);
    lifeList.appendChild(article);
    if (changedId && item.id === changedId) {
      article.classList.add('just-changed');
      checkbox.focus({preventScroll:true});
    }
  }
  renderCompanionContext();
}

// 助手广播只带部分事项。内容改变时用完整生活快照更新，不用截断的列表替换日程。
let lifeRequest = 0;
function syncAgenda(state) {
  if (!Array.isArray(state?.lifeItems)) return;
  const before = lifeState.items || [];
  if (before.length !== state.lifeItems.length || state.lifeItems.some((item, i) =>
    ['id','title','completed','dueAt','effectiveDueAt','recurring','kind','notes'].some(key => item[key] !== before[i]?.[key])
  )) refreshLifeState();
}

async function refreshLifeState(isCurrent = () => true) {
  const request = ++lifeRequest;
  const current = lifeState;
  try {
    const nextState = await api.getLifeState();
    if (request !== lifeRequest || current !== lifeState || chatTurnCoordinator.getState().disposed || !isCurrent()) return false;
    lifeState = nextState;
    if (lifeOverlay.classList.contains('overlay--hidden')) renderCompanionContext();
    else renderLifeState();
  } catch (error) {
    if (!chatTurnCoordinator.getState().disposed && isCurrent()) window.maiPages.notify(errorText(error),true);
  }
}

async function addLifeItem() {
  if (addLifeItemButton.disabled) return;
  const title = lifeTitleInput.value.trim();
  if (!title) {
    lifeTitleInput.focus();
    return;
  }
  const kind = lifeKindSelect.value;
  const dueAt = lifeDueAtInput.value;
  const recurring = lifeRecurringSelect.value;
  addLifeItemButton.disabled = true;
  try {
    lifeState = await api.addLifeItem({ title, kind, dueAt, recurring });
    if (title === lifeTitleInput.value.trim() && kind === lifeKindSelect.value &&
        dueAt === lifeDueAtInput.value && recurring === lifeRecurringSelect.value) {
      agendaView.saved(new Date(dueAt));
      lifeTitleInput.value = '';
      lifeDueAtInput.value = '';
      prepareLifeForm();
    }
    renderLifeState();
  } catch (error) {
    window.maiPages.notify(errorText(error),true);
  } finally {
    addLifeItemButton.disabled = false;
  }
}

async function refreshWeather() {
  refreshWeatherButton.disabled = true;
  weatherDetail.textContent = '正在获取天气…';
  try {
    lifeState = await api.refreshWeather();
    renderLifeState();
  } catch (error) {
    weatherDetail.textContent = errorText(error);
  } finally {
    refreshWeatherButton.disabled = !lifeState.weatherEnabled;
  }
}

async function resetMind() {
  if (!window.confirm('确定重置麻衣的情绪、关系阶段和未完成话题吗？长期记忆、历史和生活事项不会删除。')) {
    return;
  }
  resetMindButton.disabled = true;
  try {
    lifeState = await api.resetMind();
    renderLifeState();
  } catch (error) {
    window.maiPages.notify(errorText(error),true);
  } finally {
    resetMindButton.disabled = false;
  }
}
