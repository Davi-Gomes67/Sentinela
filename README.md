# 🛡️ Sentinela | Expo SDK 58 + SQLite

Aplicativo educativo para identificar golpes digitais. Implementação baseada no documento **E2_Sentinela**, seção 5, seguindo as cinco telas e as três tabelas previstas.

## Funcionalidades
- **Conta:** cadastro, login, perfil e loja de avatares e banners.
- **Início:** nível, pontos, barra de progresso e categoria recomendada pelo maior número de erros.
- **Simulação:** sorteio de mensagem fictícia e escolha entre **Suspeita de golpe** e **Legítima**.
- **Resultado:** correção, +10 pontos por acerto, sinais de alerta, orientações e próxima questão.
- **Desempenho:** acertos, erros, taxa geral e resumo por categoria, com opção de treinar o assunto.
- **Conteúdo:** listar e filtrar por categoria/nível, cadastrar, editar e excluir **categorias e simulações**.
- **SQLite offline:** tabelas `categoria`, `simulacao`, `resposta`, índices, relacionamentos 1:N e consultas parametrizadas `?`.
- Dados iniciais: **5 categorias e 8 simulações fictícias**. As respostas começam vazias para não contaminar o desempenho real.

## Executar

Use Node.js 24 LTS. Instale com `npm ci` (`npm.cmd ci` no PowerShell se o Windows bloquear o script do npm).

### Navegador

Em um terminal, rode `npm run api`. Em outro, rode `npm run web` e abra o endereço exibido pelo Expo. No PowerShell, use `npm.cmd run api` e `npm.cmd run web`. Se o terminal da API for fechado, abra-o novamente antes do próximo login. Por padrão, o banco de contas de desenvolvimento fica em `.sentinela-data/` no computador.

### Expo Go

Copie `.env.example` para `.env`. Defina `SENTINELA_API_HOST=0.0.0.0` e ajuste `EXPO_PUBLIC_SENTINELA_API_URL` para `http://IP_DO_PC:3001/api/account`. Use essa configuração de rede local com contas de teste. A API local recebe as solicitações dos aparelhos conectados à mesma rede.

Rode `npm run api` e `npx expo start --clear` em terminais separados. Em PowerShell, use `npm.cmd` e `npx.cmd`. Abra o QR Code no Expo Go compatível com o SDK 58. Com a API publicada, informe a URL HTTPS e execute apenas o Expo.

### Contas de produção

1. Provisione um PostgreSQL do Sentinela. Configure `DATABASE_URL` somente no ambiente do servidor.
2. Execute `npm run db:migrate` com a conexão do servidor antes de publicar. O comando pode ser executado novamente.
3. Publique no Vercel a configuração deste repositório. A versão web usa `/api/account` na própria origem. Na versão Expo Go, use a URL HTTPS completa desse endpoint em `EXPO_PUBLIC_SENTINELA_API_URL`.

O cadastro permite entrar com e-mail e senha. Ele não confirma a posse do endereço nem inclui recuperação de senha. Para conferir contas cadastradas com acesso administrativo no PostgreSQL, execute no painel do banco:

```sql
SELECT id, name, email, created_at
FROM sentinela_accounts
ORDER BY created_at DESC;
```

### Perfil e catálogo

A conta inicia com 100 moedas e ganha 10 no primeiro acerto de cada desafio oficial por dia (horário de Brasília). Cada acerto continua rendendo 10 pontos de desempenho, inclusive em repetições. Aquisições e seleções de avatar e banner ficam no PostgreSQL e acompanham a conta. As imagens ficam no código do app. Para incluir artes novas, coloque os arquivos em `assets/`, registre o identificador em `shared/catalog.json` e associe o arquivo em `src/accountAssets.js` com um `require` estático. Preserve o identificador de itens existentes para que compras e escolhas continuem válidas.

Os dez avatares com foto têm preços diferentes de **1.200 a 3.200 moedas**, conforme a raridade atribuída na loja. O Escudo Sentinela continua gratuito. Contas anteriores mantêm o Boné virado e os itens que já adquiriram. As miniaturas em JPEG ficam em `assets/avatares/` e são compartilhadas pela loja e pelo perfil. Os arquivos originais ficam em `artwork/avatares/`, fora do pacote do aplicativo.

