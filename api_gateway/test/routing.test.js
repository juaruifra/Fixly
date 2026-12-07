import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

import { createApp } from "../src/app.js";
import { startTestServer } from "./helpers/test-server.js";

// Prepara dos backends simulados y el Gateway real.
async function setup(t) {
  const backend = express();
  const backendIa = express();

  backend.use((req, res) => {
    res.json({
      backend: "principal",
      path: req.path
    });
  });

  backendIa.use((req, res) => {
    res.json({
      backend: "ia",
      path: req.path
    });
  });

  const main = await startTestServer(t, backend);
  const ai = await startTestServer(t, backendIa);

  const gateway = createApp({
    frontendOrigin: "http://localhost:4200",
    backendUrl: main.url,
    backendIaUrl: ai.url,
    backendTimeout: 5000,
    backendIaTimeout: 5000
  });

  return startTestServer(t, gateway);
}

test("El Gateway responde correctamente al health check", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(`${url}/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: "ok",
    service: "api-gateway"
  });
});

test("El Gateway dirige las rutas al backend principal", async (t) => {
  const { url } = await setup(t);

  for (const path of ["/api", "/api/services", "/api/home/categories"]) {
    const response = await fetch(`${url}${path}`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      backend: "principal",
      path
    });
  }
});

test("El Gateway dirige las rutas de IA al backend IA", async (t) => {
  const { url } = await setup(t);

  for (const path of ["/api/ai", "/api/ai/faq", "/api/ai/docs"]) {
    const response = await fetch(`${url}${path}`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      backend: "ia",
      path
    });
  }
});

test("El Gateway no confunde rutas similares con rutas de IA", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(`${url}/api/air`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    backend: "principal",
    path: "/api/air"
  });
});

test("El Gateway devuelve 404 para rutas ajenas a la API", async (t) => {
  const { url } = await setup(t);

  for (const path of ["/unknown", "/apix"]) {
    const response = await fetch(`${url}${path}`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      message: "Ruta no encontrada en el API Gateway."
    });
  }
});