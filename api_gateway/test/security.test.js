import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

import { createApp } from "../src/app.js";
import { startTestServer } from "./helpers/test-server.js";

const FRONTEND_ORIGIN = "http://localhost:4200";

async function setup(t) {
  const backend = express();
  const backendIa = express();

  backend.use((req, res) => {
    res.json({ ok: true });
  });

  backendIa.use((req, res) => {
    res.json({ ok: true });
  });

  const main = await startTestServer(t, backend);
  const ai = await startTestServer(t, backendIa);

  const gateway = createApp({
    frontendOrigin: FRONTEND_ORIGIN,
    backendUrl: main.url,
    backendIaUrl: ai.url,
    backendTimeout: 5000,
    backendIaTimeout: 5000
  });

  return startTestServer(t, gateway);
}

test("El Gateway permite el origen configurado del frontend", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(`${url}/api/services`, {
    headers: {
      Origin: FRONTEND_ORIGIN
    }
  });

  assert.equal(response.status, 200);

  assert.equal(
    response.headers.get("access-control-allow-origin"),
    FRONTEND_ORIGIN
  );
});

test("El Gateway no autoriza otros orígenes mediante CORS", async (t) => {
  const { url } = await setup(t);

  const origin = "http://example.com";

  const response = await fetch(`${url}/api/services`, {
    headers: {
      Origin: origin
    }
  });

  assert.equal(
    response.headers.get("access-control-allow-origin"),
    FRONTEND_ORIGIN
  );

  assert.notEqual(
    response.headers.get("access-control-allow-origin"),
    origin
  );
});

test("El Gateway responde correctamente a las peticiones preflight", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(`${url}/api/services`, {
    method: "OPTIONS",
    headers: {
      Origin: FRONTEND_ORIGIN,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type,authorization"
    }
  });

  assert.equal(response.status, 204);

  assert.equal(
    response.headers.get("access-control-allow-origin"),
    FRONTEND_ORIGIN
  );

  assert.match(
    response.headers.get("access-control-allow-methods"),
    /POST/
  );

  assert.match(
    response.headers.get("access-control-allow-headers"),
    /authorization/i
  );

  assert.match(
    response.headers.get("access-control-allow-headers"),
    /content-type/i
  );
});

test("El Gateway aplica las cabeceras de seguridad de Helmet", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(`${url}/health`);

  assert.equal(response.status, 200);

  assert.equal(
    response.headers.get("x-content-type-options"),
    "nosniff"
  );

  assert.equal(
    response.headers.get("x-frame-options"),
    "SAMEORIGIN"
  );

  assert.equal(
    response.headers.get("x-powered-by"),
    null
  );

  assert.ok(
    response.headers.get("content-security-policy")
  );
});