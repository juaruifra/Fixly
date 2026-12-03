import { createProxyMiddleware } from "http-proxy-middleware";

/**
 * Crea el proxy encargado de reenviar las peticiones
 * al backend de inteligencia artificial.
 */
export function createAiProxy(config) {
  return createProxyMiddleware({
    target: config.backendIaUrl,

    // Solo procesa las rutas del backend IA.
    pathFilter: (path) =>
      path === "/api/ai" ||
      path.startsWith("/api/ai/"),

    changeOrigin: true,

    // La IA puede necesitar más tiempo para responder.
    proxyTimeout: config.backendIaTimeout,

    on: {
      error: (error, req, res) => {
        console.error(
          "[Gateway][IA]",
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
            ? "Tiempo de espera del backend IA agotado."
            : "El servicio de inteligencia artificial no está disponible."
        });
      }
    }
  });
}