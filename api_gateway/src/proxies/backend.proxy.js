import { createProxy } from "./proxy.factory.js";

/**
 * Configura el proxy del backend principal de Fixly.
 */
export function createBackendProxy(config) {
  return createProxy({
    name: "Backend principal",
    target: config.backendUrl,

    // Procesa las rutas de la API, excepto las de IA.
    pathFilter: (path) =>
      (path === "/api" || path.startsWith("/api/")) &&
      path !== "/api/ai" &&
      !path.startsWith("/api/ai/"),

    timeout: config.backendTimeout
  });
}