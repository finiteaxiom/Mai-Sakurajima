(() => {
  const dialog = document.getElementById('companion-page');
  const back = document.getElementById('back-from-page');
  let assistant;
  let wardrobe;
  let tab;
  let origin;
  const buttonFor = key => document.getElementById(key === 'wardrobe' ? 'sidebar-wardrobe' : key+'-button');
  function refreshAssistant() { return assistant?.contentWindow.refreshAssistant?.(); }
  function rememberToday(itemId) {
    const doc = assistant?.contentDocument;
    if (!dialog.open || assistant?.hidden || tab !== 'today' || !doc) return;
    const item = itemId && [...doc.querySelectorAll('[data-agenda-id]')].find(row => row.dataset.agendaId === itemId);
    origin = { offset:doc.scrollingElement.scrollTop, element:item || doc.activeElement };
  }
  const shell = document.querySelector('.chat-app');
  const hosts = [...document.querySelectorAll('.folio-host')];
  for (const host of hosts) shell.append(host);
  shell.append(dialog);
  const backLink = document.getElementById('folio-back');
  const currentPanel = () => hosts.find(host => !host.classList.contains('overlay--hidden'));
  function restoreFocus(opener) {
    const fallback = document.getElementById('workspace-sidebar-toggle');
    const group = opener?.closest('.sidebar-group');
    const wasClosed = savedGroups?.some(([node, open]) => node === group && !open);
    const target = wasClosed ? group.querySelector('summary') : opener;
    (target?.getClientRects().length ? target : fallback).focus({preventScroll:true});
  }
  function close() {
    origin = null;
    if (dialog.open) {
      dialog.close();
      const opener = buttonFor(previous);
      if (opener) restoreFocus(opener);
    }
    currentPanel()?.querySelector('[id^="close-"]').click();
  }
  async function openSchedule(details = false, itemId = null) {
    rememberToday(itemId);
    if (dialog.open) dialog.close();
    await openLife();
    if (currentPanel()?.id !== 'life-overlay') return;
    if (itemId) agendaView.showItem(itemId);
    else if (details) agendaView.showInfo();
    else agendaView.showAll();
  }
  function goBack() {
    if (!origin) return close();
    const {offset,element} = origin;
    open('today');
    const doc = assistant.contentDocument;
    doc.scrollingElement.scrollTop = offset;
    const restored = element?.isConnected && element !== doc.body ? element :
      [...doc.querySelectorAll('[data-agenda-id]')].find(row => row.dataset.agendaId === element?.dataset.agendaId);
    (restored || doc.getElementById('all-schedule')).focus({preventScroll:true});
  }
  function openSection(section) {
    if (section === 'calendar') return openSchedule();
    if (section === 'settings') return openSettings('companion');
    if (['focus','promises','usage'].includes(section)) rememberToday();
    tab = section;
    selectAssistant();
  }
  backLink.addEventListener('click', goBack);
  // Settings can sit on top of a reading page. Its wardrobe must not replace that page.
  function previewWardrobe() {
    const sheet = document.getElementById('settings-wardrobe');
    if (sheet.open) return;
    const frame = mount('wardrobe', sheet);
    sheet.addEventListener('close', () => frame.remove(), {once:true});
    sheet.showModal();
  }
  function mount(page, container = dialog) {
    const frame = document.createElement('iframe');
    frame.title = page === 'wardrobe' ? '衣橱与动作' : '生活与知识库';
    frame.src = page + '.html';
    frame.addEventListener('load', () => {
      if (frame === assistant) {
        window.maiPresentation.trackFrame(frame.contentDocument);
        selectAssistant();
        frame.contentDocument.addEventListener('mai-tab', event => {
          tab = event.detail;
          if (dialog.open && !frame.hidden) updateHeading();
        });
      }
      frame.contentDocument.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !event.defaultPrevented && !frame.contentDocument.querySelector('select:open, :popover-open')) {
          event.preventDefault();
          if (container !== dialog) container.close();
          else goBack();
        }
      });
    });
    container.append(frame);
    return frame;
  }
  function selectAssistant() {
    if (!assistant?.contentWindow.selectTab) return;
    assistant.contentDocument.body.classList.toggle('library-page', tab === 'knowledge');
    assistant.contentWindow.selectTab(tab);
  }
  function open(page) {
    if (page === 'wardrobe' && !settingsOverlay.classList.contains('overlay--hidden')) return previewWardrobe();
    origin = null;
    if (page === 'calendar') return openLife();
    if (page === 'settings') return openSettings('companion');
    if (companionInspectorOpen) setCompanionInspectorOpen(false);
    closeHistory();
    currentPanel()?.classList.add('overlay--hidden');
    if (page === 'wardrobe') {
      wardrobe ||= mount('wardrobe');
      if (assistant) assistant.hidden = true;
      wardrobe.hidden = false;
    } else {
      // A hidden iframe still runs its sprite timer. Release it when leaving the wardrobe.
      wardrobe?.remove();
      wardrobe = null;
      tab = page;
      assistant ||= mount('assistant');
      assistant.hidden = false;
      selectAssistant();
    }
    const active = page === 'wardrobe' ? wardrobe : assistant;
    active.contentWindow.maiAppearance?.apply(window.maiAppearance.current());
    const overlay = document.querySelector('.overlay:not(.folio-host):not(.overlay--hidden)');
    if (!dialog.open) {
      if (overlay) dialog.showModal();
      else dialog.show();
    }
    if (active === assistant) active.contentWindow.updateClock?.();
    dialog.dataset.title = page === 'wardrobe' ? '衣橱与动作' : page === 'knowledge' ? '知识库' : '一起生活';
    updateHeading();
    (dialog.matches(':modal') ? back : backLink).focus({ preventScroll:true });
  }
  dialog.addEventListener('close', () => {
    // Release the sprite player's timer, while retaining the notebook's search and drafts.
    if (dialog.open) return;
    wardrobe?.remove();
    wardrobe = null;
  });
  const heading = document.getElementById('page-heading');
  const conversation = document.getElementById('active-session-title');
  const names = {
    moments:'私人朋友圈', life:'日程与待办', memory:'长期记忆', assistant:'生活陪伴', knowledge:'个人资料库',
    wardrobe:'桌宠与衣橱', plans:'共同计划', memories:'我们的回忆', management:'记忆管理'
  };
  const headings = {focus:'学习专注',promises:'承诺',usage:'应用感知'};
  let previous = '';
  let savedGroups;
  let sidebarOffset = 0;
  const sidebar = shell.querySelector('.sidebar-scroll');
  function syncGroups(inPage,key) {
    if (inPage && !savedGroups) {
      sidebarOffset = sidebar.scrollTop;
      savedGroups = [...shell.querySelectorAll('.sidebar-group')].map(group => [group, group.open]);
    }
    if (inPage && key !== previous) {
      const current = buttonFor(key)?.closest('.sidebar-group');
      for (const [group] of savedGroups) group.open = group === current;
    } else if (!inPage && savedGroups) {
      for (const [group, open] of savedGroups) group.open = open;
      savedGroups = null;
      sidebar.scrollTop = sidebarOffset;
    }
  }
  function updateHeading() {
    const panel = currentPanel();
    const key = dialog.open ? (wardrobe && !wardrobe.hidden ? 'wardrobe' : tab === 'knowledge' ? 'knowledge' : 'assistant')
      : panel?.dataset.page || panel?.id.split('-')[0] || '';
    const title = (key === 'assistant' && headings[tab]) || names[key] || '';
    const inPage = !!names[key] && !dialog.matches(':modal');
    if (key !== 'life' && key !== 'assistant') origin = null;
    syncGroups(inPage,key);
    backLink.title = origin ? '回到今天' : '回到聊天';
    backLink.setAttribute('aria-label', backLink.title);
    shell.classList.toggle('reading-page', inPage);
    backLink.hidden = !inPage;
    back.hidden = inPage;
    heading.textContent = title;
    heading.hidden = !title;
    conversation.hidden = !!title;
    for (const id of Object.keys(names)) {
      const item = buttonFor(id);
      if (id === key) {
        item.setAttribute('aria-current','page');
        if (previous !== key && innerWidth > 780) item.scrollIntoView({block:'nearest'});
      }
      else item.removeAttribute('aria-current');
    }
    if (panel && key !== previous) {
      panel.scrollTop = 0;
      panel.querySelector('h1')?.focus({preventScroll:true});
    }
    if (key !== previous) status.remove();
    previous = key;
  }
  let statusTimer;
  const status = document.createElement('div');
  status.className = 'folio-notice';
  status.setAttribute('role', 'status');
  function notify(message, error = false) {
    const page = currentPanel();
    if (!page) return showNotice(message, error);
    clearTimeout(statusTimer);
    status.textContent = message;
    status.classList.toggle('is-error',error);
    page.prepend(status);
    if (!error) statusTimer = setTimeout(() => status.remove(),2000);
    else {
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.textContent = '关闭';
      dismiss.onclick = () => status.remove();
      status.append(dismiss);
    }
  }
  const navigation = new MutationObserver(updateHeading);
  navigation.observe(dialog, {attributes:true,attributeFilter:['open','data-title']});
  for (const host of hosts) navigation.observe(host,{attributes:true,attributeFilter:['class','data-page']});
  shell.addEventListener('click', event => {
    const button = event.target.closest('button');
    // Menus and drawers are transient. Leave only on an explicit destination.
    if (button?.matches('#plain-chat,#visit-mai,#new-chat-button,#sidebar-new-chat,[data-chat-session-id]')) {
      if (dialog.open || currentPanel()) close();
    }
    if (button?.closest('.chat-header') && button.matches('.nav-item,#plans-button,#shared-life-button')) origin = null;
  }, true);
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || document.querySelector(':popover-open')) return;
    if (dialog.open && event.key === 'Escape' && !document.querySelector('dialog:modal:not(#companion-page),select:open,.small-sidebar-open')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      goBack();
    }
  });
  window.maiPet?.onAssistantSelectTab?.(open);
  back.addEventListener('click', close);
  function syncAppearance() {
    for (const frame of [assistant,wardrobe]) frame?.contentWindow.maiAppearance?.apply(window.maiAppearance.current());
  }
  window.maiPages = { syncAppearance, openSettings: (...args) => openSettings(...args), open, close, goBack, restoreFocus, openSchedule, openSection, refreshAssistant, notify };
})();
