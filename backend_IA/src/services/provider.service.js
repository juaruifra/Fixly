import { AppError } from '../utils/app-error.js';

/**
 * Crea la función que comunica ambos agentes con el proveedor de IA.
 * fetchImpl permite simular las peticiones en las pruebas sin gastar cuota.
 * logger permite comprobar los diagnósticos sin escribir en la terminal.
 */
export function createProvider(config, fetchImpl = fetch, logger = console) {
  /**
   * Registra únicamente datos técnicos seleccionados. Nunca registra claves,
   * preguntas, respuestas completas ni razonamientos del modelo.
   */
  function diagnose(event, details = {}, trace = {}) {
    if (!config.debug) return;

    logger.info('[Fixly IA]', {
      event,
      ...trace,
      provider: config.provider,
      requestedModel: config.model,
      ...details
    });
  }

  /**
   * Envía los mensajes al proveedor y devuelve el texto generado.
   * maxTokens limita la generación; los agentes validan después su JSON.
   */
  return async function complete(messages, maxTokens, trace = {}) {
    if (!config.key) {
      throw new AppError('Falta configurar la clave del proveedor de IA.', 503);
    }

    // Destinos fijos: el cliente no puede elegir una URL arbitraria.
    const url = config.provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

    const payload = {
      model: config.model,
      messages,
      max_tokens: maxTokens,
      temperature: 0.3,
      response_format: {
        type: 'json_object'
      }
    };

    if (config.provider === 'groq' && config.model.startsWith('openai/gpt-oss')) {
      payload.reasoning_effort = 'low';
    }

    const started = Date.now();
    const elapsed = () => Date.now() - started;

    try {
      // La clave viaja únicamente del servidor al proveedor.
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(config.timeout)
      });

      // Un error HTTP puede contener datos privados. Solo extraemos su código
      // técnico si tiene un formato seguro; no mostramos el mensaje original.
      if (!response.ok) {
        const body = typeof response.json === 'function'
          ? await response.json().catch(() => null)
          : null;
        const code = body?.error?.code;
        diagnose('http_error', {
          status: response.status,
          code: typeof code === 'number' ||
            (typeof code === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(code))
            ? code : undefined,
          elapsedMs: elapsed()
        }, trace);

        if (response.status === 429) {
          throw new AppError('Cuota de IA agotada temporalmente.', 429);
        }
        if ([401, 403, 402].includes(response.status)) {
          throw new AppError(
            'Proveedor de IA no disponible: revisar clave, permisos o cuota.',
            503
          );
        }
        // Solo repetimos fallos transitorios o un fallo explícito de JSON.
        const retryable = [408, 500, 502, 503, 504].includes(response.status)
          || (response.status === 400 && code === 'json_validate_failed');
        throw new AppError(
          'El proveedor de IA no pudo responder.', 502, retryable
        );
      }

      const data = await response.json();
      const choice = data.choices?.[0];
      const content = choice?.message?.content;
      const hasContent = typeof content === 'string' && Boolean(content.trim());

      // Incluso un HTTP 200 puede contener una respuesta vacía. Registramos
      // ese caso por separado para distinguirlo de los errores HTTP.
      diagnose(hasContent ? 'response_received' : 'empty_response', {
        actualModel: data.model,
        finishReason: choice?.finish_reason,
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
        reasoningTokens: data.usage?.completion_tokens_details?.reasoning_tokens,
        elapsedMs: elapsed()
      }, trace);

      if (!hasContent) {
        throw new AppError('Respuesta vacía de IA.', 502, true);
      }
      return content;
    } catch (error) {
      if (error instanceof AppError) throw error;

      const timedOut = ['TimeoutError', 'AbortError'].includes(error.name);
      diagnose(timedOut ? 'timeout' : 'communication_error', {
        elapsedMs: elapsed()
      }, trace);

      if (timedOut) {
        throw new AppError('Tiempo de espera de IA agotado.', 504, true);
      }
      throw new AppError('No se pudo comunicar con el proveedor de IA.', 502, true);
    }
  };
}
