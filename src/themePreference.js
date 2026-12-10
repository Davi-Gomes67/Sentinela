import Storage from 'expo-sqlite/kv-store';

// A preferência usa o armazenamento de chave/valor do Expo, separado do banco do jogo.
const KEY = 'sentinela.ui.theme.v1';
export async function readThemePreference() {
  try { return await Storage.getItem(KEY); } catch { return null; }
}
export async function writeThemePreference(value) {
  try { await Storage.setItem(KEY, value); return true; } catch { return false; }
}
