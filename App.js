import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { database, listCategories, listSimulations, randomSimulation, saveAnswer, stats, saveCategory, deleteCategory, saveSimulation, deleteSimulation } from './src/database';

const C={navy:'#1E3A8A',dark:'#122451',amber:'#F59E0B',ink:'#152238',muted:'#68778C',bg:'#F4F7FC',line:'#DAE3F0',white:'#FFFFFF',green:'#0F9D69',red:'#D94343'};
const levels=['','Fácil','Médio','Difícil'];
const blankSim={categoria_id:'',mensagem:'',tipo:'golpe',nivel:1,explicacao:''};

function Button({title,onPress,kind='primary',disabled=false,small=false}){return <TouchableOpacity disabled={disabled} onPress={onPress} activeOpacity={0.8} style={[styles.button,kind==='secondary'&&styles.secondary,kind==='amber'&&styles.amber,kind==='danger'&&styles.danger,small&&styles.small,disabled&&{opacity:.5}]}><Text style={[styles.buttonText,kind==='secondary'&&{color:C.navy},kind==='amber'&&{color:C.dark}]}>{title}</Text></TouchableOpacity>}

function Card({children,style}){return <View style={[styles.card,style]}>{children}</View>}

function Heading({eyebrow,title,description}){return <View style={{marginBottom:20}}>{eyebrow&&<Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>}<Text style={styles.heading}>{title}</Text>{description&&<Text style={styles.description}>{description}</Text>}</View>}

function Chip({text,selected,onPress}){return <TouchableOpacity onPress={onPress} style={[styles.chip,selected&&styles.chipActive]}><Text style={[styles.chipText,selected&&{color:C.white}]}>{text}</Text></TouchableOpacity>}

function Field({label,value,onChangeText,multiline=false,placeholder}){return <View style={{marginBottom:12}}><Text style={styles.label}>{label}</Text><TextInput placeholder={placeholder} placeholderTextColor={'#8996A7'} style={[styles.input,multiline&&{minHeight:100,textAlignVertical:'top'}]} multiline={multiline} value={value} onChangeText={onChangeText}/></View>}

