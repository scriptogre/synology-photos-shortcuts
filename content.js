// Helper to find a button by selector and text
function findButton(selector, text) {
  const buttons = document.querySelectorAll(selector);
  for (const button of buttons) {
    const buttonText = button.querySelector('.button-text')?.textContent.trim();
    if (buttonText === text) return button;
  }
  return null;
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
  const editTagsButton = findButton('button.synofoto-menu-text-button', 'Edit tags');
  if (editTagsButton) {
    editTagsButton.click();
  } else {
    const infoButton = document.querySelector('.synofoto-lightbox-toolbar-right-button[data-tooltip-content="Information"]');
    if (infoButton) {
      infoButton.click();
      setTimeout(() => {
        const input = document.querySelector('.synofoto__input[placeholder*="tags"]');
        if (input) input.focus();
      }, 50);
    }
  }
}

// Action: Rotate (Shift + R)
function rotate() {
  const rotateButton = findButton('.synofoto-menu-text-button', 'Rotate');
  if (rotateButton) rotateButton.click();
}

// Action: Add to Album (Shift + A)
function addToAlbum() {
  const selectionButton = document.querySelector('.synofoto-selected-bar-button[data-tooltip-content="Add to Album"]');
  if (selectionButton) {
    selectionButton.click();
  } else {
    const lightboxButton = findButton('.synofoto-menu-text-button', 'Add to album');
    if (lightboxButton) lightboxButton.click();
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
  const selectViewDownloadButton = findButton('.synofoto-menu-text-button', 'Original')
  if (selectViewDownloadButton) {
    selectViewDownloadButton.click();
  }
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

let _albumNavIndex = -1;

function getAlbumItems() {
  return Array.from(document.querySelectorAll(
    '.synofoto-album-list-item, .synofoto-album-list-item-selected'
  )).filter(item => item.querySelector('.synofoto-album-list-name'));
}

function isAlbumDialogOpen() {
  return getAlbumItems().length > 0;
}

function selectAlbumItem(item) {
  item.click();
  item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function navigateAlbumByLetter(letter) {
  const items = getAlbumItems();
  if (items.length === 0) return false;

  const names = items.map(item =>
    item.querySelector('.synofoto-album-list-name').textContent.trim().toLowerCase()
  );
  const lowerLetter = letter.toLowerCase();

  let targetIndex = names.findIndex(name => name.startsWith(lowerLetter));
  if (targetIndex === -1) {
    targetIndex = names.findIndex(name => name > lowerLetter);
  }
  if (targetIndex === -1) targetIndex = 0;

  _albumNavIndex = targetIndex;
  selectAlbumItem(items[targetIndex]);
  return true;
}

function navigateAlbumByArrow(direction) {
  const items = getAlbumItems();
  if (items.length === 0) { _albumNavIndex = -1; return false; }

  if (_albumNavIndex === -1) {
    _albumNavIndex = direction === 'down' ? 0 : items.length - 1;
  } else {
    _albumNavIndex = direction === 'down' ? _albumNavIndex + 1 : _albumNavIndex - 1;
    _albumNavIndex = ((_albumNavIndex % items.length) + items.length) % items.length;
  }

  selectAlbumItem(items[_albumNavIndex]);
  return true;
}

// Action: Confirm OK dialog (Enter)
function confirmOk() {
  const okButton = findButton('button.synofoto-text-button', 'OK');
  if (okButton) { okButton.click(); return true; }
  return false;
}

// Action: Tag People (Shift + P)
function tagPeople() {
  const button = findButton('button.synofoto-menu-text-button', 'Tag people');
  if (button) button.click();
}

// --- Video controls, single-photo view ---

// Videos report no frame rate, so a frame is taken to be 1/30 of a second
const FRAME = 1 / 30;

function seekTo(video, seconds) {
  // The length is unknown (NaN) until the video has started to load
  video.currentTime = Math.max(0, Math.min(seconds, video.duration || seconds));
}

function stepFrames(video, frames) {
  video.pause();
  seekTo(video, video.currentTime + frames * FRAME);
}

function togglePlay(video) {
  if (video.paused) video.play();
  else video.pause();
}

// Briefly shows the volume over the video. It goes inside the player, so it is
// also seen in full screen.
let _volumeTimer;

function showVolume(video) {
  const player = video.closest('.video-js') || video.parentElement;
  let label = player.querySelector('.spr-volume');
  if (!label) {
    label = document.createElement('div');
    label.className = 'spr-volume';
    label.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);'
      + 'padding:10px 18px; border-radius:8px; background:rgba(0,0,0,0.7); color:#fff;'
      + 'font:600 22px/1.3 sans-serif; pointer-events:none; z-index:10;';
    player.appendChild(label);
  }
  label.textContent = video.muted ? 'Muted' : `Volume ${Math.round(video.volume * 100)}%`;
  clearTimeout(_volumeTimer);
  _volumeTimer = setTimeout(() => label.remove(), 1200);
}

function changeVolume(video, change) {
  video.muted = false;
  video.volume = Math.max(0, Math.min(video.volume + change, 1));
  showVolume(video);
}

function toggleMute(video) {
  video.muted = !video.muted;
  showVolume(video);
}

function toggleFullscreen(video) {
  // The player's own button keeps its picture in step. It is not always there.
  const player = video.closest('.video-js') || video;
  const button = player.querySelector?.('.vjs-fullscreen-control');
  if (button) button.click();
  else if (document.fullscreenElement) document.exitFullscreen();
  else player.requestFullscreen();
}

const videoKeys = {
  ' ': togglePlay,
  'k': togglePlay,
  'j': video => seekTo(video, video.currentTime - 10),
  'l': video => seekTo(video, video.currentTime + 10),
  ',': video => stepFrames(video, -1),
  '.': video => stepFrames(video, 1),
  '<': video => stepFrames(video, -10),
  '>': video => stepFrames(video, 10),
  '0': video => seekTo(video, 0),
  'Home': video => seekTo(video, 0),
  'End': video => seekTo(video, video.duration),
  'ArrowUp': video => changeVolume(video, 0.1),
  'ArrowDown': video => changeVolume(video, -0.1),
  'm': toggleMute,
  'f': toggleFullscreen,
};

// Handles a key while a video is open, and returns whether it did
function handleVideoKey(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const video = document.querySelector('.video-js-container video');
  if (!video || document.querySelector('.synofoto-general-dialog-footer')) return false;

  // The player keeps the arrows to itself once it has been clicked, so press
  // the app's previous and next buttons
  if (!event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    const side = event.key === 'ArrowLeft' ? 'prev' : 'next';
    const button = document.querySelector(`[data-testid="lightbox-${side}-item"]`);
    if (!button) return false;
    button.click();
    return true;
  }

  // < and > are typed with Shift. Shift with a letter is left alone, for the
  // other shortcuts. Caps Lock is ignored.
  if (event.shiftKey && event.key !== '<' && event.key !== '>') return false;
  const action = videoKeys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!action) return false;
  action(video);
  return true;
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

  if (!isAlbumDialogOpen() && handleVideoKey(event)) {
    // Stop here, or the player or the app would act on the same key again
    event.preventDefault();
    event.stopPropagation();
    return;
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

  // Confirm OK dialog
  if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const handled = confirmOk();
    if (handled) event.preventDefault();
  }

  // Rating shortcuts
  if (event.key >= '1' && event.key <= '5' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    ratePhoto(parseInt(event.key));
  }
}, true);