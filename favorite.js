// Adds the favorite heart next to the stars in the information panel.
//
// This runs in the page's own JavaScript context ("world": "MAIN" in
// manifest.json), where window.SYNO shows that this is a Synology page.
(() => {
  if (!window.SYNO) return; // Not a Synology page

  // Copies the toolbar's heart next to the stars in the information panel
  function paintFavorite() {
    const original = document.querySelector('.synofoto-lightbox-toolbar-favorite-btn-icon');
    const starRow = document.querySelector('.synofoto-lightbox-info-rating');
    let copy = document.querySelector('.spr-favorite');
    const icon = original?.querySelector('.button-icon');
    if (!icon || !starRow) {
      copy?.remove();
      return;
    }

    if (!copy || copy.parentElement !== starRow) {
      copy?.remove();
      copy = original.cloneNode(true);
      // Drop the toolbar's classes so Shift+F still finds only the original
      Array.from(copy.classList)
        .filter(name => name.startsWith('synofoto-lightbox-toolbar'))
        .forEach(name => copy.classList.remove(name));
      copy.classList.add('spr-favorite');
      ['data-testid', 'data-tooltip-id', 'data-tooltip-content'].forEach(name => copy.removeAttribute(name));
      copy.title = 'Add or remove favorite (Shift+F)';
      copy.addEventListener('click', () => {
        document.querySelector('.synofoto-lightbox-toolbar-favorite-btn-icon')?.click();
      });
      starRow.appendChild(copy);
    }

    // Filled or outline. Only write on a change, or the observer would loop.
    const copyIcon = copy.querySelector('.button-icon');
    if (copyIcon.className !== icon.className) copyIcon.className = icon.className;
  }

  let paintFrame = 0;
  function schedulePaint() {
    if (paintFrame) return;
    paintFrame = requestAnimationFrame(() => {
      paintFrame = 0;
      paintFavorite();
    });
  }

  const style = document.createElement('style');
  style.textContent = `
    .synofoto-lightbox-info-rating {
      display: flex;
      align-items: center;
    }
    .spr-favorite {
      flex: none;
      width: 40px;
      height: 40px;
      margin: -11px 0 -11px 8px;
    }
  `;
  document.head.appendChild(style);
  new MutationObserver(schedulePaint).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'], // the heart filling in
  });
  schedulePaint();
})();
