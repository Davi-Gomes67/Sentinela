import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StatusBar, Text, TextInput, TouchableOpacity, useColorScheme, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { database, listCategories, listSimulations, randomSimulation, saveAnswer, stats, saveCategory, deleteCategory, saveSimulation, deleteSimulation } from './src/database';

import { palettes, createStyles, resolveTheme, nextThemePreference } from './src/theme';
import { readThemePreference, writeThemePreference } from './src/themePreference';
import { uiIcons } from './src/uiIcons';
import { AccountGate, ProfileScreen } from './src/AccountScreens';
import officialChallenges from './shared/challenges.json';

const ThemeContext = React.createContext(null);
const themes = {
 light: { C: palettes.light, styles: createStyles(palettes.light) },
 dark: { C: palettes.dark, styles: createStyles(palettes.dark) },
};
const useTheme = () => useContext(ThemeContext);
const levels=['','Fácil','Médio','Difícil'];
const blankSim={categoria_id:'',mensagem:'',tipo:'golpe',nivel:1,explicacao:''};

function Icon({name,color,size=20}) {
 return <Image source={uiIcons[name]} style={{width:size,height:size,tintColor:color,flexShrink:0}} resizeMode="contain" accessible={false} accessibilityElementsHidden importantForAccessibility="no"/>;
}

function Button({title,onPress,kind='primary',disabled=false,small=false,icon,accessibilityLabel}) {
 const { C, styles } = useTheme();
 const [focused,setFocused] = useState(false);
 const textColor = disabled ? C.disabledText : kind==='secondary' ? C.primaryText : kind==='amber' ? C.onAmber : kind==='danger' ? C.onDanger : kind==='dangerOutline' ? C.red : C.onPrimary;
 return <TouchableOpacity accessibilityRole="button" accessibilityLabel={accessibilityLabel||title} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} onFocus={event=>setFocused(visibleKeyboardFocus(event))} onBlur={()=>setFocused(false)} activeOpacity={0.85} style={[styles.button,kind==='secondary'&&styles.secondary,kind==='amber'&&styles.amber,kind==='danger'&&styles.danger,kind==='dangerOutline'&&styles.dangerOutline,small&&styles.small,disabled&&styles.disabled,focused&&!disabled&&(kind==='amber'?styles.focusAmber:(kind==='secondary'||kind==='dangerOutline')?styles.focus:styles.focusFilled)]}>
  <View style={styles.buttonContent}>{icon&&<Icon name={icon} color={textColor}/>}<Text style={[styles.buttonText,{color:textColor}]}>{title}</Text></View>
 </TouchableOpacity>;
}

function Card({children,style}) {
 const { styles } = useTheme();
 return <View style={[styles.card,style]}>{children}</View>;
}

function Heading({eyebrow,title,description}) {
 const { styles } = useTheme();
 return <View style={styles.headingGroup}>
  {eyebrow&&<Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>}
  <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
  {description&&<Text style={styles.description}>{description}</Text>}
 </View>;
}

function Chip({text,selected,onPress}) {
 const { C, styles } = useTheme();
 const [focused,setFocused] = useState(false);
 return <TouchableOpacity accessibilityRole="button" accessibilityLabel={text} accessibilityState={{selected}} onPress={onPress} onFocus={event=>setFocused(visibleKeyboardFocus(event))} onBlur={()=>setFocused(false)} activeOpacity={0.85} style={[styles.chip,selected&&styles.chipActive,focused&&(selected?styles.focusFilled:styles.focus)]}>
  <View style={styles.chipContent}>{selected&&<Icon name="check" color={C.onPrimary} size={15}/>}<Text style={[styles.chipText,selected&&{color:C.onPrimary}]}>{text}</Text></View>
 </TouchableOpacity>;
}

