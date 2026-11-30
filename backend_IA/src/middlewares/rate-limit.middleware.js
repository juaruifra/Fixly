import { AppError } from '../utils/app-error.js';

/** Límite local por IP, sin confiar en cabeceras de proxy suministradas por clientes. */

export function rateLimit() {
  const entries = new Map();
  return (req, _res, next) => {
    // Elimina ventanas caducadas para limitar el uso de memoria.
    const now = Date.now();
    for (const [ip, e] of entries)
      if (e.until <= now)
        entries.delete(ip);
    const ip = req.ip;
    let e = entries.get(ip);
    if (!e) {
      if (entries.size >= 2000)
        return next(new AppError('Servidor ocupado.', 429));
      e = {
        count: 0,
        until: now + 60000
      };
      entries.set(ip, e);
    }
    // El límite HTTP incluye aciertos de caché y peticiones inválidas.
    if (++e.count > 12)
      return next(new AppError('Demasiadas peticiones. Espera un minuto.', 429));
    next();
  };
}
