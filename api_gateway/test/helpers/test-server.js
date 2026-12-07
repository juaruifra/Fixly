import { once } from "node:events";

/**
 * Inicia una aplicación en un puerto local disponible
 * y registra su cierre automático al finalizar la prueba.
 */
export async function startTestServer(t, app) {
  const server = app.listen(0, "127.0.0.1");

  // Garantiza el cierre del servidor aunque falle la prueba.
  t.after(async () => {

    if (!server.listening) return;

    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });

      server.closeAllConnections();
    });
  });

  await once(server, "listening");

  return {
    server,
    url: `http://127.0.0.1:${server.address().port}`
  };
}