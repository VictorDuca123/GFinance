// Configuração do Metro (o servidor de desenvolvimento do Expo).
// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/*
 * Proxy SÓ PARA DESENVOLVIMENTO WEB.
 * Na web o app chama "/api/..." no próprio endereço (em produção, o backend serve o site e a API juntos).
 * Com `npx expo start --web`, o Metro repassa "/api/..." para o backend local, então o cookie de sessão e o
 * XSRF-TOKEN ficam no mesmo endereço do site, igual à produção.
 *
 * O destino vem da variável API_PROXY_TARGET do arquivo .env (não começa com EXPO_PUBLIC_, então não vai
 * para dentro do app). Sem ela, o proxy fica desligado. Não afeta o Android nem o `expo export`.
 */
const destino = process.env.API_PROXY_TARGET;

if (destino) {
  const alvo = new URL(destino);
  const cliente = alvo.protocol === 'https:' ? require('https') : require('http');

  config.server = {
    ...config.server,
    enhanceMiddleware: (middleware) => (req, res, next) => {
      if (!req.url || !req.url.startsWith('/api/')) return middleware(req, res, next);
      const pedido = cliente.request(
        {
          protocol: alvo.protocol,
          hostname: alvo.hostname,
          port: alvo.port || undefined,
          path: req.url,
          method: req.method,
          headers: { ...req.headers, host: alvo.host },
        },
        (resposta) => {
          res.writeHead(resposta.statusCode || 502, resposta.headers);
          resposta.pipe(res);
        },
      );
      pedido.on('error', () => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 502, message: 'Backend local indisponível.' }));
      });
      req.pipe(pedido);
    },
  };
}

module.exports = config;