O histórico de treino permanece no SQLite do aparelho, separado por conta. Respostas de versões anteriores ficam preservadas na base local, sem vínculo automático a uma conta recém-criada.

### Verificações

Rode `npm test` para executar os testes de contas, compras, recompensas e migração do SQLite. Para validar a tela num aparelho, cadastre e entre com uma conta de teste, abra Perfil, compre e equipe um item. Abra a mesma conta no navegador para conferir a sincronização.

## Estrutura

```text
App.js                # Cinco telas, navegação e formulário CRUD
src/database.js       # SQLite: schema, seeds, INSERT/SELECT/UPDATE/DELETE, JOIN e GROUP BY
app.json              # Expo
package.json          # Dependências
```

## Banco e critérios

- `categoria(id, nome, descricao)`
- `simulacao(id, categoria_id, mensagem, tipo, nivel, explicacao)`
- `resposta(id, simulacao_id, acertou, pontos, data)`

Restrições: `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`, `CHECK` e `DEFAULT`. Exclusão em cascata entre categoria/simulação/resposta. `PRAGMA foreign_keys=ON`.

As mensagens e links são fictícios (`.test`); nunca abra o navegador para sites de exemplo.

## Testes manuais recomendados

1. Abrir Início: nível 1 e 0 pontos antes de responder.
2. Escolher Suspeita/Legítima: registrar resposta, exibir explicação e ganhar 10 pontos apenas quando acertar.
3. Reiniciar aplicativo: histórico e pontuação devem permanecer no aparelho.
4. Filtrar conteúdo por categoria e dificuldade.
5. Cadastrar, editar e apagar simulação e categoria. Testar duplicidade de nome e validações obrigatórias.
6. Errar uma categoria e verificar a recomendação no Início.
7. Verificar que os links fictícios não são clicáveis e que as consultas usam parâmetros.

## Equipe e Responsabilidades

* **Matheus Henrique Rocha Torres Pereira dos Anjos** — Designer UI/UX e Documentador (responsável pelo design das telas, construção do ícone, identidade visual e documentação do projeto).
* **Nicolas Barrocos de Andrade** — Testador (QA) (responsável pela realização de testes, registro de problemas e verificação das correções).
* **Davi Gomes de Alencar** — Líder de Projeto (responsável pela organização da equipe, acompanhamento das atividades e integração das entregas).
* **Arthur Fontoura Rodrigues** — Testador (QA) (responsável pela execução de testes, identificação de erros e validação do funcionamento do aplicativo).
* **Raphaely Monteiro da Silva** — Product Owner (responsável pela definição dos requisitos, organização do backlog e validação das funcionalidades).
* **Joaquim de Souza Araujo** — Desenvolvedor Mobile (responsável pelo desenvolvimento e implementação das funcionalidades do aplicativo).

**Observação:** testes de execução no Expo Go físico ainda devem ser realizados pela equipe. A documentação da entrega inclui evidências (prints do aparelho e commits de cada integrante) que só podem ser produzidas pelos respectivos membros.

.

A coleção inclui 20 banners com preços diferentes de 1.200 a 3.200 moedas. As raridades são classificações do jogo. Os originais ficam em `artwork/banners/` e as cópias para exibição em `assets/banners/`.

Para gerar APK no EAS, autentique com `npx eas-cli login`, vincule o projeto com `npx eas-cli init`, configure a URL HTTPS da API em `EXPO_PUBLIC_SENTINELA_API_URL` no ambiente preview do EAS e execute `npx eas-cli build --platform android --profile preview`. A API e o PostgreSQL precisam estar publicados para usar as contas fora da rede local.

O perfil EAS `preview` usa a API publicada em https://sentinela-api-two.vercel.app/api/account, com PostgreSQL Neon dedicado na região de São Paulo. O projeto Expo é https://expo.dev/accounts/jokasouzadevs-team/projects/sentinela. O endpoint é público e exige autenticação para operações de perfil e loja.
