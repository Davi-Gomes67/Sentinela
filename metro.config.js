const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

const originalMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhanced = originalMiddleware
    ? originalMiddleware(middleware, metroServer)
    : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (req.url === '/api/account') {
      const proxy = http.request({
        hostname: '127.0.0.1',
        port: Number(process.env.SENTINELA_API_PORT || 3001),
        path: req.url,
        method: req.method,
        headers: req.headers,
      }, (upstream) => {
        for (const [key, value] of Object.entries(upstream.headers)) res.setHeader(key, value);
        res.statusCode = upstream.statusCode;
        upstream.pipe(res);
      });
      proxy.on('error', () => {
        if (!res.headersSent) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        }
        res.end(JSON.stringify({error: 'A API de contas está indisponível.'}));
      });
      return req.pipe(proxy);
    }
    return enhanced(req, res, next);
  };
};
module.exports = config;