function Field({label,value,onChangeText,multiline=false,placeholder,invalid=false,helper,errorMessage,...inputProps}) {
 const { C, styles, themeMode } = useTheme();
 const [focused,setFocused] = useState(false);
 return <View style={styles.fieldGroup}>
  <Text style={styles.label}>{label}</Text>
  <TextInput {...inputProps} accessibilityLabel={label} accessibilityHint={invalid?'Campo obrigatório não preenchido':undefined} placeholder={placeholder} placeholderTextColor={C.muted} selectionColor={C.selection} keyboardAppearance={themeMode} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={[styles.input,multiline&&styles.multiline,invalid&&styles.inputError,focused&&!invalid&&styles.focus,focused&&invalid&&styles.inputErrorFocus]} multiline={multiline} value={value} onChangeText={onChangeText}/>
  {invalid&&errorMessage?<Text style={styles.fieldError}>{errorMessage}</Text>:helper?<Text style={styles.fieldHelp}>{helper}</Text>:null}
 </View>;
}

function ThemeToggle() {
 const { C, styles, preference, toggleTheme, themeMode } = useTheme();
 const [focused,setFocused] = useState(false);
 const labels = {system:'Auto',light:'Claro',dark:'Escuro'};
 const fullLabels = {system:'Automático',light:'Claro',dark:'Escuro'};
 const next = nextThemePreference(preference);
 return <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Tema: ${fullLabels[preference]}`} accessibilityHint={`Ativar tema ${fullLabels[next]}`} onPress={toggleTheme} onFocus={event=>setFocused(visibleKeyboardFocus(event))} onBlur={()=>setFocused(false)} activeOpacity={0.85} style={[styles.themeToggle,focused&&styles.themeFocus]}>
  <Icon name={preference==='system'?'auto':themeMode==='dark'?'moon':'sun'} color={C.headerTitle} size={19}/>
  <Text style={styles.themeToggleText}>Tema: {labels[preference]}</Text>
 </TouchableOpacity>;
}

function IconLabel({name,children,style,color,size=19}) {
 const { C,styles } = useTheme();
 return <View style={styles.iconLabel}><Icon name={name} color={color||C.heading} size={size}/><Text style={[style,styles.iconLabelText]}>{children}</Text></View>;
}

function FormModal({children,onClose}) {
 const {styles} = useTheme();
 return <Modal transparent visible onRequestClose={onClose} animationType="none" statusBarTranslucent={false}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={styles.modalRoot}>
   <View style={styles.overlay}>
    <ScrollView style={styles.modalFrame} contentContainerStyle={styles.modal} keyboardShouldPersistTaps="handled" accessibilityViewIsModal>
     {children}
    </ScrollView>
   </View>
  </KeyboardAvoidingView>
 </Modal>;
}

function visibleKeyboardFocus(event) {
 if (Platform.OS !== 'web') return true;
 const target = event?.target;
 try { return typeof target?.matches === 'function' ? target.matches(':focus-visible') : true; } catch { return true; }
}

function NavItem({ico,label,selected,onPress}) {
 const { C, styles } = useTheme();
 const [focused,setFocused] = useState(false);
 const color = selected ? C.primaryText : C.muted;
 return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}} onPress={onPress} onFocus={event=>setFocused(visibleKeyboardFocus(event))} onBlur={()=>setFocused(false)} activeOpacity={0.85} style={[styles.navItem,selected&&styles.navActive,focused&&styles.focus]}>
  <Icon name={ico} color={color} size={22}/>
  <Text style={[styles.navLabel,{color},selected&&styles.navLabelActive]}>{label}</Text>
  <View accessible={false} style={[styles.navIndicator,selected&&styles.navIndicatorActive]}/>
 </TouchableOpacity>;
}

const accountUI = { Button, Card, Chip, Field, Heading };

function AppInner({ account, request, logout }){
 const theme = useTheme();
 const { C, styles, themeMode } = theme;
 const {width,fontScale} = useWindowDimensions();
 const compactHeader = width < 390 || fontScale >= 1.3;
 const wideLayout = width >= 860 && fontScale < 1.3;
 const scrollRef = useRef(null);
 const savingAnswer = useRef(false);
 const bar = <StatusBar barStyle={themeMode==='dark'?'light-content':'dark-content'} backgroundColor={C.bg}/>;
 const [screen,setScreen]=useState('inicio'),[ready,setReady]=useState(false),[error,setError]=useState(''),[categories,setCategories]=useState([]),[items,setItems]=useState([]),[summary,setSummary]=useState(null),[current,setCurrent]=useState(null),[result,setResult]=useState(null),[filterCategory,setFilterCategory]=useState(null),[filterLevel,setFilterLevel]=useState(null),[mode,setMode]=useState(null),[editingCat,setEditingCat]=useState({nome:'',descricao:''}),[editingSim,setEditingSim]=useState({...blankSim}),[busy,setBusy]=useState(false);

 // Cada etapa começa no topo, sem perder o progresso ou os filtros.
 useEffect(()=>{scrollRef.current?.scrollTo({y:0,animated:false});},[screen,current?.id]);

 const [simulationSubmitted, setSimulationSubmitted] = useState(false);
 const simulationErrors = [
  !editingSim.categoria_id && 'Selecione uma categoria.',
  !editingSim.mensagem.trim() && 'Informe a mensagem fictícia.',
  !editingSim.explicacao.trim() && 'Informe a explicação e as dicas de proteção.',
 ].filter(Boolean);

 const openSimulationForm = (simulation) => {
  setEditingSim(simulation);
  setSimulationSubmitted(false);
  setMode('simulacao');
 };

 const submitSimulation = () => {
  setSimulationSubmitted(true);
  if (simulationErrors.length) return;
  return perform(() => saveSimulation(editingSim));
 };

 const filteredItems = items.filter(i=>(filterCategory===null||i.categoria_id===filterCategory)&&(filterLevel===null||i.nivel===filterLevel));
 const filtersActive = filterCategory!==null||filterLevel!==null;
 const clearFilters = ()=>{setFilterCategory(null);setFilterLevel(null);};

 const refresh=useCallback(async()=>{const [c,i,s]=await Promise.all([listCategories(),listSimulations(),stats(account.id)]);setCategories(c);setItems(i);setSummary(s)},[account.id]);
 const prepareGame = useCallback(async () => {
  setError('');
  try { await database(); await refresh(); setReady(true); }
  catch (problem) { setError(String(problem)); }
 }, [refresh]);
 useEffect(() => { prepareGame(); }, [prepareGame]);

 const go = async (next) => {
  setMode(null);
  setScreen(next);
  if (next === 'perfil') await request('profile').catch(() => {});
 };

 const start=async(category=null,level=null)=>{try{const row=await randomSimulation(category,level);if(!row){Alert.alert('Sem simulações','Cadastre uma simulação com esse filtro em Conteúdo.');return}setCurrent(row);setResult(null);setScreen('simulacao')}catch(e){Alert.alert('Erro',String(e))}};

 const answer = async (choice) => {
  if (savingAnswer.current || !current) return;
  savingAnswer.current = true;
  setBusy(true);
  try {
   const correct = choice === current.tipo;
   const pts = await saveAnswer(current.id, correct, account.id);
   setResult({correct,pts,choice});
   await refresh();
   setScreen('resultado');
   const challengeId = officialChallenges.findIndex((row) => row[1] === current.mensagem && row[2] === current.tipo);
   if (correct && challengeId !== -1) {
    request('reward', {challengeId, answer: choice}).then(({earned}) => {
     if (earned) {
      setResult((previous) => previous?.choice === choice ? {...previous, earned} : previous);
      return request('profile');
     }
    }).catch(() => {});
   }
  } catch (problem) {
   Alert.alert('Não foi possível registrar', String(problem));
  } finally {
   savingAnswer.current = false;
   setBusy(false);
  }
 };
 const perform=async(fn)=>{try{setBusy(true);await fn();await refresh();setMode(null)}catch(e){Alert.alert('Não foi possível salvar',String(e))}finally{setBusy(false)}};

 const confirmDelete=(name,fn)=>Alert.alert('Confirmar exclusão',`Excluir ${name}? Os registros relacionados também serão apagados.`,[{text:'Cancelar',style:'cancel'},{text:'Excluir',style:'destructive',onPress:()=>perform(fn)}]);



 return <SafeAreaView style={styles.root}>
 {bar}

 <View style={styles.top}>
 <View style={[styles.topInner,compactHeader&&styles.topCompact]}>
  <View style={styles.brandMark}>
   <Image
    source={require('./assets/icon.png')}
    style={styles.brandImage}
    resizeMode="contain"
    accessible={false}
   />
  </View>
  <View style={[styles.brandCopy,compactHeader&&styles.brandCopyCompact]}>
   <Text style={styles.brand}>SENTINELA</Text>
   <Text style={styles.brandSub}>Treine seu olhar contra golpes digitais</Text>
  </View>
  <View style={compactHeader&&styles.themeCompact}>
   <ThemeToggle/>
  </View>
 </View>
 </View>

 <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}>
 <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content,width<360&&styles.contentCompact]} scrollEnabled={!mode} accessibilityElementsHidden={!!mode} importantForAccessibility={mode?'no-hide-descendants':'auto'}>

 {screen==='perfil' && <ProfileScreen account={account} request={request} logout={logout} theme={theme} ui={accountUI}/>}
 {screen!=='perfil' && error && <Card>
  <Heading title="Não foi possível abrir o banco de simulações" />
  <Text style={styles.body}>{error}</Text>
  <Button title="Tentar novamente" onPress={prepareGame}/>
 </Card>}
 {screen!=='perfil' && !ready && !error && <ActivityIndicator color={C.primaryText} accessibilityLabel="Preparando o Sentinela" />}

 {ready&&screen==='inicio'&&<>
 <Heading eyebrow="Sua central de segurança" title="Aprenda a identificar golpes" description="Analise mensagens fictícias, descubra os sinais de alerta e evolua a cada resposta."/>
 <View style={[styles.homeLayout,wideLayout&&styles.homeWide]}>
 <View style={[styles.homeColumn,wideLayout&&styles.homeColumnWide]}>
 <Card style={styles.progressCard}>
 <Text style={styles.lightLabel}>SEU PROGRESSO</Text>
 <View style={styles.between}>
 <Text style={styles.bigLight}>Nível {summary.nivel}</Text>
 <Text style={styles.pointsLight}>{summary.pontos} pts</Text>
 </View>
 <View accessible accessibilityRole="progressbar" accessibilityLabel="Progresso para o próximo nível" accessibilityValue={{min:0,max:100,now:summary.progresso}} style={styles.progressOuter}><View style={[styles.progressInner,{width:`${summary.progresso}%`}]}/></View>
 <Text style={styles.progressNote}>{100-summary.progresso} pontos para o próximo nível</Text>
 </Card>
 <Button title="Iniciar simulação" icon="arrow" onPress={()=>start()}/>
 </View>
 <Card style={[styles.recommendationCard,wideLayout&&styles.homeColumnWide]}>
 <IconLabel name="bolt" style={styles.eyebrow} color={C.accent}>DESAFIO RECOMENDADO</IconLabel>
 <Text style={styles.cardTitle}>{summary.recomendada?summary.recomendada.nome:'Comece seu treinamento'}</Text>
 <Text style={styles.description}>{summary.recomendada?`Você errou ${summary.recomendada.erros} ${summary.recomendada.erros===1?'vez':'vezes'} nessa categoria. Que tal praticar?`:'Responda às simulações para receber recomendações personalizadas.'}</Text>
 <View style={styles.recommendationAction}><Button title="Treinar agora" kind="amber" small onPress={()=>start(summary.recomendada?.id??null)}/></View>
 </Card>
 </View>
 <View style={styles.two}>
 <View style={styles.half}><Button title="Desempenho" icon="chart" kind="secondary" onPress={()=>go('desempenho')}/></View>
 <View style={styles.half}><Button title="Conteúdo" icon="book" kind="secondary" onPress={()=>go('conteudo')}/></View>
 </View>
 <Text style={styles.footnote}>Todas as mensagens e endereços são fictícios. O treino usa o banco local. A conta e a loja precisam de conexão.</Text>
 </>}

 {screen==='simulacao'&&current&&<>
 <Heading eyebrow={`Categoria: ${current.categoria}`} title="Essa mensagem é confiável?" description={`Dificuldade: ${levels[current.nivel]} · Leia com atenção antes de escolher.`}/>
 <Card>
 <IconLabel name="mail" style={styles.eyebrow} color={C.accent}>MENSAGEM RECEBIDA (SIMULAÇÃO)</IconLabel>
 <View style={styles.message}><Text style={styles.messageText}>{current.mensagem}</Text></View>
 <Text style={styles.description}>Observe os links, o pedido de informações e a urgência da mensagem.</Text>
 </Card>
 <View style={{height:12}}/>
 <Button title="Suspeita de golpe" icon="flag" kind="danger" disabled={busy} onPress={()=>answer('golpe')}/>
 <View style={{height:10}}/>
 <Button title="Parece legítima" icon="check" disabled={busy} onPress={()=>answer('legitima')}/>
 <View style={{height:10}}/>
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 {screen==='resultado'&&current&&result&&<>
 <Heading eyebrow="Análise concluída" title={result.correct?'Boa! Você acertou.':'Quase! Vamos aprender.'} description="Entender o motivo é mais importante que acertar por sorte."/>
 <Card style={{borderColor:result.correct?C.successBorder:C.errorBorder,backgroundColor:result.correct?C.successBg:C.errorBg}}>
 <IconLabel name={result.correct?"check":"alert"} color={result.correct?C.green:C.red} style={[styles.resultBig,{color:result.correct?C.green:C.red}]} size={24}>{result.correct?'Resposta correta':'Resposta incorreta'}</IconLabel>
 <Text style={styles.cardTitle}>{result.correct?`+${result.pts} pontos`:`${result.pts} pontos`}</Text>
 {result.earned>0 && <Text style={styles.body}>+{result.earned} moedas</Text>}
 <Text style={styles.description}>A classificação correta era: <Text style={{fontWeight:'800'}}>{current.tipo==='golpe'?'Suspeita de golpe':'Legítima'}</Text>.</Text>
 </Card>
 <Card style={{marginTop:14}}>
 <IconLabel name="search" style={styles.cardTitle}>Sinais de alerta e explicação</IconLabel>
 <Text style={styles.body}>{current.explicacao}</Text>
 </Card>
 <Card style={{marginTop:14}}>
 <IconLabel name="shield" style={styles.cardTitle}>Como se proteger</IconLabel>
 <Text style={styles.body}>Não compartilhe senhas, tokens ou códigos. Verifique mensagens nos aplicativos e canais oficiais, sem seguir links inesperados.</Text>
 </Card>
 <View style={{height:16}}/>
 <Button title="Próxima simulação" icon="arrow" onPress={()=>start()}/>
 <View style={{height:10}}/>
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 {ready&&screen==='desempenho'&&<>
 <Heading eyebrow="Seu aprendizado" title="Desempenho" description="Veja onde você foi bem e quais golpes merecem mais atenção."/>
 <View style={styles.two}>
 <Card style={styles.half}>
 <IconLabel name="check" style={styles.metricLabel} color={C.green}>Acertos</IconLabel>
 <Text style={[styles.metric,{color:C.green}]}>{summary.acertos}</Text>
 </Card>
 <Card style={styles.half}>
 <IconLabel name="alert" style={styles.metricLabel} color={C.red}>Erros</IconLabel>
 <Text style={[styles.metric,{color:C.red}]}>{summary.total-summary.acertos}</Text>
 </Card>
 </View>
 <Card style={{marginTop:14}}>
 <Text style={styles.cardTitle}>Resultado geral</Text>
 <Text style={styles.body}>{summary.total?Math.round(summary.acertos/summary.total*100):0}% de acerto em {summary.total} {summary.total === 1 ? 'tentativa' : 'tentativas'} · {summary.pontos} pontos.</Text>
 <View accessible accessibilityRole="progressbar" accessibilityLabel="Percentual geral de acertos" accessibilityValue={{min:0,max:100,now:summary.total?Math.round(summary.acertos/summary.total*100):0}} style={[styles.progressOuter,styles.overviewTrack]}>
  <View style={[styles.progressInner,{backgroundColor:C.green,width:`${summary.total?Math.round(summary.acertos/summary.total*100):0}%`}]}/>
 </View>
 </Card>
 {summary.total===0&&<Card style={styles.emptyCard}><IconLabel name="chart" style={styles.cardTitle}>Seu progresso começa aqui</IconLabel><Text style={styles.description}>Responda à primeira simulação para acompanhar seus resultados.</Text><Button title="Iniciar simulação" kind="secondary" onPress={()=>start()}/></Card>}
 <Text accessibilityRole="header" style={styles.sectionTitle}>Erros por categoria</Text>
 {summary.categories.length===0&&<Card style={styles.emptyCard}><Text style={styles.body}>Nenhuma categoria disponível no momento.</Text></Card>}
 <View style={[styles.cardList,wideLayout&&styles.cardListWide]}>
 {summary.categories.map(c=><Card key={c.id} style={wideLayout&&styles.listCardWide}>
 <View style={styles.between}>
 <Text style={[styles.body,{flex:1,fontWeight:'700'}]}>{c.nome}</Text>
 <Text style={{fontWeight:'800',color:C.accent}}>{c.erros} {c.erros === 1 ? 'erro' : 'erros'}</Text>
 </View>
 <View accessible accessibilityRole="progressbar" accessibilityLabel={`Percentual de erros em ${c.nome}`} accessibilityValue={{min:0,max:100,now:c.tentativas?Math.round(c.erros/c.tentativas*100):0}} style={[styles.progressOuter,{backgroundColor:C.categoryTrack,marginVertical:10}]}>
 <View style={[styles.progressInner,{backgroundColor:C.categoryFill,width:`${c.tentativas?Math.round(c.erros/c.tentativas*100):0}%`}]}/>
 </View>
 <Text style={styles.description}>{c.acertos} acertos · {c.tentativas} respostas</Text>
 <View style={styles.cardActions}><Button title="Treinar esta categoria" accessibilityLabel={`Treinar ${c.nome}`} kind="secondary" small onPress={()=>start(c.id)}/></View>
 </Card>)}
 </View>
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 {ready&&screen==='conteudo'&&<>
 <Heading eyebrow="Biblioteca de treinamento" title="Conteúdo" description="Filtre, cadastre, edite e exclua categorias e simulações de forma local."/>
 <Card style={styles.filterCard}>
 <Text accessibilityRole="header" style={styles.cardTitle}>Filtros</Text>
 <Text style={styles.label}>Filtrar categoria</Text>
 <View style={styles.filterChoices}>
 <Chip text="Todas" selected={filterCategory===null} onPress={()=>setFilterCategory(null)}/>
 {categories.map(c=><Chip key={c.id} text={c.nome} selected={filterCategory===c.id} onPress={()=>setFilterCategory(c.id)}/>)}
 </View>
 <Text style={styles.label}>Filtrar dificuldade</Text>
 <View style={styles.filterChoicesLast}>
 {[null,1,2,3].map(l=><Chip key={String(l)} text={l===null?'Todas':levels[l]} selected={filterLevel===l} onPress={()=>setFilterLevel(l)}/>)}
 </View>
 {filtersActive&&<Button title="Limpar filtros" kind="secondary" small onPress={clearFilters}/>}
 </Card>
 <View style={styles.two}>
 <View style={styles.half}><Button title="+ Categoria" kind="secondary" small onPress={()=>{setEditingCat({nome:'',descricao:''});setMode('categoria')}}/></View>
 <View style={styles.half}><Button title="+ Simulação" small onPress={()=>openSimulationForm({...blankSim,categoria_id:String(categories[0]?.id||'')})}/></View>
 </View>
 <Text accessibilityRole="header" style={styles.sectionTitle}>Categorias ({categories.length})</Text>
 {categories.length===0&&<Card style={styles.emptyCard}><IconLabel name="book" style={styles.cardTitle}>Nenhuma categoria cadastrada</IconLabel><Text style={styles.description}>Use o botão + Categoria para começar.</Text></Card>}
 <View style={[styles.cardList,wideLayout&&styles.cardListWide]}>
 {categories.map(c=><Card key={c.id} style={wideLayout&&styles.listCardWide}>
 <Text style={styles.cardTitle}>{c.nome}</Text>
 <Text style={styles.description}>{c.descricao||'Sem descrição.'}</Text>
 <View style={[styles.two,styles.cardActions]}>
 <View style={styles.half}><Button title="Editar" accessibilityLabel={`Editar categoria ${c.nome}`} kind="secondary" small onPress={()=>{setEditingCat({...c});setMode('categoria')}}/></View>
 <View style={styles.half}><Button title="Excluir" accessibilityLabel={`Excluir categoria ${c.nome}`} kind="dangerOutline" small onPress={()=>confirmDelete(`a categoria “${c.nome}”`,()=>deleteCategory(c.id))}/></View>
 </View>
 </Card>)}
 </View>
 <Text accessibilityRole="header" style={styles.sectionTitle}>Simulações ({filteredItems.length})</Text>
 {filteredItems.length===0&&<Card style={styles.emptyCard}><IconLabel name="search" style={styles.cardTitle}>{filtersActive?'Nenhum resultado encontrado':'Nenhuma simulação cadastrada'}</IconLabel><Text style={styles.description}>{filtersActive?'Experimente outros filtros ou limpe a seleção para ver todas as simulações.':'Use o botão + Simulação para adicionar conteúdo.'}</Text>{filtersActive&&<Button title="Limpar filtros" kind="secondary" small onPress={clearFilters}/>}</Card>}
 <View style={[styles.cardList,wideLayout&&styles.cardListWide]}>
 {filteredItems.map(i=><Card key={i.id} style={wideLayout&&styles.listCardWide}>
 <Text style={styles.eyebrow}>{i.categoria} · {levels[i.nivel]} · {i.tipo==='golpe'?'GOLPE':'LEGÍTIMA'}</Text>
 <Text style={styles.body}>{i.mensagem}</Text>
 <View style={[styles.two,styles.cardActions]}>
 <View style={styles.half}><Button title="Editar" accessibilityLabel={`Editar simulação de ${i.categoria}`} kind="secondary" small onPress={()=>openSimulationForm({...i,categoria_id:String(i.categoria_id)})}/></View>
 <View style={styles.half}><Button title="Excluir" accessibilityLabel={`Excluir simulação de ${i.categoria}`} kind="dangerOutline" small onPress={()=>confirmDelete('esta simulação',()=>deleteSimulation(i.id))}/></View>
 </View>
 </Card>)}
 </View>
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 </ScrollView>

 {ready&&screen==='conteudo'&&mode==='categoria'&&<FormModal onClose={()=>setMode(null)}>
 <Text accessibilityRole="header" style={styles.modalTitle}>{editingCat.id?'Editar':'Nova'} categoria</Text>
 <Text style={styles.formHint}>Os campos com * são obrigatórios.</Text>
 <Field label="Nome *" helper={!editingCat.nome.trim()?"Preencha o nome para habilitar o botão Salvar.":undefined} placeholder="Ex.: Falsa entrega" value={editingCat.nome} onChangeText={v=>setEditingCat(p=>({...p,nome:v}))}/>
 <Field label="Descrição" placeholder="Descreva a categoria" value={editingCat.descricao} onChangeText={v=>setEditingCat(p=>({...p,descricao:v}))} multiline/>
 <Button title="Salvar categoria" disabled={busy||!editingCat.nome.trim()} onPress={()=>perform(()=>saveCategory(editingCat))}/>
 <Button title="Cancelar" kind="secondary" onPress={()=>setMode(null)}/>
 </FormModal>}

 {ready&&screen==='conteudo'&&mode==='simulacao'&&<FormModal onClose={()=>setMode(null)}>
 <Text accessibilityRole="header" style={styles.modalTitle}>{editingSim.id?'Editar':'Nova'} simulação</Text>
 <Text style={styles.formHint}>Os campos com * são obrigatórios.</Text>
 <Text style={styles.label}>Categoria *</Text>
 <View style={[styles.formChoices,simulationSubmitted&&!editingSim.categoria_id&&styles.choiceError]}>
 {categories.map(c=><Chip key={c.id} text={c.nome} selected={String(editingSim.categoria_id)===String(c.id)} onPress={()=>setEditingSim(p=>({...p,categoria_id:String(c.id)}))}/>)}
 </View>
 {categories.length===0&&<Text style={styles.fieldHelp}>Crie uma categoria em Conteúdo antes de cadastrar uma simulação.</Text>}
 {simulationSubmitted&&!editingSim.categoria_id&&<Text style={styles.fieldError}>Selecione uma categoria.</Text>}
 <Field label="Mensagem fictícia *" errorMessage="Informe a mensagem fictícia." invalid={simulationSubmitted&&!editingSim.mensagem.trim()} placeholder="Digite a mensagem simulada" value={editingSim.mensagem} onChangeText={v=>setEditingSim(p=>({...p,mensagem:v}))} multiline/>
 <Text style={styles.label}>Classificação</Text>
 <View style={styles.formChoices}>
 <Chip text="Golpe" selected={editingSim.tipo==='golpe'} onPress={()=>setEditingSim(p=>({...p,tipo:'golpe'}))}/>
 <Chip text="Legítima" selected={editingSim.tipo==='legitima'} onPress={()=>setEditingSim(p=>({...p,tipo:'legitima'}))}/>
 </View>
 <Text style={styles.label}>Dificuldade</Text>
 <View style={styles.formChoices}>
 {[1,2,3].map(l=><Chip key={l} text={levels[l]} selected={editingSim.nivel===l} onPress={()=>setEditingSim(p=>({...p,nivel:l}))}/>)}
 </View>
 <Field label="Explicação e dicas de proteção *" errorMessage="Informe a explicação e as dicas de proteção." invalid={simulationSubmitted&&!editingSim.explicacao.trim()} placeholder="Explique a classificação e como se proteger" value={editingSim.explicacao} onChangeText={v=>setEditingSim(p=>({...p,explicacao:v}))} multiline/>

 {simulationSubmitted && simulationErrors.length > 0 && (
  <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorText}>
   {simulationErrors.join(' ')}
  </Text>
 )}

 <Button title="Salvar simulação" disabled={busy} onPress={submitSimulation}/>
 <Button title="Cancelar" kind="secondary" onPress={()=>setMode(null)}/>
 </FormModal>}

 </KeyboardAvoidingView>

 <View style={styles.nav}>
  <View style={styles.navInner}>
   {[['inicio','home','Início'],['desempenho','chart','Desempenho'],['conteudo','book','Conteúdo'],['perfil','shield','Perfil']].map(([key,ico,label])=><NavItem key={key} ico={ico} label={label} selected={screen===key||(key==='inicio'&&(screen==='simulacao'||screen==='resultado'))} onPress={()=>go(key)}/>)}
  </View>
 </View>
 </SafeAreaView>
}

export default function App(){
 const systemScheme = useColorScheme();
 const [preference,setPreference] = useState('system');
 const preferenceRef = useRef('system');
 const changedRef = useRef(false);
 const pendingWrite = useRef(Promise.resolve());
 useEffect(()=>{
  let active=true;
  readThemePreference().then(value=>{
   if(active&&!changedRef.current&&['system','light','dark'].includes(value)){
    preferenceRef.current=value;
    setPreference(value);
   }
  });
  return ()=>{active=false;};
 },[]);
 const themeMode=resolveTheme(preference,systemScheme);
 const toggleTheme=useCallback(()=>{
  const current=preferenceRef.current;
  const next=nextThemePreference(current);
  changedRef.current=true;
  preferenceRef.current=next;
  setPreference(next);
  // Serializa gravações para que toques rápidos não restaurem um tema antigo.
  pendingWrite.current=pendingWrite.current.then(()=>writeThemePreference(next)).catch(()=>{});
 },[]);
 const theme={...themes[themeMode],preference,themeMode,toggleTheme};
 return <SafeAreaProvider><ThemeContext.Provider value={theme}><AccountGate theme={theme} ui={accountUI}>{(session) => <AppInner key={session.account.id} {...session}/>}</AccountGate></ThemeContext.Provider></SafeAreaProvider>;
}