function AppInner(){
 const [screen,setScreen]=useState('inicio'),[ready,setReady]=useState(false),[error,setError]=useState(''),[categories,setCategories]=useState([]),[items,setItems]=useState([]),[summary,setSummary]=useState(null),[current,setCurrent]=useState(null),[result,setResult]=useState(null),[filterCategory,setFilterCategory]=useState(null),[filterLevel,setFilterLevel]=useState(null),[mode,setMode]=useState(null),[editingCat,setEditingCat]=useState({nome:'',descricao:''}),[editingSim,setEditingSim]=useState({...blankSim}),[busy,setBusy]=useState(false);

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

 const refresh=useCallback(async()=>{const [c,i,s]=await Promise.all([listCategories(),listSimulations(),stats()]);setCategories(c);setItems(i);setSummary(s)},[]);
 useEffect(()=>{(async()=>{try{await database();await refresh();setReady(true)}catch(e){setError(String(e))}})()},[refresh]);

 const go=async (s)=>{setMode(null);await refresh();setScreen(s)};

 const start=async(category=null,level=null)=>{try{const row=await randomSimulation(category,level);if(!row){Alert.alert('Sem simulações','Cadastre uma simulação com esse filtro em Conteúdo.');return}setCurrent(row);setResult(null);setScreen('simulacao')}catch(e){Alert.alert('Erro',String(e))}};

 const answer=async(choice)=>{if(busy||!current)return;setBusy(true);try{const correct=(choice===current.tipo);const pts=await saveAnswer(current.id,correct);setResult({correct,pts,choice});await refresh();setScreen('resultado')}catch(e){Alert.alert('Não foi possível registrar',String(e))}finally{setBusy(false)}};

 const perform=async(fn)=>{try{setBusy(true);await fn();await refresh();setMode(null)}catch(e){Alert.alert('Não foi possível salvar',String(e))}finally{setBusy(false)}};

 const confirmDelete=(name,fn)=>Alert.alert('Confirmar exclusão',`Excluir ${name}? Os registros relacionados também serão apagados.`,[{text:'Cancelar',style:'cancel'},{text:'Excluir',style:'destructive',onPress:()=>perform(fn)}]);

 if(error)return <SafeAreaView style={styles.root}><View style={styles.center}><Text style={styles.heading}>Erro ao abrir banco de dados</Text><Text>{error}</Text></View></SafeAreaView>;

 if(!ready)return <SafeAreaView style={styles.root}><View style={styles.center}><ActivityIndicator size="large" color={C.navy}/><Text style={styles.description}>Preparando o Sentinela...</Text></View></SafeAreaView>;

 return <SafeAreaView style={styles.root}>
 <StatusBar barStyle="light-content" backgroundColor={C.dark}/>

 <View style={styles.top}>
  <View style={styles.brandMark}>
   <Image
    source={require('./assets/icon.png')}
    style={{width:42,height:42,borderRadius:14}}
    resizeMode="contain"
    accessible={false}
   />
  </View>
  <View style={{flex:1}}>
   <Text style={styles.brand}>SENTINELA</Text>
   <Text style={styles.brandSub}>Treine seu olhar contra golpes digitais</Text>
  </View>
  <Text style={{color:'#B8C9FF',fontSize:11}}>EQUIPE 03</Text>
 </View>

 <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}>
 <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>

 {screen==='inicio'&&<>
 <Heading eyebrow="Sua central de segurança" title="Aprenda a identificar golpes" description="Analise mensagens fictícias, descubra os sinais de alerta e evolua a cada resposta."/>
 <Card style={{backgroundColor:C.navy}}>
 <Text style={styles.lightLabel}>SEU PROGRESSO</Text>
 <View style={styles.between}>
 <Text style={styles.bigLight}>Nível {summary.nivel}</Text>
 <Text style={styles.bigLight}>{summary.pontos} pts</Text>
 </View>
 <View style={styles.progressOuter}><View style={[styles.progressInner,{width:`${summary.progresso}%`}]}/></View>
 <Text style={{color:'#D8E3FF',marginTop:10}}>{100-summary.progresso} pontos para o próximo nível</Text>
 </Card>
 <View style={{height:14}}/>
 <Button title="Iniciar simulação  →" onPress={()=>start()}/>
 <Card style={{marginTop:16,borderColor:'#F9D58D',backgroundColor:'#FFF9EA'}}>
 <Text style={styles.eyebrow}>⚡ DESAFIO RECOMENDADO</Text>
 <Text style={styles.cardTitle}>{summary.recomendada?summary.recomendada.nome:'Comece seu treinamento'}</Text>
 <Text style={styles.description}>{summary.recomendada?`Você errou ${summary.recomendada.erros} vez(es) nessa categoria. Que tal praticar?`:'Responda às simulações para receber recomendações personalizadas.'}</Text>
 <Button title="Treinar agora" kind="amber" small onPress={()=>start(summary.recomendada?.id??null)}/>
 </Card>
 <View style={styles.two}>
 <View style={{flex:1}}><Button title="📊 Desempenho" kind="secondary" onPress={()=>go('desempenho')}/></View>
 <View style={{flex:1}}><Button title="📚 Conteúdo" kind="secondary" onPress={()=>go('conteudo')}/></View>
 </View>
 <Text style={styles.footnote}>Todas as mensagens e endereços são fictícios. O app funciona offline, sem conta ou coleta de dados pessoais.</Text>
 </>}

 {screen==='simulacao'&&current&&<>
 <Heading eyebrow={`Categoria: ${current.categoria}`} title="Essa mensagem é confiável?" description={`Dificuldade: ${levels[current.nivel]} · Leia com atenção antes de escolher.`}/>
 <Card>
 <Text style={styles.eyebrow}>📩 MENSAGEM RECEBIDA (SIMULAÇÃO)</Text>
 <View style={styles.message}><Text style={styles.messageText}>{current.mensagem}</Text></View>
 <Text style={styles.description}>Observe os links, o pedido de informações e a urgência da mensagem.</Text>
 </Card>
 <View style={{height:12}}/>
 <Button title="🚩 Suspeita de golpe" kind="danger" disabled={busy} onPress={()=>answer('golpe')}/>
 <View style={{height:10}}/>
 <Button title="✓ Parece legítima" disabled={busy} onPress={()=>answer('legitima')}/>
 <View style={{height:10}}/>
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 {screen==='resultado'&&current&&result&&<>
 <Heading eyebrow="Análise concluída" title={result.correct?'Boa! Você acertou.':'Quase! Vamos aprender.'} description="Entender o motivo é mais importante que acertar por sorte."/>
 <Card style={{borderColor:result.correct?'#B7E7D4':'#FFD1D1',backgroundColor:result.correct?'#EEFFF7':'#FFF4F4'}}>
 <Text style={[styles.resultBig,{color:result.correct?C.green:C.red}]}>{result.correct?'✓ Resposta correta':'! Resposta incorreta'}</Text>
 <Text style={styles.cardTitle}>{result.correct?`+${result.pts} pontos`:`${result.pts} pontos`}</Text>
 <Text style={styles.description}>A classificação correta era: <Text style={{fontWeight:'800'}}>{current.tipo==='golpe'?'Suspeita de golpe':'Legítima'}</Text>.</Text>
 </Card>
 <Card style={{marginTop:14}}>
 <Text style={styles.cardTitle}>🔎 Sinais de alerta e explicação</Text>
 <Text style={styles.body}>{current.explicacao}</Text>
 </Card>
 <Card style={{marginTop:14}}>
 <Text style={styles.cardTitle}>🧠 Como se proteger</Text>
 <Text style={styles.body}>Não compartilhe senhas, tokens ou códigos. Verifique mensagens nos aplicativos e canais oficiais, sem seguir links inesperados.</Text>
 </Card>
 <View style={{height:16}}/>
 <Button title="Próxima simulação  →" onPress={()=>start()}/>
 <View style={{height:10}}/>
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 {screen==='desempenho'&&<>
 <Heading eyebrow="Seu aprendizado" title="Desempenho" description="Veja onde você foi bem e quais golpes merecem mais atenção."/>
 <View style={styles.two}>
 <Card style={{flex:1}}>
 <Text style={styles.eyebrow}>ACERTOS</Text>
 <Text style={[styles.metric,{color:C.green}]}>{summary.acertos}</Text>
 </Card>
 <Card style={{flex:1}}>
 <Text style={styles.eyebrow}>ERROS</Text>
 <Text style={[styles.metric,{color:C.red}]}>{summary.total-summary.acertos}</Text>
 </Card>
 </View>
 <Card style={{marginTop:14}}>
 <Text style={styles.cardTitle}>Resultado geral</Text>
 <Text style={styles.body}>{summary.total?Math.round(summary.acertos/summary.total*100):0}% de acerto em {summary.total} {summary.total === 1 ? 'tentativa' : 'tentativas'} · {summary.pontos} pontos.</Text>
 </Card>
 <Text style={[styles.cardTitle,{marginTop:22,marginBottom:12}]}>Erros por categoria</Text>
 {summary.categories.map(c=><Card key={c.id} style={{marginBottom:10}}>
 <View style={styles.between}>
 <Text style={[styles.body,{flex:1,fontWeight:'700'}]}>{c.nome}</Text>
 <Text style={{fontWeight:'800',color:C.amber}}>{c.erros} {c.erros === 1 ? 'erro' : 'erros'}</Text>
 </View>
 <View style={[styles.progressOuter,{backgroundColor:'#E6EBF2',marginVertical:10}]}>
 <View style={[styles.progressInner,{backgroundColor:C.amber,width:`${c.tentativas?Math.round(c.erros/c.tentativas*100):0}%`}]}/>
 </View>
 <Text style={styles.description}>{c.acertos} acertos · {c.tentativas} respostas</Text>
 <Button title="Treinar esta categoria" kind="secondary" small onPress={()=>start(c.id)}/>
 </Card>)}
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 {screen==='conteudo'&&<>
 <Heading eyebrow="Biblioteca de treinamento" title="Conteúdo" description="Filtre, cadastre, edite e exclua categorias e simulações de forma local."/>
 <Text style={styles.label}>Filtrar categoria</Text>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:12}}>
 <Chip text="Todas" selected={filterCategory===null} onPress={()=>setFilterCategory(null)}/>
 {categories.map(c=><Chip key={c.id} text={c.nome} selected={filterCategory===c.id} onPress={()=>setFilterCategory(c.id)}/>)}
 </ScrollView>
 <Text style={styles.label}>Filtrar dificuldade</Text>
 <View style={{flexDirection:'row',flexWrap:'wrap',marginBottom:12}}>
 {[null,1,2,3].map(l=><Chip key={String(l)} text={l===null?'Todas':levels[l]} selected={filterLevel===l} onPress={()=>setFilterLevel(l)}/>)}
 </View>
 <View style={styles.two}>
 <View style={{flex:1}}><Button title="+ Categoria" kind="secondary" small onPress={()=>{setEditingCat({nome:'',descricao:''});setMode('categoria')}}/></View>
 <View style={{flex:1}}><Button title="+ Simulação" small onPress={()=>openSimulationForm({...blankSim,categoria_id:String(categories[0]?.id||'')})}/></View>
 </View>
 <Text style={[styles.cardTitle,{marginVertical:14}]}>Categorias ({categories.length})</Text>
 {categories.map(c=><Card key={c.id} style={{marginBottom:8}}>
 <Text style={styles.cardTitle}>{c.nome}</Text>
 <Text style={styles.description}>{c.descricao}</Text>
 <View style={styles.two}>
 <View style={{flex:1}}><Button title="Editar" kind="secondary" small onPress={()=>{setEditingCat({...c});setMode('categoria')}}/></View>
 <View style={{flex:1}}><Button title="Excluir" kind="danger" small onPress={()=>confirmDelete(`a categoria “${c.nome}”`,()=>deleteCategory(c.id))}/></View>
 </View>
 </Card>)}
 <Text style={[styles.cardTitle,{marginTop:18,marginBottom:12}]}>Simulações ({items.filter(i=>(filterCategory===null||i.categoria_id===filterCategory)&&(filterLevel===null||i.nivel===filterLevel)).length})</Text>
 {items.filter(i=>(filterCategory===null||i.categoria_id===filterCategory)&&(filterLevel===null||i.nivel===filterLevel)).map(i=><Card key={i.id} style={{marginBottom:10}}>
 <Text style={styles.eyebrow}>{i.categoria} · {levels[i.nivel]} · {i.tipo==='golpe'?'GOLPE':'LEGÍTIMA'}</Text>
 <Text style={styles.body}>{i.mensagem}</Text>
 <View style={styles.two}>
 <View style={{flex:1}}><Button title="Editar" kind="secondary" small onPress={()=>openSimulationForm({...i,categoria_id:String(i.categoria_id)})}/></View>
 <View style={{flex:1}}><Button title="Excluir" kind="danger" small onPress={()=>confirmDelete('esta simulação',()=>deleteSimulation(i.id))}/></View>
 </View>
 </Card>)}
 <Button title="Voltar ao início" kind="secondary" onPress={()=>go('inicio')}/>
 </>}

 {screen==='conteudo'&&mode==='categoria'&&<View style={styles.overlay}>
 <View style={styles.modal}>
 <Text style={styles.cardTitle}>{editingCat.id?'Editar':'Nova'} categoria</Text>
 <Field label="Nome *" value={editingCat.nome} onChangeText={v=>setEditingCat(p=>({...p,nome:v}))}/>
 <Field label="Descrição" value={editingCat.descricao} onChangeText={v=>setEditingCat(p=>({...p,descricao:v}))} multiline/>
 <Button title="Salvar categoria" disabled={busy||!editingCat.nome.trim()} onPress={()=>perform(()=>saveCategory(editingCat))}/>
 <Button title="Cancelar" kind="secondary" onPress={()=>setMode(null)}/>
 </View>
 </View>}

 {screen==='conteudo'&&mode==='simulacao'&&<View style={styles.overlay}>
 <ScrollView contentContainerStyle={styles.modal} keyboardShouldPersistTaps="handled">
 <Text style={styles.cardTitle}>{editingSim.id?'Editar':'Nova'} simulação</Text>
 <Text style={styles.label}>Categoria *</Text>
 <ScrollView horizontal style={{maxHeight:48,marginBottom:12}}>
 {categories.map(c=><Chip key={c.id} text={c.nome} selected={String(editingSim.categoria_id)===String(c.id)} onPress={()=>setEditingSim(p=>({...p,categoria_id:String(c.id)}))}/>)}
 </ScrollView>
 <Field label="Mensagem fictícia *" value={editingSim.mensagem} onChangeText={v=>setEditingSim(p=>({...p,mensagem:v}))} multiline/>
 <Text style={styles.label}>Classificação</Text>
 <View style={{flexDirection:'row'}}>
 <Chip text="Golpe" selected={editingSim.tipo==='golpe'} onPress={()=>setEditingSim(p=>({...p,tipo:'golpe'}))}/>
 <Chip text="Legítima" selected={editingSim.tipo==='legitima'} onPress={()=>setEditingSim(p=>({...p,tipo:'legitima'}))}/>
 </View>
 <Text style={styles.label}>Dificuldade</Text>
 <View style={{flexDirection:'row',marginBottom:12}}>
 {[1,2,3].map(l=><Chip key={l} text={levels[l]} selected={editingSim.nivel===l} onPress={()=>setEditingSim(p=>({...p,nivel:l}))}/>)}
 </View>
 <Field label="Explicação e dicas de proteção *" value={editingSim.explicacao} onChangeText={v=>setEditingSim(p=>({...p,explicacao:v}))} multiline/>

 {simulationSubmitted && simulationErrors.length > 0 && (
  <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{color:C.red,marginBottom:8}}>
   {simulationErrors.join(' ')}
  </Text>
 )}

 <Button title="Salvar simulação" disabled={busy} onPress={submitSimulation}/>
 <Button title="Cancelar" kind="secondary" onPress={()=>setMode(null)}/>
 </ScrollView>
 </View>}

 </ScrollView>
 </KeyboardAvoidingView>

 <View style={styles.nav}>
 {[['inicio','⌂','Início'],['desempenho','▥','Desempenho'],['conteudo','▤','Conteúdo']].map(([key,ico,label])=><TouchableOpacity key={key} onPress={()=>go(key)} style={styles.navItem}>
 <Text style={[styles.navIcon,{color:screen===key?C.navy:C.muted}]}>{ico}</Text>
 <Text style={[styles.navLabel,{color:screen===key?C.navy:C.muted}]}>{label}</Text>
 </TouchableOpacity>)}
 </View>
 </SafeAreaView>
}

