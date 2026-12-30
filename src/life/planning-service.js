const {
  MAX_PROJECTS,
  MAX_HABITS,
  MAX_LIFE_ITEMS
} = require('../persistence/memory-limits');
const {
  mergeProjectCandidates,
  normalizeProject,
  normalizeProjectStep,
  mergeHabitCandidates,
  normalizeHabit
} = require('./continuity-engine');
const {
  localDateKey,
  normalizeLifeItem
} = require('./intelligence');
const {
  evidenceAppearsInSource
} = require('../memory/memory-extractor');
const { calendarRequest, stop } = require('./topic-follow-up');

function createPlanningService({
  getMemoryState,
  scheduleProactiveGreeting,
  saveAndBroadcastContinuity,
  chatPromptContext,
  makeLocalId,
  saveMemory,
  broadcastAssistantState,
  publicLifeState,
  memoryLooksSensitive
}) {
  function addProject(input = {}) {
    const merged = mergeProjectCandidates(getMemoryState().projects, [{ ...input, manual: true }], {
      createdAt: new Date().toISOString()
    });
    if (!merged.stats.added && !merged.stats.updated) throw new Error('项目名称至少需要 2 个字。');
    getMemoryState().projects = merged.projects.slice(0, MAX_PROJECTS);
    scheduleProactiveGreeting(false, 60 * 1000);
    return saveAndBroadcastContinuity();
  }

  function updateProject(projectId, input = {}) {
    const index = getMemoryState().projects.findIndex((item) => item.id === String(projectId || ''));
    if (index < 0) throw new Error('找不到这个项目。');
    const current = getMemoryState().projects[index];
    const next = normalizeProject({
      ...current,
      ...input,
      id: current.id,
      title: input.title ?? current.title,
      outcome: input.outcome ?? current.outcome,
      steps: Array.isArray(input.steps) ? input.steps : current.steps,
      source: current.source,
      manual: current.manual,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString()
    });
    if (next.title.length < 2) throw new Error('项目名称至少需要 2 个字。');
    getMemoryState().projects[index] = next;
    return saveAndBroadcastContinuity();
  }

  function deleteProject(projectId) {
    const id = String(projectId || '');
    const project = getMemoryState().projects.find((item) => item.id === id);
    if (project?.source?.originId) {
      getMemoryState().continuityMeta.dismissedProjectOrigins = [
        ...(getMemoryState().continuityMeta.dismissedProjectOrigins || []),
        project.source.originId
      ].slice(-1000);
    }
    getMemoryState().projects = getMemoryState().projects.filter((item) => item.id !== id);
    return saveAndBroadcastContinuity();
  }

  function addProjectStep(projectId, input = {}) {
    const project = getMemoryState().projects.find((item) => item.id === String(projectId || ''));
    if (!project) throw new Error('找不到这个项目。');
    const step = normalizeProjectStep({ ...input, createdAt: new Date().toISOString() });
    if (step.title.length < 2) throw new Error('步骤名称至少需要 2 个字。');
    project.steps = [...(project.steps || []), step].slice(0, 200);
    project.updatedAt = new Date().toISOString();
    return saveAndBroadcastContinuity();
  }

  function updateProjectStep(projectId, stepId, input = {}) {
    const project = getMemoryState().projects.find((item) => item.id === String(projectId || ''));
    if (!project) throw new Error('找不到这个项目。');
    const index = (project.steps || []).findIndex((step) => step.id === String(stepId || ''));
    if (index < 0) throw new Error('找不到这个步骤。');
    const current = project.steps[index];
    project.steps[index] = normalizeProjectStep({
      ...current,
      ...input,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString()
    }, current.createdAt);
    project.updatedAt = new Date().toISOString();
    return saveAndBroadcastContinuity();
  }

  function deleteProjectStep(projectId, stepId) {
    const project = getMemoryState().projects.find((item) => item.id === String(projectId || ''));
    if (!project) throw new Error('找不到这个项目。');
    project.steps = (project.steps || []).filter((step) => step.id !== String(stepId || ''));
    project.updatedAt = new Date().toISOString();
    return saveAndBroadcastContinuity();
  }

  function addHabit(input = {}) {
    const merged = mergeHabitCandidates(getMemoryState().habits, [{ ...input, manual: true }], {
      createdAt: new Date().toISOString()
    });
    if (!merged.stats.added && !merged.stats.updated) throw new Error('习惯名称至少需要 2 个字。');
    getMemoryState().habits = merged.habits.slice(0, MAX_HABITS);
    scheduleProactiveGreeting(false, 60 * 1000);
    return saveAndBroadcastContinuity();
  }

  function updateHabit(habitId, input = {}) {
    const index = getMemoryState().habits.findIndex((item) => item.id === String(habitId || ''));
    if (index < 0) throw new Error('找不到这个习惯。');
    const current = getMemoryState().habits[index];
    const next = normalizeHabit({
      ...current,
      ...input,
      id: current.id,
      title: input.title ?? current.title,
      checkIns: current.checkIns,
      source: current.source,
      manual: current.manual,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString()
    });
    if (next.title.length < 2) throw new Error('习惯名称至少需要 2 个字。');
    getMemoryState().habits[index] = next;
    return saveAndBroadcastContinuity();
  }

  function deleteHabit(habitId) {
    const id = String(habitId || '');
    const habit = getMemoryState().habits.find((item) => item.id === id);
    if (habit?.source?.originId) {
      getMemoryState().continuityMeta.dismissedHabitOrigins = [
        ...(getMemoryState().continuityMeta.dismissedHabitOrigins || []),
        habit.source.originId
      ].slice(-1000);
    }
    getMemoryState().habits = getMemoryState().habits.filter((item) => item.id !== id);
    return saveAndBroadcastContinuity();
  }

  function checkInHabit(habitId, input = {}) {
    const habit = getMemoryState().habits.find((item) => item.id === String(habitId || ''));
    if (!habit) throw new Error('找不到这个习惯。');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || ''))
      ? String(input.date)
      : localDateKey(new Date());
    const existing = (habit.checkIns || []).find((item) => item.date === date);
    if (input.undo === true) {
      if (existing && existing.count > 1) existing.count -= 1;
      else habit.checkIns = (habit.checkIns || []).filter((item) => item.date !== date);
    } else if (existing) {
      existing.count = Math.min(99, existing.count + Math.max(1, Math.round(Number(input.count) || 1)));
      existing.note = String(input.note || existing.note || '').trim().slice(0, 160);
    } else {
      habit.checkIns = [...(habit.checkIns || []), {
        date,
        count: Math.max(1, Math.round(Number(input.count) || 1)),
        note: String(input.note || '').trim().slice(0, 160),
        createdAt: new Date().toISOString()
      }].slice(-1000);
    }
    habit.updatedAt = new Date().toISOString();
    return saveAndBroadcastContinuity();
  }

  function publicLifeItems() {
    return chatPromptContext.publicLifeItems(getMemoryState());
  }

  function addLifeItem(input, source = 'manual', options = {}) {
    const title = String(input?.title || '').replace(/\s+/g, ' ').trim().slice(0, 100);
    const dueAt = new Date(input?.dueAt || 0);
    if (title.length < 2) {
      throw new Error('事项名称至少需要 2 个字。');
    }
    if (Number.isNaN(dueAt.getTime())) {
      throw new Error('请选择有效的日期和时间。');
    }
    const now = new Date().toISOString();
    const normalized = normalizeLifeItem({
      id: makeLocalId('life'),
      title,
      kind: input?.kind,
      dueAt: dueAt.toISOString(),
      recurring: input?.recurring,
      priority: input?.priority,
      notes: input?.notes,
      promise: input?.promise === true || source === 'conversation',
      sourceSessionId: input?.sourceSessionId,
      sourceMessageId: input?.sourceMessageId,
      evidence: input?.evidence,
      completed: false,
      source,
      createdAt: now,
      updatedAt: now,
      lastRemindedAt: 0
    });
    const duplicate = getMemoryState().lifeItems.find((item) => (
      item.title.toLocaleLowerCase('zh-CN') === normalized.title.toLocaleLowerCase('zh-CN')
      && Math.abs(new Date(item.dueAt).getTime() - dueAt.getTime()) < 12 * 60 * 60 * 1000
    ));
    if (duplicate) {
      duplicate.dueAt = normalized.dueAt;
      duplicate.kind = normalized.kind;
      duplicate.recurring = normalized.recurring;
      duplicate.priority = normalized.priority;
      duplicate.notes = normalized.notes;
      duplicate.promise = normalized.promise;
      duplicate.sourceSessionId = normalized.sourceSessionId || duplicate.sourceSessionId;
      duplicate.sourceMessageId = normalized.sourceMessageId || duplicate.sourceMessageId;
      duplicate.evidence = normalized.evidence || duplicate.evidence;
      duplicate.completed = false;
      duplicate.updatedAt = now;
    } else {
      getMemoryState().lifeItems.push(normalized);
    }
    getMemoryState().lifeItems = publicLifeItems().slice(0, MAX_LIFE_ITEMS);
    if (options.save !== false) saveMemory();
    if (options.notify !== false) {
      scheduleProactiveGreeting(false, 60 * 1000);
      broadcastAssistantState();
    }
    return publicLifeState();
  }

  function mergeCommitments(candidates, options = {}) {
    if (!Array.isArray(candidates)) return { changed: false };
    let changed = false;
    for (const candidate of candidates.slice(0, 4)) {
      const dueAt = new Date(candidate?.dueAt || 0);
      const title = String(candidate?.title || '').trim();
      const evidence = String(candidate?.evidence || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      const statement = String(options.sourceText || '').split(/[。；！？!?;\n]/)
        .find(part => evidenceAppearsInSource(evidence.replace(/[。；！？!?;]+$/, ''), part));
      if (
        title.length < 2
        || !statement || stop.test(statement) || !calendarRequest.test(statement)
        || !/(?:[零一二两三四五六七八九十\d]+点|\d{1,2}[:：]\d{2}|\d+\s*(?:分钟|小时)后|生日|纪念日)/.test(statement)
        || Number.isNaN(dueAt.getTime())
        || dueAt.getTime() < Date.now() - 24 * 60 * 60 * 1000
        || memoryLooksSensitive(title)
        || memoryLooksSensitive(statement)
      ) {
        continue;
      }
      addLifeItem({
        title,
        dueAt: dueAt.toISOString(),
        kind: candidate?.kind,
        recurring: candidate?.recurring,
        priority: candidate?.priority,
        promise: true,
        sourceSessionId: options.sourceSessionId,
        sourceMessageId: options.sourceMessageId,
        evidence
      }, 'conversation', {
        save: options.save !== false,
        notify: options.notify !== false
      });
      changed = true;
    }
    return { changed };
  }

  function toggleLifeItem(itemId, completed) {
    const item = getMemoryState().lifeItems.find((candidate) => candidate.id === String(itemId || ''));
    if (!item) {
      throw new Error('找不到这项生活记录。');
    }
    item.completed = Boolean(completed);
    item.updatedAt = new Date().toISOString();
    saveMemory();
    broadcastAssistantState();
    return publicLifeState();
  }

  function deleteLifeItem(itemId) {
    getMemoryState().lifeItems = getMemoryState().lifeItems.filter(
      (item) => item.id !== String(itemId || '')
    );
    saveMemory();
    broadcastAssistantState();
    return publicLifeState();
  }

  return {
    addProject,
    updateProject,
    deleteProject,
    addProjectStep,
    updateProjectStep,
    deleteProjectStep,
    addHabit,
    updateHabit,
    deleteHabit,
    checkInHabit,
    publicLifeItems,
    addLifeItem,
    mergeCommitments,
    toggleLifeItem,
    deleteLifeItem
  };
}

module.exports = { createPlanningService };
