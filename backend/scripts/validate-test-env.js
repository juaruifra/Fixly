import assert from "node:assert/strict";

try {
  const {
    NODE_ENV,
    MONGODB_URI,
    MONGODB_TEST_URI,
    ALLOW_DESTRUCTIVE_SEED_RESET,
  } = process.env;

  // Garantizar que estamos en el entorno de pruebas.
  assert.equal(NODE_ENV, "test", "NODE_ENV debe ser test.");

  // Comprobar que ambas conexiones utilizan la misma base de datos.
  assert.ok(MONGODB_TEST_URI, "MONGODB_TEST_URI es obligatoria.");

  assert.equal(
    MONGODB_URI,
    MONGODB_TEST_URI,
    "Las URI de MongoDB deben coincidir."
  );

  const uri = new URL(MONGODB_TEST_URI);
  const databaseName = decodeURIComponent(uri.pathname).slice(1);

  // Permitir únicamente conexiones locales a MongoDB.
  assert.equal(uri.protocol, "mongodb:", "Protocolo no permitido.");

  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(uri.hostname),
    "La base de datos de pruebas debe ser local."
  );

  // Impedir el uso accidental de la base de datos de desarrollo.
  assert.match(
    databaseName,
    /^fixly_test_[a-z0-9_]+$/i,
    "La base de datos debe comenzar por fixly_test_."
  );

  // Evitar opciones de conexión que puedan alterar el destino.
  assert.ok(
    !uri.search && !uri.hash && !uri.username && !uri.password,
    "La URI de pruebas debe ser una conexión local sencilla."
  );

  // Impedir el reinicio destructivo mediante el seed.
  assert.equal(
    ALLOW_DESTRUCTIVE_SEED_RESET,
    "false",
    "ALLOW_DESTRUCTIVE_SEED_RESET debe ser false."
  );

  console.log("[TEST] Entorno de pruebas validado correctamente.");
} catch (error) {
  console.error(`[TEST] Ejecución cancelada: ${error.message}`);
  process.exit(1);
}