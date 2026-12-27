const EPISODE_CATEGORY_LABELS = {
  milestone: '重要节点',
  emotion: '情绪时刻',
  relationship: '关系回忆',
  achievement: '值得庆祝',
  setback: '困难时刻',
  health: '健康经历',
  daily: '生活片段',
  other: '共同回忆'
};

const TOPIC_STATUS_LABELS = {
  active: '继续关注',
  waiting: '等待回答',
  resolved: '已经完成',
  paused: '暂时搁置'
};

function sharedLifeDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '时间未知';
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function miniAction(label, title, onClick, danger = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `mini-action${danger ? ' mini-action--danger' : ''}`;
  button.textContent = label;
  button.title = title;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await onClick();
    } catch (error) {
      window.maiPages.notify(errorText(error),true);
    } finally {
      button.disabled = false;
    }
  });
  return button;
}

const TIMELINE_TYPE_LABELS = {
  episode: '共同事件',
  memory: '长期记忆',
  moment: '私人动态',
  task: '生活事项',
  relationship: '人物关系',
  project: '项目目标',
  habit: '持续习惯',
  manual: '手动记录'
};

async function locateOriginalSource(source = {}) {
  const result = await api.locateSource({
    sessionId: source.sessionId || source.sourceSessionId,
    messageId: source.messageId || source.sourceMessageId,
    evidence: source.evidence
  });
  if (!result?.found) {
    window.maiPages.notify('这条内容对应的历史对话可能已经被删除，暂时无法定位原话。',true);
    return;
  }
  applyChatState(result);
  closeSharedLife();
  closeMemory();
  setTimeout(() => {
    const target = messagesElement.querySelector(`[data-message-id="${CSS.escape(result.targetMessageId)}"]`);
    if (!target) return;
    target.classList.add('message--source-highlight');
    target.scrollIntoView({ behavior: document.body.dataset.maiMotion === 'full' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant', block: 'center' });
    setTimeout(() => target.classList.remove('message--source-highlight'), 2200);
  }, 80);
}

function renderLifeHubCollections() {
  const timeline = Array.isArray(lifeHubState?.timeline) ? lifeHubState.timeline : [];
  const people = Array.isArray(lifeHubState?.people) ? lifeHubState.people : [];
  const digests = Array.isArray(lifeHubState?.digests) ? lifeHubState.digests : [];
  timelineList.innerHTML = '';
  peopleList.innerHTML = '';
  digestsList.innerHTML = '';
  timelineEmpty.classList.toggle('memory-empty--hidden', timeline.length > 0);
  peopleEmpty.classList.toggle('memory-empty--hidden', people.length > 0);
  digestsEmpty.classList.toggle('memory-empty--hidden', digests.length > 0);

  for (const entry of timeline) {
    const article = document.createElement('article');
    article.className = `hub-item${entry.pinned ? ' hub-item--pinned' : ''}`;
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = entry.title;
    const summary = document.createElement('p');
    summary.textContent = entry.summary;
    const meta = document.createElement('small');
    meta.textContent = `${sharedLifeDate(entry.occurredAt)} · ${TIMELINE_TYPE_LABELS[entry.type] || entry.type} · 重要度 ${entry.importance || 1}/5`;
    content.append(title, summary, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (entry.source?.messageId || entry.source?.evidence) {
      actions.append(miniAction('查看原话', '回到产生这条记录的历史消息', () => locateOriginalSource(entry.source)));
    }
    article.append(content, actions);
    timelineList.appendChild(article);
  }

  for (const person of people) {
    const article = document.createElement('article');
    article.className = 'hub-item';
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = `${person.name} · ${person.relation}`;
    const notes = document.createElement('p');
    notes.textContent = person.notes || (person.manual ? '手动确认的人物关系' : '来自对话中的明确关系');
    const meta = document.createElement('small');
    meta.textContent = `${person.manual ? '手动确认' : `可信度 ${Math.round((person.confidence || 0) * 100)}%`} · 最近提及 ${sharedLifeDate(person.lastSeenAt)}`;
    content.append(title, notes, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    const evidence = person.evidence?.at(-1);
    if (evidence) actions.append(miniAction('查看原话', '回到最初提及这个人的消息', () => locateOriginalSource(evidence)));
    actions.append(
      miniAction('修正', '修改姓名、关系或备注', async () => {
        const values = await openInputDialog({
          title: '修正人物关系',
          description: '修改后的内容会作为今后理解你们关系的依据。',
          fields: [
            { name: 'name', label: '姓名或称呼', value: person.name, maxLength: 80 },
            { name: 'relation', label: '与你的关系', value: person.relation, maxLength: 80 },
            { name: 'notes', label: '备注', value: person.notes || '', type: 'textarea', required: false, maxLength: 800 }
          ]
        });
        if (!values) return;
        lifeHubState = await api.updatePerson(person.id, values);
        renderSharedLife();
      }),
      miniAction('删除', '删除这条人物关系', async () => {
        if (!window.confirm(`确定删除“${person.name}”的人物关系记录吗？`)) return;
        lifeHubState = await api.deletePerson(person.id);
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    peopleList.appendChild(article);
  }

  for (const digest of digests) {
    const article = document.createElement('article');
    article.className = 'hub-item';
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = `${digest.period === 'week' ? '周记' : '日记'} · ${digest.title}`;
    const summary = document.createElement('p');
    summary.textContent = digest.content;
    const meta = document.createElement('small');
    meta.textContent = `关联 ${digest.entryIds?.length || 0} 条时间线记录 · 本地自动整理`;
    content.append(title, summary, meta);
    article.appendChild(content);
    digestsList.appendChild(article);
  }

  renderDatabaseHealth(lifeHubState?.health);
}

function renderDatabaseHealth(health) {
  if (!health) {
    healthTitle.textContent = '尚未检查数据库';
    healthSummary.textContent = '';
    healthDetails.innerHTML = '';
    return;
  }
  const labels = { healthy: '数据库状态良好', warning: '数据库有可处理的提醒', error: '数据库需要修复' };
  healthTitle.textContent = labels[health.status] || '数据库检查完成';
  healthSummary.textContent = `${health.counts?.messages || 0} 条消息 · ${health.counts?.facts || 0} 条记忆 · ${health.counts?.projects || 0} 个项目 · ${health.counts?.habits || 0} 个习惯 · ${health.counts?.timeline || 0} 条时间线`;
  healthDetails.innerHTML = '';
  const messages = [...(health.errors || []), ...(health.warnings || [])];
  const detail = document.createElement('p');
  detail.textContent = messages.length ? messages.join('；') : `未发现结构错误；数据库大小约 ${(Number(health.bytes || 0) / 1024).toFixed(1)} KB。`;
  healthDetails.appendChild(detail);
}

const CONTINUITY_TYPE_LABELS = {
  conversation: '历史对话',
  memory: '长期记忆',
  timeline: '时间线',
  person: '人物',
  project: '项目',
  habit: '习惯',
  moment: '朋友圈',
  episode: '共同回忆',
  topic: '未完话题'
};

const PROJECT_STATUS_LABELS = {
  active: '进行中',
  paused: '已暂停',
  completed: '已完成',
  archived: '已归档'
};

const HABIT_FREQUENCY_LABELS = {
  daily: '每天',
  weekdays: '工作日',
  weekly: '每周'
};

// 共同计划、习惯和可回顾记忆使用 Main 返回的公开投影；这里组装展示与编辑入口。
function renderContinuityCollections() {
  const projects = Array.isArray(continuityState?.projects) ? continuityState.projects : [];
  const habits = Array.isArray(continuityState?.habits) ? continuityState.habits : [];
  const reviews = Array.isArray(continuityState?.reviews) ? continuityState.reviews : [];
  projectsList.innerHTML = '';
  habitsList.innerHTML = '';
  reviewList.innerHTML = '';
  projectsEmpty.classList.toggle('memory-empty--hidden', projects.length > 0);
  habitsEmpty.classList.toggle('memory-empty--hidden', habits.length > 0);
  reviewEmpty.classList.toggle('memory-empty--hidden', reviews.length > 0);
  projectsSummary.textContent = `${projects.filter((item) => item.status === 'active').length} 个进行中项目 · 所有步骤和进度只保存在本机。`;
  habitsSummary.textContent = `${habits.filter((item) => item.active).length} 个启用习惯 · 今天还有 ${continuityState.summary?.dueHabits || 0} 项待完成。`;
  reviewSummary.textContent = reviews.length
    ? `${reviews.length} 条记忆建议核验。确认、修正或标记误会后会立即更新记忆账本。`
    : '没有需要核验的记忆，当前记忆账本很干净。';

  for (const project of projects) {
    const article = document.createElement('article');
    article.className = `hub-item${project.status === 'active' ? ' hub-item--pinned' : ''}`;
    article.dataset.projectId = project.id;
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = project.title;
    const outcome = document.createElement('p');
    outcome.textContent = project.outcome || '还没有填写最终目标。';
    const meta = document.createElement('small');
    meta.textContent = `${PROJECT_STATUS_LABELS[project.status] || project.status} · 优先级 ${project.priority}/5 · 进度 ${project.progress || 0}%${project.targetAt ? ` · 目标 ${sharedLifeDate(project.targetAt)}` : ''}`;
    const progress = document.createElement('div');
    progress.className = 'continuity-progress';
    const progressBar = document.createElement('i');
    progressBar.style.width = `${Math.max(0, Math.min(100, Number(project.progress) || 0))}%`;
    progress.appendChild(progressBar);
    content.append(title, outcome, meta, progress);
    if (project.steps?.length) {
      const steps = document.createElement('div');
      steps.className = 'project-steps';
      for (const step of project.steps) {
        const row = document.createElement('label');
        row.className = `project-step${step.status === 'done' ? ' project-step--done' : ''}`;
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = step.status === 'done';
        checkbox.addEventListener('change', async () => {
          checkbox.disabled = true;
          try {
            continuityState = await api.updateProjectStep(project.id, step.id, { status: checkbox.checked ? 'done' : 'todo' });
            renderSharedLife();
          } catch (error) {
            checkbox.checked = !checkbox.checked;
            checkbox.disabled = false;
            showNotice(errorText(error));
          }
        });
        const stepTitle = document.createElement('span');
        stepTitle.textContent = step.title;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '×';
        remove.title = '删除步骤';
        remove.addEventListener('click', async (event) => {
          event.preventDefault();
          continuityState = await api.deleteProjectStep(project.id, step.id);
          renderSharedLife();
        });
        row.append(checkbox, stepTitle, remove);
        steps.appendChild(row);
      }
      content.appendChild(steps);
    }
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (project.source?.messageId || project.source?.evidence) {
      actions.append(miniAction('查看原话', '回到项目来源消息', () => locateOriginalSource(project.source)));
    }
    actions.append(miniAction('加步骤', '为项目添加一个可执行步骤', async () => {
      const values = await openInputDialog({
        title: '添加项目步骤',
        description: `项目：${project.title}`,
        submitLabel: '添加',
        fields: [{ name: 'title', label: '下一步要做什么', maxLength: 160 }]
      });
      if (!values) return;
      continuityState = await api.addProjectStep(project.id, { title: values.title });
      renderSharedLife();
    }));
    if (project.status === 'active') {
      actions.append(
        miniAction('完成', '标记整个项目已完成', async () => {
          continuityState = await api.updateProject(project.id, { status: 'completed' });
          renderSharedLife();
        }),
        miniAction('暂停', '暂时停止主动跟进', async () => {
          continuityState = await api.updateProject(project.id, { status: 'paused' });
          renderSharedLife();
        })
      );
    } else {
      actions.append(miniAction('继续', '重新开始项目', async () => {
        continuityState = await api.updateProject(project.id, { status: 'active' });
        renderSharedLife();
      }));
    }
    actions.append(
      miniAction('编辑', '修改项目名称与结果', async () => {
        const values = await openInputDialog({
          title: '编辑项目',
          description: '让麻衣继续围绕清晰的目标陪你推进。',
          fields: [
            { name: 'title', label: '项目名称', value: project.title, maxLength: 160 },
            { name: 'outcome', label: '想达到的结果', value: project.outcome || '', type: 'textarea', required: false, maxLength: 1000 }
          ]
        });
        if (!values) return;
        continuityState = await api.updateProject(project.id, values);
        renderSharedLife();
      }),
      miniAction('删除', '删除项目及其步骤', async () => {
        if (!window.confirm(`确定删除项目“${project.title}”吗？`)) return;
        continuityState = await api.deleteProject(project.id);
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    projectsList.appendChild(article);
  }

  for (const habit of habits) {
    const article = document.createElement('article');
    article.className = `hub-item${habit.active && !habit.completedToday ? ' hub-item--pinned' : ''}`;
    article.dataset.habitId = habit.id;
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = habit.title;
    const detail = document.createElement('p');
    detail.textContent = `${HABIT_FREQUENCY_LABELS[habit.frequency] || habit.frequency}目标 ${habit.targetPerPeriod} 次${habit.reminderTime ? ` · 希望 ${habit.reminderTime} 前完成` : ''}${habit.notes ? ` · ${habit.notes}` : ''}`;
    const meta = document.createElement('small');
    meta.textContent = `${habit.active ? '追踪中' : '已暂停'} · 本期 ${habit.currentCount || 0}/${habit.targetPerPeriod} · 连续 ${habit.streak || 0} 期${habit.completedToday ? ' · 今天已完成' : ''}`;
    content.append(title, detail, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (habit.source?.messageId || habit.source?.evidence) {
      actions.append(miniAction('查看原话', '回到习惯来源消息', () => locateOriginalSource(habit.source)));
    }
    if (habit.active && habit.dueToday) {
      actions.append(miniAction(habit.completedToday ? '撤销一次' : '今天打卡', '更新今天的完成次数', async () => {
        continuityState = await api.checkInHabit(habit.id, { undo: habit.completedToday });
        renderSharedLife();
      }));
    }
    actions.append(
      miniAction(habit.active ? '暂停' : '恢复', habit.active ? '暂停追踪与主动询问' : '恢复追踪', async () => {
        continuityState = await api.updateHabit(habit.id, { active: !habit.active });
        renderSharedLife();
      }),
      miniAction('编辑', '修改名称、目标或提醒时间', async () => {
        const values = await openInputDialog({
          title: '编辑习惯',
          description: '调整习惯名称与每期目标次数。',
          fields: [
            { name: 'title', label: '习惯名称', value: habit.title, maxLength: 120 },
            { name: 'targetPerPeriod', label: '每期目标次数', value: String(habit.targetPerPeriod), type: 'number', min: 1, max: 999, step: 1 }
          ]
        });
        if (!values) return;
        continuityState = await api.updateHabit(habit.id, { title: values.title, targetPerPeriod: Number(values.targetPerPeriod) });
        renderSharedLife();
      }),
      miniAction('删除', '删除习惯与打卡记录', async () => {
        if (!window.confirm(`确定删除习惯“${habit.title}”吗？`)) return;
        continuityState = await api.deleteHabit(habit.id);
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    habitsList.appendChild(article);
  }

  for (const review of reviews) {
    const memory = review.fact;
    const article = document.createElement('article');
    article.className = 'hub-item';
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = memory.text;
    const reason = document.createElement('p');
    reason.textContent = review.reason;
    const meta = document.createElement('small');
    meta.textContent = `${MEMORY_CATEGORY_LABELS[memory.category] || '其他'} · 可信度 ${Math.round((Number(memory.confidence) || 0) * 100)}% · ${memory.updatedAt ? memoryDate(memory.updatedAt) : '时间未知'}`;
    content.append(title, reason, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (memory.sourceMessageId || memory.evidence) {
      actions.append(miniAction('查看原话', '回到这条记忆的来源', () => locateOriginalSource({
        sessionId: memory.sourceSessionId, messageId: memory.sourceMessageId, evidence: memory.evidence
      })));
    }
    actions.append(
      miniAction('确认正确', '提高可信度并刷新确认时间', async () => {
        memories = await api.correctMemory(memory.id, 'confirm', {});
        continuityState = await api.getContinuity();
        renderMemories();
        renderSharedLife();
      }),
      miniAction('修正', '用当前正确说法替换', async () => {
        const values = await openInputDialog({
          title: '修正长期记忆',
          description: '请写下这件事现在准确的说法。',
          fields: [{ name: 'text', label: '正确内容', value: memory.text, type: 'textarea', maxLength: 360 }]
        });
        if (!values || values.text === memory.text) return;
        memories = await api.correctMemory(memory.id, 'update', { text: values.text });
        continuityState = await api.getContinuity();
        renderMemories();
        renderSharedLife();
      }),
      miniAction('误会', '删除并阻止相同错误再次写入', async () => {
        if (!window.confirm('确定把这条记忆标记为误会吗？')) return;
        memories = await api.correctMemory(memory.id, 'reject', {});
        continuityState = await api.getContinuity();
        renderMemories();
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    reviewList.appendChild(article);
  }
}

async function runContinuitySearch() {
  const query = continuitySearchInput.value.trim();
  if (!query) {
    continuitySearchList.innerHTML = '';
    continuitySearchEmpty.classList.remove('memory-empty--hidden');
    continuitySearchSummary.textContent = '输入关键词即可搜索全部本地生活记录。';
    continuitySearchInput.focus();
    return;
  }
  runContinuitySearchButton.disabled = true;
  try {
    const results = await api.searchContinuity({ query, type: continuitySearchType.value, limit: 80 });
    continuitySearchList.innerHTML = '';
    continuitySearchEmpty.classList.toggle('memory-empty--hidden', results.length > 0);
    continuitySearchEmpty.textContent = results.length ? '' : '没有找到相关内容。可以换一个更具体的关键词。';
    continuitySearchSummary.textContent = `在本机找到 ${results.length} 条结果。`;
    for (const result of results) {
      const article = document.createElement('article');
      article.className = 'hub-item';
      const content = document.createElement('div');
      content.className = 'hub-item__content';
      const title = document.createElement('strong');
      title.textContent = `${CONTINUITY_TYPE_LABELS[result.type] || result.type} · ${result.title}`;
      const snippet = document.createElement('p');
      snippet.textContent = result.snippet || '无补充内容';
      const meta = document.createElement('small');
      meta.textContent = `${result.updatedAt ? sharedLifeDate(result.updatedAt) : '时间未知'} · 匹配度 ${Math.round(result.score || 0)}`;
      content.append(title, snippet, meta);
      const actions = document.createElement('div');
      actions.className = 'hub-item__actions';
      if (result.source?.messageId || result.source?.evidence) {
        actions.append(miniAction('查看原处', '定位到原始聊天消息', () => locateOriginalSource(result.source)));
      }
      if (result.type === 'project') actions.append(miniAction('打开项目', '切换到项目页', () => selectSharedLifeTab('projects')));
      if (result.type === 'habit') actions.append(miniAction('打开习惯', '切换到习惯页', () => selectSharedLifeTab('habits')));
      article.append(content, actions);
      continuitySearchList.appendChild(article);
    }
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    runContinuitySearchButton.disabled = false;
  }
}

async function addManualProject() {
  const title = projectTitleInput.value.trim();
  if (!title) return projectTitleInput.focus();
  addProjectButton.disabled = true;
  try {
    continuityState = await api.addProject({
      title,
      outcome: projectOutcomeInput.value.trim(),
      targetAt: projectTargetInput.value ? new Date(projectTargetInput.value).toISOString() : '',
      priority: Number(projectPrioritySelect.value),
      status: 'active'
    });
    projectTitleInput.value = '';
    projectOutcomeInput.value = '';
    projectTargetInput.value = '';
    renderSharedLife();
    showNotice(`项目“${title}”已经建立。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addProjectButton.disabled = false;
  }
}

async function addManualHabit() {
  const title = habitTitleInput.value.trim();
  if (!title) return habitTitleInput.focus();
  addHabitButton.disabled = true;
  try {
    continuityState = await api.addHabit({
      title,
      frequency: habitFrequencySelect.value,
      targetPerPeriod: Number(habitTargetInput.value),
      reminderTime: habitReminderTimeInput.value,
      active: true
    });
    habitTitleInput.value = '';
    habitTargetInput.value = '1';
    habitReminderTimeInput.value = '';
    renderSharedLife();
    showNotice(`习惯“${title}”已经开始追踪。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addHabitButton.disabled = false;
  }
}

const albumQuery = document.getElementById('album-query');
const importantOnly = document.getElementById('important-only');
albumQuery.addEventListener('input', renderAlbum);
importantOnly.addEventListener('change', renderAlbum);

function renderSharedLife() {
  const world = lifeHubState?.world || sharedLifeState?.world || {};
  renderAlbum();
  const topics = Array.isArray(sharedLifeState?.topics) ? sharedLifeState.topics : [];
  const timeline = Array.isArray(lifeHubState?.timeline) ? lifeHubState.timeline : [];
  const people = Array.isArray(lifeHubState?.people) ? lifeHubState.people : [];
  const continuitySummary = continuityState?.summary || {};
  const openTopics = topics.filter((topic) => ['active', 'waiting'].includes(topic.status));
  worldLocation.textContent = world.location || '现实生活中';
  worldActivity.textContent = world.currentLabel || '正在过自己的生活';
  worldDetail.textContent = world.detail || '';
  const nextTime = world.nextAt ? sharedLifeDate(world.nextAt).split(' ').at(-1) : '';
  worldNext.textContent = world.nextLabel ? `${nextTime ? `${nextTime} · ` : ''}${world.nextLabel}` : '暂时没有安排';
  sharedLifeSummary.textContent = `${timeline.length} 条时间线 · ${continuitySummary.activeProjects || 0} 个项目 · ${continuityState.habits?.filter((item) => item.active).length || 0} 个习惯 · ${continuitySummary.reviewItems || 0} 条待核验记忆。`;
  topicsEmpty.classList.toggle('memory-empty--hidden', topics.length > 0);
  topicsList.innerHTML = '';
  renderLifeHubCollections();
  renderContinuityCollections();

  for (const topic of topics) {
    const article = document.createElement('article');
    article.className = 'topic-item';
    const status = document.createElement('span');
    status.className = 'topic-status';
    status.textContent = TOPIC_STATUS_LABELS[topic.status] || topic.status;
    const content = document.createElement('div');
    content.className = 'topic-item__content';
    const title = document.createElement('strong');
    title.textContent = topic.title;
    const summary = document.createElement('p');
    summary.textContent = topic.pendingQuestion
      ? `${topic.summary}　等待回答：${topic.pendingQuestion}`
      : topic.summary;
    const meta = document.createElement('small');
    meta.textContent = `最近更新：${sharedLifeDate(topic.updatedAt)}`;
    content.append(title, summary, meta);
    const actions = document.createElement('div');
    actions.className = 'topic-item__actions';
    if (['active', 'waiting'].includes(topic.status)) {
      actions.append(
        miniAction('完成', '标记为已经结束', async () => {
          sharedLifeState = await api.setTopicStatus(topic.id, 'resolved');
          renderSharedLife();
        }),
        miniAction('暂停', '暂时不要主动追问', async () => {
          sharedLifeState = await api.setTopicStatus(topic.id, 'paused');
          renderSharedLife();
        })
      );
    } else {
      actions.append(miniAction('重启', '重新开始关注这个话题', async () => {
        sharedLifeState = await api.setTopicStatus(topic.id, 'active');
        renderSharedLife();
      }));
    }
    actions.append(miniAction('删除', '彻底删除这个话题', async () => {
      if (!window.confirm(`确定删除话题“${topic.title}”吗？`)) return;
      sharedLifeState = await api.deleteTopic(topic.id);
      renderSharedLife();
    }, true));
    article.append(status, content, actions);
    topicsList.appendChild(article);
  }
  renderCompanionWorkspace();
}

function selectSharedLifeTab(tab = 'timeline') {
  const entries = [
    ['timeline', timelineTab, timelinePanel],
    ['search', searchTab, searchPanel],
    ['projects', projectsTab, projectsPanel],
    ['habits', habitsTab, habitsPanel],
    ['review', reviewTab, reviewPanel],
    ['people', peopleTab, peoplePanel],
    ['digests', digestsTab, digestsPanel],
    ['episodes', episodesTab, episodesPanel],
    ['topics', topicsTab, topicsPanel],
    ['maintenance', maintenanceTab, maintenancePanel]
  ];
  for (const [name, button, panel] of entries) {
    const active = name === tab;
    button.setAttribute('aria-selected', String(active));
    button.setAttribute('aria-controls', panel.id);
    button.tabIndex = active ? 0 : -1;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', button.id);
    button.classList.toggle('shared-life-tab--active', active);
    panel.classList.toggle('shared-life-panel--hidden', !active);
  }
}

async function refreshSharedLife() {
  try {
    [sharedLifeState, lifeHubState, continuityState] = await Promise.all([
      api.getSharedLife(), api.getLifeHub(), api.getContinuity()
    ]);
    renderSharedLife();
  } catch (error) {
    showNotice(errorText(error));
  }
}

async function rebuildSharedLifeFromHistory() {
  if (!window.confirm('将重新扫描历史对话，在本机补全共同事件、人物关系、统一时间线和每日/每周整理。不会额外调用 API，也不会先删除已有内容。继续吗？')) return;
  rebuildSharedLifeButton.disabled = true;
  try {
    const [sharedResult, hubResult] = await Promise.all([api.rebuildSharedLife(), api.rebuildLifeHub()]);
    sharedLifeState = sharedResult?.state || sharedLifeState;
    lifeHubState = hubResult?.state || lifeHubState;
    continuityState = await api.getContinuity();
    renderSharedLife();
    showNotice(`生活中枢整理完成：扫描 ${hubResult?.stats?.messages || 0} 条用户消息，现有 ${hubResult?.stats?.timeline || 0} 条时间线和 ${lifeHubState.people?.length || 0} 个人物关系。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    rebuildSharedLifeButton.disabled = false;
  }
}

async function addManualPerson() {
  const name = personNameInput.value.trim();
  const relation = personRelationInput.value.trim();
  if (!name || !relation) {
    showNotice('请把人物姓名和与你的关系都写上。');
    (name ? personRelationInput : personNameInput).focus();
    return;
  }
  addPersonButton.disabled = true;
  try {
    lifeHubState = await api.addPerson({ name, relation, notes: personNotesInput.value.trim() });
    personNameInput.value = '';
    personRelationInput.value = '';
    personNotesInput.value = '';
    renderSharedLife();
    showNotice(`已经记住“${name}”与你的关系。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addPersonButton.disabled = false;
  }
}

function renderAlbum() {
  const query = albumQuery.value.trim().toLowerCase();
  const dateOf = entry => Date.parse(entry.sourceCreatedAt || entry.createdAt) || 0;
  const episodes = (sharedLifeState?.episodes || []).filter(entry =>
    (!importantOnly.checked || entry.pinned) &&
    [entry.title, entry.summary, entry.evidence].some(text => String(text || '').toLowerCase().includes(query))
  ).sort((a, b) => dateOf(b) - dateOf(a));
  episodesList.replaceChildren();
  episodesEmpty.classList.toggle('memory-empty--hidden', episodes.length > 0);
  episodesEmpty.textContent = query || importantOnly.checked ? '没有符合条件的回忆。' : '还没有共同回忆。值得纪念的经历会按时间写进这里。';
  let lastMonth;
  for (const episode of episodes) {
    const stamp = dateOf(episode);
    const month = stamp ? new Date(stamp).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' }) : '时间未知';
    if (month !== lastMonth) {
      const heading = document.createElement('h3');
      heading.textContent = month;
      episodesList.append(heading);
      lastMonth = month;
    }
    const article = document.createElement('article');
    article.className = `episode-item${episode.pinned ? ' episode-item--pinned' : ''}`;
    const marker = document.createElement('span');
    marker.className = `episode-item__marker episode-item__marker--${episode.emotion || 'neutral'}`;
    const content = document.createElement('div');
    content.className = 'episode-item__content';
    const title = document.createElement('strong');
    title.textContent = episode.title;
    const summary = document.createElement('p');
    summary.textContent = episode.summary;
    const meta = document.createElement('small');
    meta.textContent = `${sharedLifeDate(episode.sourceCreatedAt || episode.createdAt)} · ${EPISODE_CATEGORY_LABELS[episode.category] || '共同回忆'} · 重要度 ${episode.importance || 1}/5`;
    content.append(title, summary, meta);
    if (episode.evidence) {
      const quote = document.createElement('details');
      const label = document.createElement('summary');
      label.textContent = '那天，你说';
      quote.append(label, document.createTextNode(episode.evidence));
      content.append(quote);
    }
    const actions = document.createElement('div');
    actions.className = 'episode-item__actions';
    if (episode.sourceMessageId || episode.evidence) {
      actions.append(miniAction('查看原话', '回到记录这段回忆的历史消息', () => locateOriginalSource({
        sessionId: episode.sourceSessionId,
        messageId: episode.sourceMessageId,
        evidence: episode.evidence
      })));
    }
    actions.append(
      miniAction(episode.pinned ? '★' : '☆', episode.pinned ? '取消置顶' : '设为重要回忆', async () => {
        sharedLifeState = await api.updateEpisode(episode.id, { pinned: !episode.pinned });
        renderSharedLife();
      }),
      miniAction('修正', '修正这段共同回忆的描述', async () => {
        const values = await openInputDialog({
          title: '修正共同回忆',
          description: '修改后的描述会替换当前记录。',
          fields: [{ name: 'summary', label: '回忆描述', value: episode.summary, type: 'textarea', maxLength: 1200 }]
        });
        if (!values || values.summary === episode.summary) return;
        sharedLifeState = await api.updateEpisode(episode.id, { summary: values.summary });
        renderSharedLife();
      }),
      miniAction('删除', '删除这段共同回忆', async () => {
        if (!window.confirm(`确定删除“${episode.title}”吗？`)) return;
        sharedLifeState = await api.deleteEpisode(episode.id);
        renderSharedLife();
      }, true)
    );
    article.append(marker, content, actions);
    episodesList.appendChild(article);
  }

}
