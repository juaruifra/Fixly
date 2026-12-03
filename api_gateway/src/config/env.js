/**
 * Valida que un valor sea un número entero positivo.
 */
function positiveInteger(value, name) {
  const number = Number(value);

  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new Error(`${name} debe ser un entero positivo.`);
  }

  return number;
}

/**
 * Valida que la dirección corresponda a un origen HTTP o HTTPS.
 */
function validateOrigin(value, name) {
  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} no contiene una URL válida.`);
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${name} debe contener un origen HTTP o HTTPS.`);
  }

  return url.origin;
}

export const config = {
  host: process.env.HOST || "127.0.0.1",

  port: positiveInteger(
    process.env.PORT ?? 8080,
    "PORT"
  ),

  frontendOrigin: validateOrigin(
    process.env.FRONTEND_ORIGIN ??
      "http://localhost:4200",
    "FRONTEND_ORIGIN"
  ),

  backendUrl: validateOrigin(
    process.env.BACKEND_URL ??
      "http://127.0.0.1:3000",
    "BACKEND_URL"
  ),

  backendIaUrl: validateOrigin(
    process.env.BACKEND_IA_URL ??
      "http://127.0.0.1:3001",
    "BACKEND_IA_URL"
  ),

  backendTimeout: positiveInteger(
    process.env.BACKEND_TIMEOUT_MS ?? 30000,
    "BACKEND_TIMEOUT_MS"
  ),

  backendIaTimeout: positiveInteger(
    process.env.BACKEND_IA_TIMEOUT_MS ?? 63000,
    "BACKEND_IA_TIMEOUT_MS"
  )
};

if (config.port > 65535) {
  throw new Error("PORT no puede superar 65535.");
}