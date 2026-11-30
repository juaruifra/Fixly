import { AppError } from './app-error.js';
const fail = (field) => {
  throw new AppError(`Campo inválido: ${field}`);
};
const object = (v, field) => {
  if (!v || typeof v !== 'object' || Array.isArray(v))
    fail(field);
  return v;
};
const text = (v, max, field, optional = false) => {
  if (optional && (v == null || v === ''))
    return '';
  if (typeof v !== 'string' || !v.trim() || v.length > max)
    fail(field);
  return v.trim();
};
const number = (v, min, field) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > 1e7)
    fail(field);
  return v;
};

/** Proyecta solo campos comerciales públicos; nunca reenvía imágenes o datos de usuario. */

export function validateBody(body, kind) {
  object(body, 'body');
  const s = object(body.service, 'service');
  const c = object(s.category, 'category');
  const slug = text(s.slug, 180, 'slug');
  if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(slug))
    fail('slug');
  if (!Array.isArray(body.variants) || body.variants.length < 1 || body.variants.length > 30)
    fail('variants (1-30)');
  // Solo se copian campos necesarios; los demás se descartan.
  const variants = body.variants.map(v => {
    object(v, 'variant');
    return {
      name: text(v.name, 120, 'variant.name'),
      description: text(v.description, 500, 'variant.description', true),
      duration: number(v.duration, 1, 'duration'),
      price: number(v.price, 0, 'price')
    };
  });
  // El mínimo se calcula a partir de las variantes, no del precio enviado.
  const context = {
    service: {
      slug,
      name: text(s.name, 200, 'name'),
      description: text(s.description, 2000, 'description', true),
      category: {
        name: text(c.name, 200, 'category.name')
      },
      priceFrom: Math.min(...variants.map(v => v.price))
    },
    variants
  };
  if (kind !== 'chat')
    return {
      context
    };
  // Las siguientes restricciones se aplican exclusivamente al chat.
  const question = text(body.question, 300, 'question');
  const history = body.history ?? [];
  if (!Array.isArray(history) || history.length > 10 || history.length % 2)
    fail('history');
  // Se exige alternancia usuario/asistente y se limita el tamaño del historial.
  const cleanHistory = history.map((m, i) => {
    object(m, 'history item');
    const role = i % 2 ? 'assistant' : 'user';
    if (m.role !== role)
      fail('history.role');
    return {
      role,
      content: text(m.content, 1000, 'history.content')
    };
  });
  const sessionId = text(body.sessionId, 80, 'sessionId');
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(sessionId))
    fail('sessionId');
  return {
    context,
    question,
    history: cleanHistory,
    sessionId
  };
}
