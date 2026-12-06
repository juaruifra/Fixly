import express from "express";
import cors from "cors";
import helmet from "helmet";

import { config } from "./config/env.js";
import { createBackendProxy } from "./proxies/backend.proxy.js";
import { createAiProxy } from "./proxies/ai.proxy.js";

/**
 * Construye y configura la aplicación Express
 * sin iniciar el servidor HTTP.
 */
export function createApp(settings = config) {
  const app = express();

  // El Gateway es el punto de entrada y no confía en proxies anteriores.
  app.set("trust proxy", false);

  // Elimina las cabeceras de identificación del cliente que podrían
  // haber sido manipuladas antes de llegar al Gateway.
  app.use((req, _res, next) => {
    delete req.headers["x-forwarded-for"];
    delete req.headers["x-forwarded-host"];
    delete req.headers["x-forwarded-proto"];
    delete req.headers["x-forwarded-port"];
    delete req.headers["x-real-ip"];
    delete req.headers["forwarded"];

    next();
  });

  // Cabeceras básicas de seguridad.
  app.use(helmet());

  // Permite las peticiones procedentes del frontend.
  app.use(
    cors({
      origin: settings.frontendOrigin
    })
  );

  // Registro básico de las peticiones y su duración.
  app.use((req, res, next) => {
    const start = Date.now();

    res.on("finish", () => {
      const elapsed = Date.now() - start;

      console.log(
        `[Gateway] ${req.method} ${req.path}` +
        ` - ${res.statusCode} - ${elapsed} ms`
      );
    });

    next();
  });

  // Comprueba que el propio gateway está funcionando.
  app.get("/health", (req, res) => {
    res.json({
      status: "ok",
      service: "api-gateway"
    });
  });

  // IMPORTANTE: registrar primero las rutas de IA.
  app.use(createAiProxy(settings));

  // El resto de rutas /api se envían al backend principal.
  app.use(createBackendProxy(settings));

  // Peticiones que no corresponden a ningún proxy.
  app.use((req, res) => {
    res.status(404).json({
      message: "Ruta no encontrada en el API Gateway."
    });
  });

  return app;
}