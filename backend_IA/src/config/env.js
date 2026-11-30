/** Lee configuración sin exponer claves ni permitir destinos arbitrarios. */

export function readConfig(env = process.env) {
  // Los valores de entorno son cadenas: se convierten y validan aquí.
  const integer = (key, fallback, min, max) => {
    const value = Number(env[key] ?? fallback);
    if (!Number.isInteger(value) || value < min || value > max)
      throw new Error(`Configuración inválida: ${key}`);
    return value;
  };
  const provider = env.AI_PROVIDER || 'groq';
  if (![
    'groq', 'openrouter'
  ].includes(provider))
    throw new Error('AI_PROVIDER inválido');
  // OpenRouter requiere un identificador explícitamente gratuito.
  const model = provider === 'groq'
    ? env.GROQ_MODEL || 'openai/gpt-oss-120b'
    : env.OPENROUTER_MODEL || 'openrouter/free';
  if (provider === 'openrouter' && model !== 'openrouter/free' && !/^[\w.-]+\/[\w.-]+:free$/.test(model))
    throw new Error('OpenRouter: solo modelos gratuitos');
  if (provider === 'groq' && !/^[\w./-]+$/.test(model))
    throw new Error('GROQ_MODEL inválido');
  // El diagnóstico está desactivado por defecto y no cambia las respuestas HTTP.
  const debug = env.AI_DEBUG ?? 'false';
  if (!['true', 'false'].includes(debug)) {
    throw new Error('AI_DEBUG debe ser true o false');
  }
  // Limpiar la terminal es opcional y solo tiene efecto con diagnóstico activo.
  const clearConsole = env.AI_DEBUG_CLEAR_CONSOLE ?? 'false';
  if (!['true', 'false'].includes(clearConsole)) {
    throw new Error('AI_DEBUG_CLEAR_CONSOLE debe ser true o false');
  }
  return {
    clearConsole: clearConsole === 'true',
    debug: debug === 'true',
    provider,
    model,
    key: (provider === 'groq' ? env.GROQ_API_KEY : env.OPENROUTER_API_KEY)?.trim(),
    port: integer('PORT', 3001, 1, 65535),
    host: env.HOST || '127.0.0.1',
    origin: env.CORS_ORIGIN || 'http://localhost:4200',
    timeout: integer('AI_TIMEOUT_MS', 30000, 1000, 120000),
    ttl: integer('AI_CACHE_TTL_MS', 86400000, 1000, 86400000),
    dailyLimit: integer('AI_DAILY_LIMIT', 40, 1, 1000)
  };
}
