import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { createProxy } from "../src/proxies/proxy.factory.js";

test("El Gateway devuelve 504 cuando el backend supera el timeout", async () => {
  // Backend simulado que tarda dos segundos en responder.
  const backend = express();

  backend.get("/api/slow", async (req, res) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    res.json({ ok: true });
  });

  // El puerto 0 permite asignar automáticamente un puerto libre.
  const backendServer = backend.listen(0, "127.0.0.1");
  await once(backendServer, "listening");

  const gateway = express();

  gateway.use(
    createProxy({
      name: "Backend de prueba",
      target: `http://127.0.0.1:${backendServer.address().port}`,
      pathFilter: (path) => path.startsWith("/api/"),
      timeout: 500
    })
  );

  const gatewayServer = gateway.listen(0, "127.0.0.1");
  await once(gatewayServer, "listening");

  try {
    const response = await fetch(
      `http://127.0.0.1:${gatewayServer.address().port}/api/slow`,
      { signal: AbortSignal.timeout(5000) }
    );

    const body = await response.json();

    console.log("Estado HTTP:", response.status);
    console.log("Respuesta:", body);

    assert.equal(response.status, 504);
  } finally {
    // Libera los recursos utilizados durante la prueba.
    gatewayServer.closeAllConnections();
    backendServer.closeAllConnections();
    gatewayServer.close();
    backendServer.close();
  }
});

test("El Gateway devuelve 502 cuando el backend interrumpe la conexión", async () => {
  const backend = express();

  // Simula una interrupción inesperada de la conexión.
  backend.get("/api/disconnect", (req, res) => {
    req.socket.destroy();
  });

  const backendServer = backend.listen(0, "127.0.0.1");
  await once(backendServer, "listening");

  const gateway = express();

  gateway.use(
    createProxy({
      name: "Backend de prueba",
      target: `http://127.0.0.1:${backendServer.address().port}`,
      pathFilter: (path) => path.startsWith("/api/"),
      timeout: 5000
    })
  );

  const gatewayServer = gateway.listen(0, "127.0.0.1");
  await once(gatewayServer, "listening");

  try {
    const response = await fetch(
      `http://127.0.0.1:${gatewayServer.address().port}/api/disconnect`,
      { signal: AbortSignal.timeout(10000) }
    );

    const body = await response.json();

    console.log("Estado HTTP:", response.status);
    console.log("Respuesta:", body);

    assert.equal(response.status, 502);
    assert.equal(
      body.message,
      "No se pudo contactar con Backend de prueba."
    );
  } finally {
    gatewayServer.closeAllConnections();
    backendServer.closeAllConnections();
    gatewayServer.close();
    backendServer.close();
  }
});