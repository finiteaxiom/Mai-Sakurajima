// 设置面板的导航、焦点与忙碌态投影；沿用 chat.js 的表单和保存流程。
/* Settings navigation owns presentation only. Existing controls and IPC handlers are reused. */
(() => {
  const overlay = document.getElementById('settings-overlay');
  const panels = [...overlay.querySelectorAll('.settings-panel')];
  const buttons = [...overlay.querySelectorAll('[data-settings-section]')];
  const hint = document.getElementById('settings-draft-hint');
  let dirty = false;
  // Assistant settings are stored separately. Save only deliberate edits, after a successful read.
  const get = id => document.getElementById(id);
  const groups = [...overlay.querySelectorAll('.daily-preferences')];
  let baseline;
  let loading;
  let edited = false;
  function fillAssistant(value) {
    if (!value) return;
    get('morning-enabled').checked = value.morningEnabled !== false;
    get('evening-enabled').checked = value.eveningEnabled !== false;
    get('morning-time').value = value.morningTime || '08:00';
    get('evening-time').value = value.eveningTime || '21:30';
    get('activity-enabled').checked = value.activityTrackingEnabled === true;
    get('excluded-apps').value = (value.excludedApps || []).join('\n');
    get('knowledge-auto-refresh').checked = value.knowledgeAutoRefresh !== false;
  }
  async function loadAssistant() {
    groups.forEach(group => group.disabled = true);
    try {
      const {settings} = await window.maiPet.getAssistantState();
      if (!settings) throw new Error('Missing assistant settings');
      if (!edited) {
        baseline = settings;
        fillAssistant(settings);
        groups.forEach(group => group.disabled = false);
      }
    } catch {
      if (!overlay.classList.contains('overlay--hidden')) {
        setSettingsStatus('简报与隐私设置读取失败，请重新打开设置。', true);
      }
    }
  }
  async function saveAssistant() {
    if (!edited || !baseline) return;
    const state = await window.maiPet.saveAssistantSettings({
      morningEnabled:get('morning-enabled').checked, morningTime:get('morning-time').value,
      eveningEnabled:get('evening-enabled').checked, eveningTime:get('evening-time').value,
      activityTrackingEnabled:get('activity-enabled').checked,
      excludedApps:get('excluded-apps').value.split(/\r?\n/).map(name => name.trim()).filter(Boolean),
      knowledgeAutoRefresh:get('knowledge-auto-refresh').checked
    });
    baseline = state.settings;
    edited = false;
  }
  let selected = 'appearance';
  let busy = false;
  // Inert preserves each field's own disabled state (provider dependencies).
  // Independent resource buttons and diagnostics remain available.
  const submissionControls = [...overlay.querySelectorAll('input, textarea, select, #save-settings, #preview-greeting, #preview-girlfriend, #discard-settings')];
  function setBusy(value) {
    busy = Boolean(value);
    for (const control of submissionControls) {
      control.inert = busy;
      if (busy) control.setAttribute('aria-disabled', 'true');
      else control.removeAttribute('aria-disabled');
    }
    document.getElementById('save-settings').textContent = busy ? '处理中…' : '保存更改';
  }
  function select(section, focus = false) {
    if (!buttons.some(button => button.dataset.settingsSection === section)) return;
    selected = section;
    for (const panel of panels) panel.hidden = panel.id !== `settings-panel-${section}`;
    for (const button of buttons) {
      if (button.dataset.settingsSection === section) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    overlay.querySelector('.settings-content').scrollTop = 0;
    if (focus) buttons.find(button => button.dataset.settingsSection === section).focus();
  }
  function clean() {
    edited = false;
    fillAssistant(baseline);
    dirty = false;
    hint.textContent = '设置已同步。';
  }
  function changed(event) {
    if (!event.target.matches('input, textarea, select')) return;
    dirty = true;
    if (event.target.closest('.daily-preferences')) edited = true;
    document.getElementById('settings-status').replaceChildren();
    hint.textContent = '有未保存的更改。';
  }
  buttons.forEach(button => button.addEventListener('click', () => select(button.dataset.settingsSection)));
  overlay.addEventListener('input', changed);
  overlay.addEventListener('change', changed);
  // Reuse the existing navigation handlers, including their modal and Runtime boundaries.
  overlay.querySelectorAll('[data-settings-link]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.settingsLink === 'management-button') openSharedLife('maintenance');
    else document.getElementById(button.dataset.settingsLink)?.click();
  }));
  document.getElementById('preview-greeting').textContent = '保存并试主动聊天';
  document.getElementById('preview-girlfriend').textContent = '保存并试女友消息';
  document.getElementById('save-settings').textContent = '保存更改';
  window.maiSettingsView = Object.freeze({
    select, clean, setBusy, saveAssistant,
    validate() {
      if (!edited) return true;
      const field = overlay.querySelector('.daily-preferences input:invalid');
      if (!field) return true;
      select('companion');
      field.reportValidity();
      return false;
    }, isBusy: () => busy, isDirty: () => dirty,
    open(section) {
      select(section || selected);
      if (busy || edited) return;
      loading ||= loadAssistant().finally(() => { loading = null; });
      return loading;
    },
    focus() { buttons.find(button => button.dataset.settingsSection === selected)?.focus(); }
  });
})();
