(() => {
  const dialog = document.getElementById('companion-page');
  const back = document.getElementById('back-from-page');
  let assistant;
  let wardrobe;
  let tab;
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
    if (dialog.open) {
      dialog.close();
      const opener = document.getElementById(previous+'-button');
      if (opener) restoreFocus(opener);
    }
    currentPanel()?.querySelector('[id^="close-"]').click();
  }
  async function openSchedule(details = false) {
    close();
    await openLife();
    if (currentPanel()?.id !== 'life-overlay') return;
    if (details) agendaView.showInfo();
    else agendaView.showAll();
  }
  backLink.addEventListener('click', close);
  function mount(page) {
    const frame = document.createElement('iframe');
    frame.title = page === 'wardrobe' ? '衣橱与动作' : '生活与知识库';
    frame.src = page + '.html';
    frame.addEventListener('load', () => {
      if (frame === assistant) {
        selectAssistant();
        frame.contentDocument.addEventListener('mai-tab', event => {
          tab = event.detail;
          if (dialog.open && !frame.hidden) updateHeading();
        });
      }
      frame.contentDocument.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !event.defaultPrevented) close();
      });
    });
    dialog.append(frame);
    return frame;
  }
  function selectAssistant() {
    if (!assistant?.contentWindow.selectTab) return;
    assistant.contentDocument.body.classList.toggle('library-page', tab === 'knowledge');
    assistant.contentWindow.selectTab(tab);
  }
  function open(page) {
    currentPanel()?.classList.add('overlay--hidden');
    if (page === 'wardrobe') {
      wardrobe ||= mount('wardrobe');
      if (assistant) assistant.hidden = true;
      wardrobe.hidden = false;
    } else {
      if (wardrobe) wardrobe.hidden = true;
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
    dialog.dataset.title = page === 'wardrobe' ? '衣橱与动作' : page === 'knowledge' ? '知识库' : '一起生活';
    updateHeading();
    (dialog.matches(':modal') || page === 'wardrobe' ? back : backLink).focus({ preventScroll:true });
  }
  dialog.addEventListener('close', () => {
    // Release the sprite player's timer, while retaining the notebook's search and drafts.
    if (dialog.open) return;
    wardrobe?.remove();
    wardrobe = null;
  });
  const heading = document.getElementById('page-heading');
  const conversation = document.getElementById('active-session-title');
  const names = { moments:'私人朋友圈', life:'日程与待办', memory:'长期记忆', assistant:'生活陪伴', knowledge:'个人资料库' };
  let previous = '';
  let savedGroups;
  function syncGroups(inPage) {
    if (inPage && !savedGroups) {
      savedGroups = [...shell.querySelectorAll('.sidebar-group')].map(group => [group, group.open]);
      for (const [group] of savedGroups) group.open = true;
    } else if (!inPage && savedGroups) {
      for (const [group, open] of savedGroups) group.open = open;
      savedGroups = null;
    }
  }
  function updateHeading() {
    const panel = currentPanel();
    const key = dialog.open ? (wardrobe && !wardrobe.hidden ? 'wardrobe' : tab === 'knowledge' ? 'knowledge' : 'assistant')
      : panel?.id.split('-')[0] || '';
    const title = names[key] || (key === 'wardrobe' ? '衣橱与动作' : '');
    const inPage = !!names[key] && !dialog.matches(':modal');
    syncGroups(inPage);
    shell.classList.toggle('reading-page', inPage);
    backLink.hidden = !inPage;
    back.hidden = inPage;
    heading.textContent = title;
    heading.hidden = !title;
    conversation.hidden = !!title;
    for (const id of Object.keys(names)) {
      const item = document.getElementById(id+'-button');
      if (id === key) {
        item.setAttribute('aria-current','page');
        if (previous !== key && innerWidth > 780) item.scrollIntoView({block:'nearest'});
      }
      else item.removeAttribute('aria-current');
    }
    if (panel && key !== previous) {
      panel.scrollTop = 0;
      panel.querySelector('h1').focus({preventScroll:true});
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
  for (const host of hosts) navigation.observe(host,{attributes:true,attributeFilter:['class']});
  shell.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.closest('.folio-host,#companion-page,#room-open,#workspace-sidebar-toggle,#companion-inspector-toggle,#close-companion-inspector,#folio-back,#companion-context')) return;
    if (button.closest('.chat-header,.workspace-topbar') && (dialog.open || currentPanel())) {
      if (button.matches('#assistant-button,#knowledge-button') && dialog.open) return;
      if (dialog.open) dialog.close();
      currentPanel()?.classList.add('overlay--hidden');
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || document.querySelector(':popover-open')) return;
    if (dialog.open && event.key === 'Escape' && !document.querySelector('dialog:modal:not(#companion-page)')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  });
  window.maiPet?.onAssistantSelectTab?.(open);
  back.addEventListener('click', close);
  window.maiPages = { open, close, restoreFocus, openSchedule, notify };
})();
