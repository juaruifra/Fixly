import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

import { createApp } from "../src/app.js";
import { startTestServer } from "./helpers/test-server.js";

// Prepara backends que devuelven los datos recibidos.
async function setup(t) {
  const backend = express();
  const backendIa = express();

  function configureBackend(app) {
    app.use(express.json());

    app.use((req, res) => {
      res.status(req.path === "/api/error" ? 400 : 200).json({
        method: req.method,
        query: req.query,
        body: req.body ?? null,
        authorization: req.headers.authorization ?? null
      });
    });
  }

  configureBackend(backend);
  configureBackend(backendIa);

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

test("El Gateway conserva los parámetros de consulta", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(
    `${url}/api/services?search=limpieza&limit=12&offset=0`
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.query, {
    search: "limpieza",
    limit: "12",
    offset: "0"
  });
});

test("El Gateway conserva el cuerpo JSON y el método HTTP", async (t) => {
  const { url } = await setup(t);

  const payload = {
    name: "Servicio de prueba",
    active: true
  };

  for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
    const response = await fetch(`${url}/api/services`, {
      method,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.method, method);
    assert.deepEqual(body.body, payload);
  }
});

test("El Gateway conserva la cabecera Authorization", async (t) => {
  const { url } = await setup(t);

  const token = "Bearer token-de-prueba";

  const response = await fetch(`${url}/api/auth/me`, {
    headers: {
      Authorization: token
    }
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.authorization, token);
});

test("El Gateway conserva el JSON enviado al backend IA", async (t) => {
  const { url } = await setup(t);

  const payload = {
    service: {
      name: "Limpieza de viviendas"
    },
    variants: [
      {
        name: "Básica",
        duration: 120,
        price: 40
      }
    ]
  };

  const response = await fetch(`${url}/api/ai/faq`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.method, "POST");
  assert.deepEqual(body.body, payload);
});

test("El Gateway conserva los errores HTTP del backend", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(`${url}/api/error`);

  assert.equal(response.status, 400);
  assert.equal((await response.json()).method, "GET");
});