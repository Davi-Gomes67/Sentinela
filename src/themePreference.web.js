const KEY = 'sentinela.ui.theme.v1';
export async function readThemePreference() {
  try { return globalThis.localStorage.getItem(KEY); } catch { return null; }
}
export async function writeThemePreference(value) {
  try { globalThis.localStorage.setItem(KEY, value); return true; } catch { return false; }
}
