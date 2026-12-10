# GFinance — aplicativo (iPhone, iPad e site)

React Native + Expo (SDK 58) + TypeScript + Expo Router + Reanimated.

## Como rodar

### Só com dados fictícios (sem servidor)

1. Em `src/constants/config.ts`, mude todos os valores de `MODULOS_REAIS` para `false`.
2. `npm install`
3. `npx expo start --web` (navegador) ou `npx expo start` e leia o QR code com o Expo Go no iPhone.
4. Entre com qualquer usuário e a senha `teste12345`. Senha de exclusão na demonstração: `excluir123`.

O roteiro de teste completo está no [README principal](../README.md#roteiro-de-teste-para-os-professores).

### Com a API

1. `npm install`
2. Copie `.env.example` para `.env` e ajuste `EXPO_PUBLIC_API_URL`
   (o `.env` nunca deve ser versionado; use apenas a URL, nunca segredos).
3. `npx expo start`

Face ID e vibrações exigem o app instalado (versão de desenvolvimento ou TestFlight); no navegador eles não aparecem.

## Estrutura

- `app/`: telas e rotas (Expo Router)
- `src/components/`: componentes reutilizáveis
- `src/theme/`: cores, tamanhos, cantos (`opcaoC.ts`) e animações (`motion.ts`)
- `src/services/api.ts`: acesso aos dados (API real ou dados fictícios, conforme `MODULOS_REAIS`)
- `src/hooks/`, `src/utils/`, `src/types/`, `src/constants/`

Para testar falhas, ajuste as flags `MOCK_FORCAR_ERRO`, `MOCK_FORCAR_ERRO_RESPONSAVEIS` e
`MOCK_FORCAR_SESSAO_EXPIRADA` em `src/services/mockApi.ts` (devem permanecer `false` ao versionar).
