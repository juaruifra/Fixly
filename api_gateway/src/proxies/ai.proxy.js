import { createProxy } from "./proxy.factory.js";

/**
 * Configura el proxy del backend de inteligencia artificial.
 */
export function createAiProxy(config) {
  return createProxy({
    name: "Backend IA",
    target: config.backendIaUrl,

    // Procesa exclusivamente las rutas de inteligencia artificial.
    pathFilter: (path) =>
      path === "/api/ai" ||
      path.startsWith("/api/ai/"),

    timeout: config.backendIaTimeout
  });
}