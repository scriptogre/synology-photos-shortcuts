// Shows each photo's star rating on the Synology Photos grid, with a red
// outline on 1-star photos and a yellow tint on photos with no rating.
//
// This runs in the page's own JavaScript context ("world": "MAIN" in
// manifest.json) because the request to the NAS needs the sign-in token in
// SYNO.SDS.Session, which an ordinary content script cannot read.
(() => {
  if (!window.SYNO) return; // Not a Synology page

  const APIS = {
    personal_space: 'SYNO.Foto.Browse.Item',
    shared_space: 'SYNO.FotoTeam.Browse.Item',
  };
  const BATCH_SIZE = 100;
  // "view:id" -> stars (0 to 5), or null while loading or after a failed load
  const ratings = new Map();

  // Where the photos on screen come from: the timeline, the folder view, or one
  // album. Other views are left alone, because the same ID number can exist in
  // both Personal Space and Shared Space.
  function currentSource() {
    const space = location.hash.match(/^#\/(personal_space|shared_space)\/(timeline|folder)\b/);
    if (space) return { name: space[1], api: APIS[space[1]], params: {} };

    // Like the app itself, ask for album photos through the personal space
    // request plus the album's number, even for photos from Shared Space
    const album = location.hash.match(/^#\/album\/(\d+)\b/);
    return album && { name: `album${album[1]}`, api: APIS.personal_space, params: { album_id: album[1] } };
  }

  // The tile's photo ID. The timeline and albums write it in the test ID, but
  // the folder view writes 0 there, so read it from what the app (which uses the
  // React library) was given to draw the tile.
  function photoId(el) {
    const written = Number(el.dataset.testid.split('_')[1]);
    if (written) return written;

    const find = prefix => el[Object.keys(el).find(name => name.startsWith(prefix))];
    let node = find('__reactFiber');
    // React keeps two copies of each record; take the one matching the screen
    if (node?.alternate && node.memoizedProps !== find('__reactProps')) node = node.alternate;
    for (let step = 0; node && step < 5; step++, node = node.return) {
      const ids = node.memoizedProps?.idArray;
      if (ids) return ids[0];
    }
    return null;
  }

  function thumbnails() {
    return Array.from(document.querySelectorAll('.synofoto-selectable-wrapper[data-testid^="basic-selectable_"]'))
      // Date headers are selectable too, so keep only wrappers holding a photo
      .filter(el => el.querySelector('.synofoto-item-grey-image, .synofoto-item-folder-image'))
      // A subfolder tile shows pictures too, but its number is a folder number,
      // which can match an unrelated photo's
      .filter(el => !el.querySelector('.synofoto-selectable-folder-overlay, [class*="synofoto-folder-cover"]'))
      .map(el => ({ el, id: photoId(el) }))
      .filter(({ id }) => Number.isInteger(id) && id > 0);
  }

  function paint() {
    const source = currentSource();
    const items = source ? thumbnails() : [];

    // The grid reuses elements while scrolling, so clear any leftover badges
    const current = new Set(items.map(({ el }) => el));
    document.querySelectorAll('[data-rating-badge], [data-rating-missing]').forEach(el => {
      if (current.has(el)) return;
      delete el.dataset.ratingBadge;
      delete el.dataset.ratingMissing;
    });

    const unknown = [];
    items.forEach(({ el, id }) => {
      const key = `${source.name}:${id}`;
      if (!ratings.has(key)) unknown.push(id);
      const stars = ratings.get(key);
      if (stars > 0) el.dataset.ratingBadge = stars;
      else delete el.dataset.ratingBadge;
      // Only a confirmed 0. A photo still loading is not marked as unrated.
      if (stars === 0) el.dataset.ratingMissing = '';
      else delete el.dataset.ratingMissing;
    });

    if (unknown.length) load(source, unknown);
  }

  async function load(source, ids) {
    ids.forEach(id => {
      const key = `${source.name}:${id}`;
      if (!ratings.has(key)) ratings.set(key, null);
    });

    for (let i = 0; i < ids.length; i += BATCH_SIZE) {
      const token = window.SYNO?.SDS?.Session?.SynoToken;
      try {
        const response = await fetch(new URL('webapi/entry.cgi', location.origin + location.pathname), {
          method: 'POST',
          headers: token ? { 'X-SYNO-TOKEN': token } : {},
          body: new URLSearchParams({
            api: source.api,
            method: 'get',
            version: '7',
            ...source.params,
            id: JSON.stringify(ids.slice(i, i + BATCH_SIZE)),
            additional: JSON.stringify(['rating']),
          }),
        });
        const result = await response.json();
        if (!result.success) throw new Error(`NAS error code ${result.error?.code}`);
        result.data.list.forEach(item => {
          ratings.set(`${source.name}:${item.id}`, item.additional?.rating ?? 0);
        });
      } catch (error) {
        console.warn('Synology Photos Shortcuts: could not load ratings.', error.message);
      }
    }

    paint();
  }

  // A button on the grid's toolbar that shows or hides the ratings. The choice
  // is remembered in the browser.
  const HIDE_KEY = 'spr-hide-ratings';
  let ratingsHidden = localStorage.getItem(HIDE_KEY) === '1';

  function showToggleState(button) {
    document.documentElement.classList.toggle('spr-ratings-off', ratingsHidden);
    if (!button) return;
    // Filled star while ratings show, outline while they are hidden
    button.innerHTML = `<div class="button-icon spr-star-icon">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="${ratingsHidden ? 'none' : 'currentColor'}"
           stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
        <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>
      </svg></div>`;
    button.title = ratingsHidden ? 'Show star ratings' : 'Hide star ratings';
    button.setAttribute('aria-label', button.title);
  }

  // Where the button goes: the grid toolbar, or inside an album, which has its
  // own header, at the left of its buttons
  function toggleSpot() {
    if (!currentSource()) return null;
    const toolbar = document.querySelector('.synofoto-toolbar-right-panel');
    if (toolbar) return { parent: toolbar, neighbor: null, classes: 'synofoto-toolbar-action-button' };

    const sorting = document.querySelector('.synofoto-main-grid__header-right [data-testid="sorting_button"]');
    const item = sorting?.closest('.synofoto-menu-button') || sorting;
    return item && { parent: item.parentElement, neighbor: item, classes: '' };
  }

  // Moves the button up or down so its star is level with a neighbor's icon
  function levelWith(button, neighbor) {
    const theirs = neighbor.querySelector('.button-icon')?.getBoundingClientRect();
    const mine = button.querySelector('svg')?.getBoundingClientRect();
    if (!theirs?.height || !mine?.height) return;
    button.style.position = 'relative';
    button.style.top = `${theirs.top + theirs.height / 2 - (mine.top + mine.height / 2)}px`;
  }

  function paintToggle() {
    const spot = toggleSpot();
    let button = document.querySelector('.spr-stars-toggle');
    if (!spot) {
      button?.remove();
      return;
    }
    if (button?.parentElement === spot.parent) return;

    button?.remove();
    button = document.createElement('button');
    button.type = 'button';
    // The app's own classes make it look like its neighbors: a circle on the
    // grid toolbar, a plain icon in an album
    button.className = `icon-button ${spot.classes} spr-stars-toggle`;
    button.addEventListener('click', () => {
      ratingsHidden = !ratingsHidden;
      localStorage.setItem(HIDE_KEY, ratingsHidden ? '1' : '0');
      showToggleState(button);
    });
    showToggleState(button);
    spot.parent.prepend(button);
    if (spot.neighbor) levelWith(button, spot.neighbor);
  }

  // Ask again after a click or key press, since either one can change a rating
  function refresh() {
    const source = currentSource();
    if (!source) return;
    const ids = thumbnails().map(({ id }) => id);
    const visible = new Set(ids.map(id => `${source.name}:${id}`));
    // Forget off-screen photos so they are asked for again when scrolled to
    for (const key of ratings.keys()) {
      if (!visible.has(key)) ratings.delete(key);
    }
    if (ids.length) load(source, ids);
  }

  let refreshTimer;
  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 1000);
  }

  let paintFrame = 0;
  function schedulePaint() {
    if (paintFrame) return;
    paintFrame = requestAnimationFrame(() => {
      paintFrame = 0;
      paint();
      paintToggle();
    });
  }

  const style = document.createElement('style');
  style.textContent = `
    [data-rating-badge]::after {
      content: attr(data-rating-badge) ' ★';
      position: absolute;
      left: 6px;
      bottom: 6px;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(0, 0, 0, 0.65);
      color: #fff;
      font: 600 12px/1.4 sans-serif;
      pointer-events: none;
      z-index: 2;
    }
    [data-rating-badge="1"]::before {
      content: '';
      position: absolute;
      inset: 0;
      border: 3px solid #ff2d2d;
      pointer-events: none;
      z-index: 2;
    }
    [data-rating-missing]::before {
      content: '';
      position: absolute;
      inset: 0;
      background: rgba(255, 225, 0, 0.55);
      pointer-events: none;
      z-index: 2;
    }
    .spr-ratings-off [data-rating-missing]::before,
    .spr-ratings-off [data-rating-badge]::before,
    .spr-ratings-off [data-rating-badge]::after {
      display: none;
    }
    .spr-stars-toggle {
      padding: 0;
      color: #7a818c;
      cursor: pointer;
    }
    .synofoto-main-grid__header-right .spr-stars-toggle {
      width: 24px;
      height: 24px;
      border: 0;
      background: none;
    }
    .spr-star-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      margin: auto;
    }
  `;
  document.head.appendChild(style);
  showToggleState();

  document.addEventListener('click', scheduleRefresh, true);
  document.addEventListener('keyup', scheduleRefresh, true);
  new MutationObserver(schedulePaint).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-testid', 'class'],
  });
  schedulePaint();
})();
