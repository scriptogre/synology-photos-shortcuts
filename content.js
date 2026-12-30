// Helper to find a button by selector and text
function findButton(selector, text) {
  const buttons = document.querySelectorAll(selector);
  for (const button of buttons) {
    const buttonText = button.querySelector('.button-text')?.textContent.trim();
    if (buttonText === text) return button;
  }
  return null;
}

// Clicks an item in one of Synology's menus, and returns whether it was found.
//
// In the single-photo view, the "..." menu has to be opened first. Synology
// flips a "menu is open" switch on every open and close, and ignores the left
// and right arrows while it is on. Choosing an item counts as a close, so
// clicking an item in a menu that was never opened leaves the switch on.
function clickMenuItem(selector, text) {
  const item = findButton(selector, text);
  if (!item) return false;

  const moreButton = document
    .querySelector('.synofoto-lightbox-toolbar-right-button .more-dark-btn-icon')
    ?.closest('button');
  const inMoreMenu = item.closest('[data-testid="lightbox-toolbar-more-button-menu"]');
  // A closed menu is parked off the left edge of the screen
  if (moreButton && inMoreMenu && item.getBoundingClientRect().right < 0) {
    moreButton.click();
    // Opening the menu rebuilds its items, so wait and find the item again
    setTimeout(() => findButton(selector, text)?.click(), 50);
  } else {
    item.click();
  }
  return true;
}

// Action: Select All (Ctrl + A)
function selectAll() {
  const checkboxes = document.querySelectorAll('.synofoto-selectable-checkbox');
  if (checkboxes.length === 0) return;

  const allSelected = Array.from(checkboxes).every(cb => cb.classList.contains('checked'));

  if (allSelected) {
    const deselectButton = document.querySelector('.synofoto-icon-button[data-tooltip-content="Cancel"]');
    if (deselectButton) {
      deselectButton.click();
      return;
    }
  }

  checkboxes.forEach(cb => {
    if (!cb.classList.contains('checked')) cb.click();
  });
}

// Action: Add Tags (Shift + T)
function addTags() {
  if (!clickMenuItem('button.synofoto-menu-text-button', 'Edit tags')) {
    const infoButton = document.querySelector('.synofoto-lightbox-toolbar-right-button[data-tooltip-content="Information"]');
    if (infoButton) {
      // Clicking again would close a panel that is already open
      if (!document.querySelector('.synofoto-lightbox-info-panel-container.expended')) infoButton.click();
      setTimeout(() => {
        const input = document.querySelector('.synofoto__input[placeholder*="tags"]');
        if (input) input.focus();
      }, 50);
    }
  }
}

// Action: Rotate (Shift + R)
function rotate() {
  clickMenuItem('.synofoto-menu-text-button', 'Rotate');
}

// Action: Add to Album (Shift + A)
function addToAlbum() {
  const selectionButton = document.querySelector('.synofoto-selected-bar-button[data-tooltip-content="Add to Album"]');
  if (selectionButton) {
    selectionButton.click();
  } else {
    clickMenuItem('.synofoto-menu-text-button', 'Add to album');
  }
}

// Action: Open Delete Dialog (Shift + Delete or Shift + Back NORMSPACE)
function deleteDialog() {
  const selectionButton = document.querySelector('.synofoto-selected-bar-button[data-tooltip-content="Delete"]');
  if (selectionButton) {
    selectionButton.click();
  } else {
    const lightboxButton = document.querySelector('.synofoto-lightbox-toolbar-right-button[data-tooltip-content="Delete"]');
    if (lightboxButton) lightboxButton.click();
  }
}

// Action: Download (Shift + D)
function download() {
  clickMenuItem('.synofoto-menu-text-button', 'Original');
}

// Action: Change View (Shift + Tab)
function changeView() {
  const changeViewButton = document.querySelector('.synofoto-change-view-btn');
  if (changeViewButton) {
    changeViewButton.click();
  }
}

// Action: Rate Photo (1-5 keys for 1-5 stars)
function ratePhoto(rating) {
  // Find the rating stars; assuming they are in order and clickable to set rating
  const stars = document.querySelectorAll('.synofoto-icon-button-rating');
  if (stars.length >= rating) {
    stars[rating - 1].click(); // Click the nth star to set to n stars
  }
}

