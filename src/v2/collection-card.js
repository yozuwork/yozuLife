import { escapeHTML as esc } from './ui.js';

export function collectionMedia(icon, image = '') {
  const content = image
    ? `<img src="${esc(image)}" alt="" loading="lazy"><i class="bi bi-${icon}" aria-hidden="true" hidden></i>`
    : `<i class="bi bi-${icon}" aria-hidden="true"></i>`;
  return `<div class="collection-media">${content}</div>`;
}

export function useImageFallback(root) {
  root.addEventListener('error', showFallback, true);
}

function showFallback({target: image}) {
  if (!image.matches?.('.collection-media img')) return;
  image.hidden = true;
  image.nextElementSibling.hidden = false;
}
