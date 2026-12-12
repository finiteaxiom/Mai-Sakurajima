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

function renderLifeState() {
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

  const items = Array.isArray(lifeState.items) ? lifeState.items : [];
  lifeList.innerHTML = '';
  lifeEmpty.classList.toggle('memory-empty--hidden', items.length > 0);
  for (const item of items) {
    const article = document.createElement('article');
    article.className = 'life-item';
    if (item.completed) {
      article.classList.add('life-item--completed');
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = item.completed === true;
    checkbox.title = item.completed ? '标记为未完成' : '标记为已完成';
    checkbox.addEventListener('change', async () => {
      checkbox.disabled = true;
      try {
        lifeState = await api.toggleLifeItem(item.id, checkbox.checked);
        renderLifeState();
      } catch (error) {
        showNotice(errorText(error));
      }
    });

    const content = document.createElement('div');
    content.className = 'life-item__content';
    const title = document.createElement('p');
    title.textContent = item.title;
    const meta = document.createElement('small');
    meta.textContent = `${LIFE_KIND_LABELS[item.kind] || '待办'} · ${lifeDate(item.effectiveDueAt || item.dueAt)}${item.recurring === 'yearly' ? ' · 每年' : ''}${item.source === 'conversation' ? ' · 聊天识别' : ''}`;
    content.append(title, meta);

    const deleteButton = document.createElement('button');
    deleteButton.className = 'life-item__delete';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = '删除';
    deleteButton.addEventListener('click', async () => {
      deleteButton.disabled = true;
      try {
        lifeState = await api.deleteLifeItem(item.id);
        renderLifeState();
      } catch (error) {
        showNotice(errorText(error));
      }
    });
    article.append(checkbox, content, deleteButton);
    lifeList.appendChild(article);
  }
  renderCompanionContext();
}

async function refreshLifeState(isCurrent = () => true) {
  try {
    const nextState = await api.getLifeState();
    if (chatTurnCoordinator.getState().disposed || !isCurrent()) return false;
    lifeState = nextState;
    renderLifeState();
  } catch (error) {
    if (!chatTurnCoordinator.getState().disposed && isCurrent()) showNotice(errorText(error));
  }
}

async function addLifeItem() {
  const title = lifeTitleInput.value.trim();
  if (!title) {
    lifeTitleInput.focus();
    return;
  }
  addLifeItemButton.disabled = true;
  try {
    lifeState = await api.addLifeItem({
      title,
      kind: lifeKindSelect.value,
      dueAt: lifeDueAtInput.value,
      recurring: lifeRecurringSelect.value
    });
    lifeTitleInput.value = '';
    lifeDueAtInput.value = '';
    prepareLifeForm();
    renderLifeState();
  } catch (error) {
    showNotice(errorText(error));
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
    showNotice(errorText(error));
  } finally {
    resetMindButton.disabled = false;
  }
}
