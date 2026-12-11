import { Platform } from 'react-native';

const endpoint = Platform.OS === 'web' ? '/api/account' : process.env.EXPO_PUBLIC_SENTINELA_API_URL;
export const accountConfigured = Boolean(endpoint);

export async function accountRequest(action, data = {}, token = null) {
  if (!endpoint) throw new Error('O servidor de contas ainda não foi configurado para este app.');
  let result;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);
  try {
    result = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      credentials: Platform.OS === 'web' ? 'same-origin' : 'omit',
      signal: controller.signal,
      body: JSON.stringify({ ...data, action, ...(action === 'login' ? { web: Platform.OS === 'web' } : {}) }),
    });
    const payload = await result.json();
    if (!result.ok) {
      const error = new Error(payload.error || 'Não foi possível concluir. Tente novamente.');
      error.status = result.status;
      throw error;
    }
    return payload;
  } catch (error) {
    if (error.status) throw error;
    throw new Error('Falha ao conectar ao servidor de contas. Confira a conexão e tente novamente.');
  } finally {
    clearTimeout(timeout);
  }
}
