# Sentinela no navegador

Siga a seção **Navegador** do README para rodar a API e o Expo em terminais separados. O Metro encaminha `/api/account` à API local. A exportação web pronta para o Vercel é gerada com `npm run build:web`.

No Vercel, configure `DATABASE_URL` e aplique a migração antes de usar o cadastro. O `vercel.json` inclui os cabeçalhos de isolamento necessários ao SQLite no navegador.
