const KEY_STORAGE = 'anthropicApiKey';
const store = () => (typeof localStorage === 'undefined' ? null : localStorage);
export const loadApiKey = () => store()?.getItem(KEY_STORAGE) ?? '';
export const saveApiKey = (k: string) => (k ? store()?.setItem(KEY_STORAGE, k) : store()?.removeItem(KEY_STORAGE));

/**
 * A link that saves the key on whichever phone opens it. The key sits after `#`, which browsers
 * never send to the server, so GitHub Pages does not see it.
 */
export const setupLink = (key: string) =>
  `${location.origin}${location.pathname}#key=${encodeURIComponent(key)}`;

/** If the page was opened from a setup link, save the key and wipe it from the address bar. */
export function takeKeyFromLink(): string {
  if (typeof location === 'undefined') return '';
  const m = location.hash.match(/^#key=(.+)$/);
  if (!m) return '';
  const key = decodeURIComponent(m[1]).trim();
  saveApiKey(key);
  history.replaceState(null, '', location.pathname + location.search);
  return key;
}
