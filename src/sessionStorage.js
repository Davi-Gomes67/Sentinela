import * as SecureStore from 'expo-secure-store';

const KEY = 'sentinela.account.session';
export const readToken = () => SecureStore.getItemAsync(KEY);
export const writeToken = (token) => SecureStore.setItemAsync(KEY, token);
export const clearToken = () => SecureStore.deleteItemAsync(KEY);
