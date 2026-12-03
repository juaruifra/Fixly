import { createProxyMiddleware } from "http-proxy-middleware";

/**
 * Crea el proxy encargado de reenviar las peticiones
 * al backend principal de Fixly.
 */
export function createBackendProxy(config) {
  return createProxyMiddleware({
    target: config.backendUrl,

    // Conservamos la ruta completa de la petición.
    pathFilter: (path) =>
      path === "/api" || path.startsWith("/api/"),

    // Adapta la cabecera Host al servidor de destino.
    changeOrigin: true,

    proxyTimeout: config.backendTimeout,

    on: {
      error: (error, req, res) => {
        console.error(
          "[Gateway][Backend]",
          req.method,
          error.code || error.message
        );

        if (res.headersSent || res.destroyed) {
          res.destroy();
          return;
        }

        const timeout = [
          "ETIMEDOUT",
          "ESOCKETTIMEDOUT"
        ].includes(error.code);

        res.status(timeout ? 504 : 502).json({
          message: timeout
            ? "Tiempo de espera del backend agotado."
            : "No se pudo contactar con el backend principal."
        });
      }
    }
  });
}