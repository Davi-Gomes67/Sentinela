import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import catalog from '../shared/catalog.json';
import { accountAssets } from './accountAssets';
import { accountConfigured, accountRequest } from './accountClient';
import { clearToken, readToken, writeToken } from './sessionStorage';

export function AccountGate({ children, theme, ui }) {
  const { C, styles, themeMode } = theme;
  const { Button, Card, Field, Heading } = ui;
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(accountConfigured);
  const [restoreError, setRestoreError] = useState(false);
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const tokenRef = useRef(null);
  const sending = useRef(false);

  const restore = useCallback(async () => {
    setLoading(true);
    setRestoreError(false);
    try {
      const token = await readToken();
      tokenRef.current = token;
      if (Platform.OS === 'web' || token) setAccount(await accountRequest('profile', {}, token));
    } catch (problem) {
      if (problem.status === 401) {
        if (tokenRef.current) setMode('login');
        tokenRef.current = null;
        await clearToken().catch(() => {});
      } else {
        setRestoreError(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (accountConfigured) restore(); }, [restore]);

  function changeMode(nextMode) {
    setMode(nextMode);
    setError('');
    setNotice('');
    setPassword('');
  }

  async function submit() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'signup') {
        await accountRequest('signup', { name, email, password });
        changeMode('login');
        setNotice('Se o e-mail já estava cadastrado, use sua senha anterior. Caso contrário, entre com a senha que acabou de criar.');
      } else {
        const result = await accountRequest('login', { email, password });
        if (Platform.OS !== 'web') {
          tokenRef.current = result.token;
          await writeToken(result.token);
        }
        setPassword('');
        setAccount(result.profile);
      }
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
      sending.current = false;
    }
  }

  const request = useCallback(async (action, data = {}) => {
    const activeToken = tokenRef.current;
    try {
      const result = await accountRequest(action, data, activeToken);
      if (activeToken === tokenRef.current && ['profile', 'buy', 'equip'].includes(action)) setAccount(result);
      return result;
    } catch (problem) {
      if (problem.status === 401 && activeToken === tokenRef.current) {
        tokenRef.current = null;
        await clearToken().catch(() => {});
        changeMode('login');
        setNotice('Sua sessão expirou. Faça login novamente.');
        setAccount(null);
      }
      throw problem;
    }
  }, []);

  async function logout() {
    await request('logout');
    tokenRef.current = null;
    await clearToken().catch(() => {});
    changeMode('login');
    setAccount(null);
  }

  if (account) return children({ account, request, logout });

  const newAccount = mode === 'signup';
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle={themeMode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={C.bg} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center' }}>
            <Image source={accountAssets.escudo} style={{ width: 56, height: 56, borderRadius: 14, marginBottom: 16 }} accessible={false} />
            {loading ? <ActivityIndicator color={C.primaryText} accessibilityLabel="Carregando conta" /> : (
              <Card>
                <Heading eyebrow="Sentinela" title={newAccount ? 'Crie sua conta' : 'Entre no Sentinela'}
                  description={newAccount ? 'Use a mesma conta no celular e no navegador.' : 'Acesse seu perfil e seus itens.'} />
                {!accountConfigured && <Text accessibilityRole="alert" style={styles.fieldError}>A URL da API de contas ainda não foi configurada nesta versão.</Text>}
                {restoreError && <Button title="Tentar restaurar a sessão" kind="secondary" onPress={restore} />}
                {newAccount && <Field label="Nome" value={name} onChangeText={setName} maxLength={60} autoComplete="name" />}
                <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none"
                  autoComplete="email" keyboardType="email-address" maxLength={254} />
                <Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
                  autoComplete={newAccount ? 'new-password' : 'current-password'} maxLength={128}
                  helper={newAccount ? 'Use pelo menos 10 caracteres.' : undefined} />
                {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.fieldError}>{error}</Text>}
                {notice && <Text accessibilityLiveRegion="polite" style={styles.body}>{notice}</Text>}
                <Button title={busy ? 'Aguarde…' : newAccount ? 'Criar conta' : 'Entrar'}
                  disabled={busy || !accountConfigured} onPress={submit} />
                <Button title={newAccount ? 'Já tenho uma conta' : 'Criar uma conta'} kind="secondary"
                  disabled={busy} onPress={() => changeMode(newAccount ? 'login' : 'signup')} />
              </Card>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Artwork({ item, width, height, radius }) {
  const image = accountAssets[item.id];
  const shape = { width, height, borderRadius: radius };
  return (
    <View style={{ ...shape, backgroundColor: item.color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {image ? <Image source={image} style={shape} resizeMode="cover" accessible={false} /> :
        <Text accessible={false} style={{ color: '#FFFFFF', fontSize: height > 70 ? 36 : 26 }}>{item.symbol}</Text>}
    </View>
  );
}

export function ProfileScreen({ account, request, logout, theme, ui }) {
  const { C, styles } = theme;
  const { Button, Card, Chip, Heading } = ui;
  const [kind, setKind] = useState('avatar');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [selected, setSelected] = useState(null);
  const performing = useRef(false);
  const avatar = catalog.find((item) => item.id === account.avatar) || catalog[0];
  const banner = catalog.find((item) => item.id === account.banner) || catalog.find((item) => item.kind === 'banner');
  const items = catalog.filter((item) => item.kind === kind && (!onlyOwned || account.owned.includes(item.id)))
    .sort((a, b) => a.price - b.price);

  async function perform(operation, message) {
    if (performing.current) return;
    performing.current = true;
    setBusy(true);
    setStatus(null);
    try {
      await operation();
      if (message) setStatus({ text: message });
    } catch (problem) {
      setStatus({ text: problem.message, error: true });
    } finally {
      setBusy(false);
      performing.current = false;
    }
  }

  return (
    <>
      <Heading title="Meu perfil" />
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: 16 }}>
        <Artwork item={banner} width="100%" height={122} radius={0} />
        <View style={{ padding: 18, paddingTop: 0 }}>
          <View style={{ marginTop: -29, alignSelf: 'flex-start', padding: 3, borderRadius: 40, backgroundColor: C.surface }}>
            <Artwork item={avatar} width={68} height={68} radius={34} />
          </View>
          <Text style={[styles.cardTitle, { marginTop: 10 }]}>{account.name}</Text>
          <Text style={styles.body}>{account.email}</Text>
          <Text style={[styles.cardTitle, { color: C.accent, marginTop: 12 }]}>{account.coins.toLocaleString('pt-BR')} moedas</Text>
          <Text style={styles.description}>Ganhe 10 moedas no primeiro acerto de cada desafio oficial por dia. A recompensa volta à meia-noite de Brasília.</Text>
        </View>
      </Card>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Loja de personalização</Text>
      <View style={styles.filterChoices}>
        <Chip text="Avatares" selected={kind === 'avatar'} onPress={() => { setKind('avatar'); setSelected(null); }} />
        <Chip text="Banners" selected={kind === 'banner'} onPress={() => { setKind('banner'); setSelected(null); }} />
        <Chip text="Meus itens" selected={onlyOwned} onPress={() => { setOnlyOwned(!onlyOwned); setSelected(null); }} />
      </View>
      {status && <Text accessibilityRole={status.error ? 'alert' : undefined} accessibilityLiveRegion="polite"
        style={status.error ? styles.fieldError : styles.body}>{status.text}</Text>}
      <View style={styles.cardList}>
        {items.map((item) => {
          const owned = account.owned.includes(item.id);
          const active = account[item.kind] === item.id;
          const confirming = selected === item.id;
          const price = item.price.toLocaleString('pt-BR');
          return (
            <Card key={item.id}>
              <View style={{ gap: 10 }}>
                <Artwork item={item} width={kind === 'banner' ? '100%' : 58} height={kind === 'banner' ? 122 : 58} radius={kind === 'banner' ? 10 : 29} />
                <Text style={styles.cardTitle}>{item.name}</Text>
                {item.rarity && <Text style={styles.body}>{item.rarity} · {price} moedas</Text>}
                {active ? <Text style={styles.body}>Em uso</Text> : owned ? (
                  <Button title="Equipar" accessibilityLabel={`Equipar ${item.name}`} disabled={busy} kind="secondary"
                    onPress={() => perform(() => request('equip', { itemId: item.id }), `${item.name} equipado.`)} />
                ) : confirming ? (
                  <>
                    <Button title={`Confirmar por ${price} moedas`} disabled={busy} onPress={() =>
                      perform(async () => { await request('buy', { itemId: item.id, quotedPrice: item.price }); setSelected(null); }, `${item.name} adicionado aos seus itens.`)} />
                    <Button title="Cancelar compra" kind="secondary" disabled={busy} onPress={() => setSelected(null)} />
                  </>
                ) : (
                  <Button title={`Comprar por ${price} moedas`} disabled={busy || account.coins < item.price}
                    accessibilityLabel={`Comprar ${item.name} por ${price} moedas`} onPress={() => setSelected(item.id)} />
                )}
              </View>
            </Card>
          );
        })}
      </View>
      <Button title="Sair da conta" kind="dangerOutline" disabled={busy} onPress={() => perform(logout)} />
    </>
  );
}