export default function App(){
 return <SafeAreaProvider><AppInner/></SafeAreaProvider>
}

const styles=StyleSheet.create({
 root:{flex:1,backgroundColor:C.bg},
 center:{flex:1,justifyContent:'center',padding:30},
 top:{backgroundColor:C.dark,flexDirection:'row',alignItems:'center',paddingHorizontal:20,paddingVertical:15,gap:12},
 brandMark:{height:42,width:42,backgroundColor:'#324C94',borderRadius:14,alignItems:'center',justifyContent:'center'},
 brand:{fontSize:19,fontWeight:'900',letterSpacing:2.5,color:C.white},
 brandSub:{fontSize:10,color:'#CFDBF9',marginTop:2},
 content:{padding:20,paddingBottom:35},
 eyebrow:{fontSize:11,fontWeight:'900',color:C.amber,letterSpacing:1.1,marginBottom:9},
 heading:{fontSize:29,fontWeight:'900',color:C.dark,letterSpacing:-.7},
 description:{fontSize:13,color:C.muted,lineHeight:20,marginTop:8},
 card:{backgroundColor:C.white,borderRadius:18,padding:18,borderWidth:1,borderColor:C.line},
 cardTitle:{fontSize:17,fontWeight:'800',color:C.dark,marginBottom:5},
 lightLabel:{fontSize:11,color:'#C9D9FF',letterSpacing:1,fontWeight:'800'},
 bigLight:{color:C.white,fontSize:24,fontWeight:'900',marginTop:12},
 between:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 progressOuter:{height:10,borderRadius:10,backgroundColor:'#5770AD',overflow:'hidden',marginTop:16},
 progressInner:{height:'100%',backgroundColor:C.amber,borderRadius:10},
 button:{backgroundColor:C.navy,paddingVertical:15,paddingHorizontal:12,borderRadius:12,alignItems:'center',justifyContent:'center',marginTop:5},
 buttonText:{color:C.white,fontWeight:'900',fontSize:14,textAlign:'center'},
 secondary:{backgroundColor:C.white,borderColor:C.line,borderWidth:1},
 amber:{backgroundColor:C.amber},
 danger:{backgroundColor:C.red},
 small:{paddingVertical:11},
 two:{flexDirection:'row',gap:10,marginTop:12},
 footnote:{color:C.muted,fontSize:11,lineHeight:17,marginTop:20,textAlign:'center'},
 message:{backgroundColor:'#F5F7FA',padding:20,borderRadius:12,borderWidth:1,borderColor:'#DFE5ED',marginVertical:12},
 messageText:{fontSize:17,color:C.ink,lineHeight:27},
 resultBig:{fontSize:22,fontWeight:'900',marginBottom:12},
 body:{fontSize:14,color:C.ink,lineHeight:23},
 metric:{fontSize:35,fontWeight:'900'},
 chip:{borderRadius:30,paddingVertical:10,paddingHorizontal:14,backgroundColor:'#E9EDF6',marginRight:8,marginBottom:6},
 chipActive:{backgroundColor:C.navy},
 chipText:{color:C.dark,fontSize:12,fontWeight:'700'},
 nav:{flexDirection:'row',backgroundColor:C.white,borderTopWidth:1,borderColor:C.line,paddingVertical:10},
 navItem:{flex:1,alignItems:'center',justifyContent:'center'},
 navIcon:{fontSize:25,fontWeight:'800'},
 navLabel:{fontSize:10,fontWeight:'800'},
 label:{fontSize:12,fontWeight:'800',color:C.dark,marginBottom:7},
 input:{borderWidth:1,borderColor:C.line,borderRadius:10,padding:12,fontSize:14,backgroundColor:C.white,color:C.ink},
 overlay:{position:'absolute',top:0,right:0,left:0,bottom:0,backgroundColor:'rgba(9,20,42,.68)',justifyContent:'center',padding:14},
 modal:{width:'100%',backgroundColor:C.white,borderRadius:18,padding:20,maxHeight:'100%'}
});