import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

test("el esquema normaliza nombre y correo, y valida contraseña según el backend", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });

  try {
    const { registerSchema } = await server.ssrLoadModule("/src/pages/auth/registerSchema.js");
    const parsed = registerSchema.parse({
      name: "  Ana García  ",
      email: " ANA@Example.com ",
      password: "🔑🔑🔑🔑🔑🔑🔑🔑",
      confirmPassword: "🔑🔑🔑🔑🔑🔑🔑🔑",
    });

    assert.equal(parsed.name, "Ana García");
    assert.equal(parsed.email, "ana@example.com");
    assert.equal(registerSchema.safeParse({
      name: "Ana", email: "ana@example.com", password: "🔑".repeat(7), confirmPassword: "🔑".repeat(7),
    }).success, false);
    assert.equal(registerSchema.safeParse({
      name: "Ana", email: "ana@example.com", password: "a".repeat(73), confirmPassword: "a".repeat(73),
    }).success, false);
    assert.equal(registerSchema.safeParse({
      name: "Ana", email: "ana@example.com", password: "🔑".repeat(18), confirmPassword: "🔑".repeat(18),
    }).success, true);
    assert.equal(registerSchema.safeParse({
      name: "Ana", email: "ana@example.com", password: "password1", confirmPassword: "password2",
    }).error.issues.some((issue) => issue.path[0] === "confirmPassword"), true);
  } finally {
    await server.close();
  }
});

test("el servicio registra solo nombre, correo y contraseña por el API Gateway", async () => {
  const previousSessionStorage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => "sesion-anterior" };
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });

  try {
    const { registerClient } = await server.ssrLoadModule("/src/services/authService.js");
    const { apiService } = await server.ssrLoadModule("/src/services/apiService.js");
    const previousAdapter = apiService.defaults.adapter;
    let captured;
    apiService.defaults.adapter = async (config) => {
      captured = config;
      return { data: { user: { role: { name: "CLIENT" } }, token: "header.payload.signature" }, status: 201, config, headers: {} };
    };

    try {
      const response = await registerClient({
        name: "Ana",
        email: "ana@example.com",
        password: "password-segura",
        confirmPassword: "no-debe-enviarse",
        role: "ADMIN",
      });
      assert.equal(captured.url, "/auth/register");
      assert.deepEqual(JSON.parse(captured.data), {
        name: "Ana", email: "ana@example.com", password: "password-segura",
      });
      assert.equal(captured.headers.get("Authorization"), undefined);
      assert.equal(response.user.role.name, "CLIENT");
    } finally {
      apiService.defaults.adapter = previousAdapter;
    }
  } finally {
    globalThis.sessionStorage = previousSessionStorage;
    await server.close();
  }
});