import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

test("Los mensajes nuevos de integridad se traducen sin alterar mensajes desconocidos", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });

  try {
    const { normalizeAxiosError } = await server.ssrLoadModule("/src/utils/errorHandler.js");

    const known = normalizeAxiosError({
      response: {
        status: 409,
        data: { message: "System roles cannot be deleted" },
      },
    });
    assert.equal(known.message, "Los roles del sistema no se pueden eliminar.");

    const count = normalizeAxiosError({
      response: {
        status: 409,
        data: { message: "Cannot delete category while 2 services are associated with it." },
      },
    });
    assert.equal(count.message, "No se puede eliminar la categoría porque tiene servicios asociados que no están eliminados.");

    const restore = normalizeAxiosError({
      response: {
        status: 409,
        data: { message: "Cannot restore user because its role is not available" },
      },
    });
    assert.equal(restore.message, "No se puede restaurar el usuario porque su rol no está disponible.");

    const unknown = normalizeAxiosError({
      response: {
        status: 409,
        data: { message: "Mensaje futuro no relacionado" },
      },
    });
    assert.equal(unknown.message, "Mensaje futuro no relacionado");
  } finally {
    await server.close();
  }
});
