import { createProxyMiddleware } from "http-proxy-middleware";

/**
 * Crea un proxy con la configuración y gestión
 * de errores común para los servidores de destino.
 */
export function createProxy({
  name,
  target,
  pathFilter,
  timeout
}) {
  // Identifica las peticiones cuyo tiempo de espera se ha agotado.
  // WeakSet permite liberar las referencias automáticamente.
  const timedOutRequests = new WeakSet();

  return createProxyMiddleware({
    target,
    pathFilter,
    changeOrigin: true,

    // Añade las cabeceras X-Forwarded-* con los datos
    // de la conexión recibida por el Gateway.
    xfwd: true,

    proxyTimeout: timeout,

    on: {
      // Registra el timeout de la petición saliente al backend.
      proxyReq: (proxyReq, req) => {
        proxyReq.once("timeout", () => {
          timedOutRequests.add(req);
        });
      },

      error: (error, req, res) => {
        console.error(
          `[Gateway][${name}]`,
          req.method,
          error.code || error.message
        );

        if (res.headersSent || res.destroyed) {
          res.destroy();
          return;
        }

        // Distingue los timeouts de otras interrupciones
        // de conexión, aunque generen un ECONNRESET.
        const isTimeout =
          timedOutRequests.has(req) ||
          [
            "ETIMEDOUT",
            "ESOCKETTIMEDOUT"
          ].includes(error.code);

        res.status(isTimeout ? 504 : 502).json({
          message: isTimeout
            ? `Tiempo de espera de ${name} agotado.`
            : `No se pudo contactar con ${name}.`
        });
      }
    }
  });
}