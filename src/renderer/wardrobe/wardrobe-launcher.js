// 从聊天和设置打开同窗口衣橱。
(() => {
  const button = document.getElementById('open-wardrobe');
  document.getElementById('sidebar-wardrobe')?.addEventListener('click', async () => {
    try { window.maiPages.open('wardrobe'); }
    catch { if (typeof showNotice === 'function') showNotice('衣橱暂时无法打开，请稍后重试。'); }
  });
  button?.addEventListener('click', async () => {
    button.disabled = true;
    const status = document.getElementById('wardrobe-launch-status');
    try {
      if (!window.maiWardrobe) throw new Error('unavailable');
      window.maiPages.open('wardrobe'); status.textContent = '';
    } catch { status.textContent = '衣橱暂时无法打开，请稍后重试。'; }
    finally { button.disabled = false; }
  });
})();
