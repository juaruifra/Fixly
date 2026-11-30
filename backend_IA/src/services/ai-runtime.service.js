import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { AppError } from '../utils/app-error.js';

/** Infraestructura compartida: caché, cuota diaria UTC y concurrencia.
 * No conoce los prompts ni el formato de respuesta de los agentes.
 * now y complete son inyectables para probar sin red ni reloj real.
 */
export function createAiRuntime(config, complete, now = Date.now, logger = console) {
  const cache = new Map(), pending = new Map(), sessions = new Map();
  let day = '', calls = 0, active = 0;
  // Una única cuota para ambos agentes; cuenta intentos, incluso fallidos.
  function reserveCall() {
    const current = new Date(now()).toISOString().slice(0, 10);
    if (current !== day) {
      day = current;
      calls = 0;
    }
    if (calls >= config.dailyLimit)
      throw new AppError('Límite diario local de IA alcanzado.', 429);
    calls++;
  }
  /** Ejecuta hasta dos llamadas, validando la salida antes de devolverla.
   * Cada intento reserva cuota propia; el cupo concurrente se mantiene
   * durante toda la operación, incluida la breve espera entre intentos.
   */
  async function execute(messages, maxTokens, parse, kind) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      reserveCall();
      try {
        return parse(await complete(messages, maxTokens));
      } catch (error) {
        if (attempt === 2 || !(error instanceof AppError) || !error.retryable) {
          throw error;
        }
        // Si no queda cuota, no iniciamos otra llamada ni ocultamos el fallo.
        if (calls >= config.dailyLimit) throw error;
        if (config.debug) {
          logger.info('[Fixly IA]', {
            event: 'retry_scheduled',
            provider: config.provider,
            kind,
            nextAttempt: 2,
            status: error.status
          });
        }
        await delay(250);
      }
    }
  }

  /** Gestiona una consulta lógica, que puede incluir un reintento interno. */
  async function generate({
    kind, input, messages, maxTokens, parse, cacheable = true
  }) {
    // El hash cambia si cambia el contexto, el modelo o el tipo de operación.
    const key = createHash('sha256').update(JSON.stringify([
      kind, config.provider, config.model, input.context
    ])).digest('hex');
    // FAQ y recomendaciones reutilizan respuestas; el chat conserva su límite por sesión.
    if (cacheable) {
      const hit = cache.get(key);
      if (hit && hit.expires > now())
        return hit.value;
      cache.delete(key);
      if (pending.has(key))
        return pending.get(key);
    } else {
      for (const [id, s] of sessions)
        if (s.expires <= now())
          sessions.delete(id);
      const id = input.sessionId;
      const session = sessions.get(id) || {
        count: 0,
        expires: now() + 3600000
      };
      if (session.count >= 5)
        throw new AppError('Máximo de cinco consultas por sesión.', 429);
      if (!sessions.has(id) && sessions.size >= 2000)
        throw new AppError('Demasiadas sesiones.', 429);
      session.count++;
      sessions.set(id, session);
    }
    // Reservar antes de iniciar la llamada evita superar el límite concurrente.
    if (active >= 3) {
      throw new AppError('Asistente ocupado. Inténtalo más tarde.', 429);
    }
    active++;
    const task = (async () => {
      try {
        const result = await execute(messages, maxTokens, parse, kind);
        if (cacheable) {
          if (cache.size >= 200)
            cache.delete(cache.keys().next().value);
          cache.set(key, {
            value: result,
            expires: now() + config.ttl
          });
        }
        return result;
      } finally {
        // Liberar el cupo incluso si falla el proveedor o la validación.
        active--;
      }
    })();
    if (!cacheable)
      return task;
    pending.set(key, task);
    try {
      return await task;
    } finally {
      pending.delete(key);
    }
  }
  return {
    generate
  };
}