// --- Album dialog navigation ---

// The Add to Album list only puts the albums on screen into the page, and loads
// more as you scroll, so finding one means scrolling through the list.

let _albumSearch = 0; // A newer key press cancels an older search

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Lower case without accents, so "É" is found by pressing E
const plainName = text => text.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

const albumName = item => plainName(item.querySelector('.synofoto-album-list-name').textContent);

function getAlbumItems() {
  return Array.from(document.querySelectorAll(
    '.synofoto-album-list-item, .synofoto-album-list-item-selected'
  )).filter(item => item.querySelector('.synofoto-album-list-name'));
}

function isAlbumDialogOpen() {
  return getAlbumItems().length > 0;
}

function selectAlbumItem(item) {
  // Clicking the selected album again would deselect it
  if (!item.classList.contains('synofoto-album-list-item-selected')) item.click();
  item.scrollIntoView({ block: 'nearest' });
}

// The box around the albums that scrolls
function albumScroller(item) {
  for (let el = item.parentElement; el; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

const atBottom = list => list.scrollTop + list.clientHeight >= list.scrollHeight - 2;

// Goes to the first album starting with the letter, or else the next one
// alphabetically, or else stays at the top
async function navigateAlbumByLetter(letter) {
  const search = ++_albumSearch;
  const wanted = plainName(letter);
  const list = albumScroller(getAlbumItems()[0]);
  if (list) {
    list.scrollTop = 0;
    await wait(80);
  }

  let nextBest = null; // Where to go if nothing starts with the letter
  while (search === _albumSearch) {
    const items = getAlbumItems();
    const match = items.find(item => albumName(item).startsWith(wanted));
    if (match) return selectAlbumItem(match);

    if (!nextBest) {
      const later = items.find(item => albumName(item).localeCompare(wanted) > 0);
      if (later) nextBest = { name: albumName(later), scrollTop: list?.scrollTop };
    }

    if (!list) break;
    if (atBottom(list)) {
      // Give the next batch of albums time to load
      const height = list.scrollHeight;
      await wait(700);
      if (list.scrollHeight === height) break;
    }
    list.scrollTop += list.clientHeight * 0.8;
    await wait(80);
  }

  if (search !== _albumSearch) return;
  if (list) {
    list.scrollTop = nextBest?.scrollTop ?? 0;
    await wait(80);
  }
  const items = getAlbumItems();
  const fallback = items.find(item => albumName(item) === nextBest?.name) || items[0];
  if (search === _albumSearch && fallback) selectAlbumItem(fallback);
}

// Moves from the selected album to the one above or below, wrapping at the ends
async function navigateAlbumByArrow(direction) {
  const search = ++_albumSearch;
  const step = direction === 'down' ? 1 : -1;
  const edge = items => items[direction === 'down' ? 0 : items.length - 1];

  let items = getAlbumItems();
  const selected = items.find(item => item.classList.contains('synofoto-album-list-item-selected'));
  if (!selected) return selectAlbumItem(edge(items));

  const next = items[items.indexOf(selected) + step];
  if (next) return selectAlbumItem(next);

  const list = albumScroller(selected);
  if (!list) return selectAlbumItem(edge(items));

  const atEnd = direction === 'down' ? atBottom(list) : list.scrollTop <= 0;
  if (atEnd) {
    list.scrollTop = direction === 'down' ? 0 : list.scrollHeight;
  } else {
    list.scrollTop += step * selected.offsetHeight;
  }
  await wait(80);
  if (search !== _albumSearch) return;

  items = getAlbumItems();
  if (atEnd) return selectAlbumItem(edge(items));
  const after = items[items.findIndex(item => item.classList.contains('synofoto-album-list-item-selected')) + step];
  if (after) selectAlbumItem(after);
}

// Action: Confirm (Enter). Presses OK (including the delete confirmation),
// Merge, or Confirm in a dialog, or Save when tagging people.
function confirmDialog() {
  const labelled = (selector, labels) => Array.from(document.querySelectorAll(selector))
    .filter(button => labels.includes(button.querySelector('.button-text')?.textContent.trim()))
    .pop(); // The last one is the dialog on top

  const button = labelled('.synofoto-general-dialog-footer button', ['OK', 'Merge', 'Confirm'])
    || labelled('button.synofoto-text-button', ['OK'])
    || document.querySelector('.synofoto-lightbox-face-editor-save-btn');
  if (button) button.click();
  return !!button;
}

// Whether Enter should confirm from where the cursor is
function canConfirmFrom(target) {
  // A dialog button reached with Tab (such as Cancel) keeps its own Enter
  if (target.closest?.('.synofoto-general-dialog-footer button')) return false;
  // The name box when merging two people
  if (target.matches?.('.synofoto-merge-people-name-input')) return true;
  // The name box when tagging: only once the suggestion list is closed, since
  // Enter picks a name while the list is open
  if (target.matches?.('.synofoto__input[aria-expanded="false"]')) {
    return !!document.querySelector('.synofoto-lightbox-face-editor-save-btn');
  }
  return !(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
}

// Action: Tag People (Shift + P)
function tagPeople() {
  clickMenuItem('button.synofoto-menu-text-button', 'Tag people');
}

// Map key to actions (Shift + {Key})
const actions = {
  'T': addTags,
  'R': rotate,
  'A': addToAlbum,
  'D': download,
  'P': tagPeople,
  'Tab': changeView,
  'Delete': deleteDialog,
  'Backspace': deleteDialog,
};

// The extension injects into every page (Synology NAS URLs vary per user, so
// there's no fixed URL pattern to scope the content script to). Only act if
// this page is actually a Synology Photos app instance, otherwise the global
// listener below would swallow keystrokes (e.g. Shift+T) on unrelated tabs.
function isSynologyPhotosPage() {
  return !!document.querySelector('[class*="synofoto"]');
}

// Add the keydown event listener
document.addEventListener('keydown', (event) => {
  if (!isSynologyPhotosPage()) return;

  // Escape leaves the people tagging screen, even from a name box. It is left to
  // the app while a name list or another dialog is open on top.
  if (event.key === 'Escape') {
    const close = document.querySelector('.synofoto-lightbox-face-editor-close-btn');
    if (close && !document.querySelector('.synofoto-general-dialog-footer')
        && !event.target.matches?.('.synofoto__input[aria-expanded="true"]')) {
      event.preventDefault();
      event.stopPropagation();
      close.click();
      return;
    }
  }

  // In the single-photo view, Escape takes the cursor out of a text box, so the
  // left and right arrows move through photos again
  if (event.key === 'Escape'
      && event.target.matches?.('input, textarea')
      && !event.target.matches('[aria-expanded="true"]')
      && document.querySelector('.synofoto-lightbox-wrapper')
      && !document.querySelector('.synofoto-general-dialog-footer')) {
    event.preventDefault();
    event.stopPropagation();
    event.target.blur();
    return;
  }

  // Checked before the text field test, because some dialogs have a name box
  if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey
      && !event.repeat && canConfirmFrom(event.target) && confirmDialog()) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }

  if (
      event.target.tagName === 'INPUT'
      || event.target.tagName === 'TEXTAREA'
      || event.target.isContentEditable
  ) return;

  // Album dialog navigation — intercept before all other shortcuts
  if (isAlbumDialogOpen() && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      navigateAlbumByArrow(event.key === 'ArrowDown' ? 'down' : 'up');
      return;
    }
    if (event.key.length === 1 && /[a-zA-Z]/.test(event.key)) {
      event.preventDefault();
      navigateAlbumByLetter(event.key);
      return;
    }
  }

  if (event.shiftKey) {
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  // Select All shortcut
  // Cmd + A on Mac, CTRL + A on Windows
  const isMac = navigator.platform.toUpperCase().includes('MAC');
  const selectAllKey = isMac ? event.metaKey : event.ctrlKey;
  if (selectAllKey && event.key === 'a') {
    event.preventDefault(); // Prevent the default browser "select all" behavior
    selectAll(); // Run our custom "Select All" function
  }

  // Rating shortcuts
  if (event.key >= '1' && event.key <= '5' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    ratePhoto(parseInt(event.key));
  }
}, true);