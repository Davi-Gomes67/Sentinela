# Executar no navegador

Com Node.js 24 LTS (24.3.0 ou superior), execute na pasta do projeto:

```bash
npm ci
npm run web -- --clear
```

Abra o endereço local exibido pelo Expo. O Metro já configura o suporte a WebAssembly e os cabeçalhos de isolamento necessários para executar o SQLite no navegador. Se for publicar uma exportação estática, configure no servidor `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Embedder-Policy: credentialless`.
