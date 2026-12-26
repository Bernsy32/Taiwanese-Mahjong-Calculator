const KEY_STORAGE = 'anthropicApiKey';
const store = () => (typeof localStorage === 'undefined' ? null : localStorage);
export const loadApiKey = () => store()?.getItem(KEY_STORAGE) ?? '';
export const saveApiKey = (k: string) => (k ? store()?.setItem(KEY_STORAGE, k) : store()?.removeItem(KEY_STORAGE));
