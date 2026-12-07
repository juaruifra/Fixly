import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

import { createApp } from "../src/app.js";
import { startTestServer } from "./helpers/test-server.js";

async function setup(t) {
  const backend = express();
  const backendIa = express();

  function configureBackend(app) {
    // Simula la confianza en el proxy local.
    app.set("trust proxy", "loopback");

    app.use((req, res) => {
      res.json({
        ip: req.ip,
        forwardedFor: req.headers["x-forwarded-for"] ?? null,
        forwardedHost: req.headers["x-forwarded-host"] ?? null,
        forwardedProto: req.headers["x-forwarded-proto"] ?? null,
        forwardedPort: req.headers["x-forwarded-port"] ?? null,
        realIp: req.headers["x-real-ip"] ?? null,
        forwarded: req.headers["forwarded"] ?? null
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

test("El Gateway reenvía correctamente la IP del cliente", async (t) => {
  const { url } = await setup(t);

  const response = await fetch(`${url}/api/ai/faq`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.ip, "127.0.0.1");
  assert.equal(body.forwardedFor, "127.0.0.1");
});

test("El Gateway elimina las cabeceras de proxy manipuladas", async (t) => {
  const { url } = await setup(t);

  // Comprueba la protección en ambos backends.
  for (const path of ["/api/services", "/api/ai/faq"]) {
    const response = await fetch(`${url}${path}`, {
      headers: {
        "X-Forwarded-For": "8.8.8.8",
        "X-Forwarded-Host": "fake.example.com",
        "X-Forwarded-Proto": "https",
        "X-Forwarded-Port": "9999",
        "X-Real-IP": "8.8.4.4",
        "Forwarded": "for=8.8.8.8"
      }
    });

    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.ip, "127.0.0.1");
    assert.equal(body.forwardedFor, "127.0.0.1");
    assert.equal(body.forwardedHost, new URL(url).host);
    assert.equal(body.forwardedProto, "http");
    assert.equal(body.forwardedPort, new URL(url).port);
    assert.equal(body.realIp, null);
    assert.equal(body.forwarded, null);
  }
});