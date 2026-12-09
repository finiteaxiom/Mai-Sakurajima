// These packaged pages use the host preload when displayed inside the chat window.
if (window !== window.parent) {
  document.body.classList.add('embedded-page');
  window.maiPet = window.parent.maiPet;
  window.maiWardrobe = window.parent.maiWardrobe;
}
