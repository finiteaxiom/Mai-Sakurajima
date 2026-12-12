(() => {
  const dialog = document.getElementById('companion-page');
  const back = document.getElementById('back-from-page');
  let assistant;
  let wardrobe;
  let tab;
  function close() { if (dialog.open) dialog.close(); }
  function mount(page) {
    const frame = document.createElement('iframe');
    frame.title = page === 'wardrobe' ? '衣橱与动作' : '生活与知识库';
    frame.src = page + '.html';
    frame.addEventListener('load', () => {
      if (frame === assistant) selectAssistant();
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
    document.getElementById('moments-overlay').classList.add('overlay--hidden');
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
    const overlay = document.querySelector('.overlay:not(#moments-overlay):not(.overlay--hidden)');
    if (!dialog.open) {
      if (overlay) dialog.showModal();
      else dialog.show();
    }
    dialog.dataset.title = page === 'wardrobe' ? '衣橱与动作' : page === 'knowledge' ? '知识库' : '一起生活';
    back.focus();
  }
  dialog.addEventListener('close', () => {
    // Release the sprite player's timer, while retaining the notebook's search and drafts.
    if (dialog.open) return;
    wardrobe?.remove();
    wardrobe = null;
  });
  const shell = document.querySelector('.chat-app');
  shell.append(dialog);
  const moments = document.getElementById('moments-overlay');
  const heading = document.getElementById('page-heading');
  const conversation = document.getElementById('active-session-title');
  function updateHeading() {
    const title = dialog.open ? dialog.dataset.title : moments.classList.contains('overlay--hidden') ? '' : '私人朋友圈';
    heading.textContent = title;
    heading.hidden = !title;
    conversation.hidden = Boolean(title);
  }
  const navigation = new MutationObserver(updateHeading);
  navigation.observe(dialog, { attributes: true, attributeFilter: ['open', 'data-title'] });
  navigation.observe(moments, { attributes: true, attributeFilter: ['class'] });
  shell.addEventListener('click', event => {
    if (event.target.closest('#room-open, #workspace-sidebar-toggle, #companion-inspector-toggle, #close-companion-inspector')) return;
    if (dialog.open && !dialog.contains(event.target) && event.target.closest('button')) close();
  }, true);
  document.addEventListener('keydown', event => {
    if (dialog.open && event.key === 'Escape' && !document.querySelector('dialog:modal:not(#companion-page)')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  });
  window.maiPet?.onAssistantSelectTab?.(open);
  back.addEventListener('click', close);
  window.maiPages = { open, close };
})();
