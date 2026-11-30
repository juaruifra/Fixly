import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config/env.js';
import { validateBody } from '../src/utils/validation.js';
import { createAiRuntime } from '../src/services/ai-runtime.service.js';
import { createFaqService, parseFaq, parseChat } from '../src/services/faq.service.js';
import { createRecommendationsService, parseRecommendations } from '../src/services/recommendations.service.js';

// Ambos agentes comparten la misma infraestructura en las pruebas.
function createAgents(config, complete, now) {
  const runtime = createAiRuntime(config, complete, now);
  return { ...createFaqService(runtime), ...createRecommendationsService(runtime) };
}
import { createProvider } from '../src/services/provider.service.js';
import { example } from '../src/config/swagger.js';
const config = readConfig({});
const input = validateBody(example, 'faq');
const faq = JSON.stringify({
  questions: Array.from(
    {
      length: 5
    },
    (_, i) => ({
      question: `Pregunta ${i}`,
      answer: 'Respuesta'
    })
  )
});

test(
  'bloquea modelos OpenRouter de pago',
  () => assert.throws(() => readConfig({
    AI_PROVIDER: 'openrouter',
    OPENROUTER_MODEL: 'openai/gpt-4o'
  }))
);

test(
  'proyecta contexto y calcula mínimo',
  () => {
    const v = validateBody(
      {
        ...example,
        service: {
          ...example.service,
          images: [
            'x'
          ],
          priceFrom: 999
        }
      },
      'faq'
    );
    assert.equal(v.context.service.priceFrom, 40);
    assert.equal(v.context.service.images, undefined);
  }
);

test(
  'rechaza contexto y preguntas inválidos',
  () => {
    assert.throws(() => validateBody({
      ...example,
      variants: []
    }, 'faq'));
    assert.throws(() => validateBody({
      ...example,
      question: 'x'.repeat(301)
    }, 'chat'));
  }
);

test(
  'valida cantidades y JSON',
  () => {
    assert.equal(parseFaq(faq).questions.length, 5);
    assert.throws(() => parseFaq('{}'));
    assert.throws(() => parseChat('no JSON'));
  }
);

test(
  'caché, concurrencia, cambio de contexto y expiración',
  async () => {
    let calls = 0, time = 0;
    const svc = createAgents({
      ...config,
      ttl: 1000
    }, async () => {
      calls++;
      return faq;
    }, () => time);
    await Promise.all([
      svc.generateQuestions(input), svc.generateQuestions(input)
    ]);
    await svc.generateQuestions(input);
    assert.equal(calls, 1);
    await svc.generateQuestions(
      validateBody(
        {
          ...example,
          variants: [
            {
              ...example.variants[0],
              price: 50
            }
          ]
        },
        'faq'
      )
    );
    assert.equal(calls, 2);
    time = 1001;
    await svc.generateQuestions(input);
    assert.equal(calls, 3);
  }
);

test(
  'cinco consultas por sesión',
  async () => {
    const svc = createAgents(config, async () => '{"answer":"ok"}');
    const chat = validateBody({
      ...example,
      question: 'Precio?',
      sessionId: 'session-123456789'
    }, 'chat');
    for (let i = 0; i < 5; i++)
      await svc.answerQuestion(chat);
    await assert.rejects(svc.answerQuestion(chat), {
      status: 429
    });
  }
);

test(
  'cuota diaria',
  async () => {
    const svc = createAgents({
      ...config,
      dailyLimit: 1
    }, async () => faq);
    await svc.generateQuestions(input);
    await assert.rejects(svc.generateRecommendations(input), {
      status: 429
    });
  }
);

test(
  'proveedor simulado y error 429',
  async () => {
    const provider = createProvider(
      {
        ...config,
        key: 'fake'
      },
      async (url, options) => {
        assert.match(url, /api.groq.com/);
        assert.equal(JSON.parse(options.body).model, config.model);
        return {
          ok: true,
          json: async () => ({
            choices: [
              {
                message: {
                  content: faq
                }
              }
            ]
          })
        };
      }
    );
    assert.equal(await provider([], 100), faq);
    await assert.rejects(
      createProvider({
        ...config,
        key: 'fake'
      }, async () => ({
        ok: false,
        status: 429
      }))([], 100),
      {
        status: 429
      }
    );
  }
);

test(
  'OpenRouter simulado',
  async () => {
    const c = readConfig({
      AI_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: 'fake'
    });
    const p = createProvider(
      c,
      async (url, o) => {
        assert.match(url, /openrouter.ai/);
        assert.equal(JSON.parse(o.body).model, 'openrouter/free');
        return {
          ok: true,
          json: async () => ({
            choices: [
              {
                message: {
                  content: '{}'
                }
              }
            ]
          })
        };
      }
    );
    assert.equal(await p([], 100), '{}');
  }
);

// Verifica que las recomendaciones tienen contrato propio y caché independiente.
test('recomendaciones válidas y caché separada de FAQ', async () => {
  const recommendations = JSON.stringify({
    recommendations: Array.from({ length: 3 }, (_, i) => ({
      title: `Consejo ${i}`,
      description: 'Descripción orientativa'
    }))
  });
  let calls = 0;
  const agents = createAgents(config, async (_messages, maxTokens) => {
    calls++;
    return maxTokens === 1800 ? faq : recommendations;
  });
  await agents.generateQuestions(input);
  const result = await agents.generateRecommendations(input);
  assert.equal(result.recommendations.length, 3);
  await agents.generateRecommendations(input);
  assert.equal(calls, 2);
  assert.throws(() => parseRecommendations(faq));
});

// El diagnóstico distingue una respuesta vacía de un error HTTP sin red real.
test('diagnóstico de respuesta vacía sin registrar conversación', async () => {
  const logs = [];
  const provider = createProvider(
    { ...config, key: 'clave-privada', debug: true },
    async () => new Response(JSON.stringify({
      model: 'modelo-prueba',
      choices: [{ finish_reason: 'stop', message: { content: '' } }]
    })),
    { info: (...args) => logs.push(args) }
  );
  await assert.rejects(provider([], 800), /Respuesta vacía/);
  assert.equal(logs[0][1].event, 'empty_response');
  assert.equal(logs[0][1].actualModel, 'modelo-prueba');
  assert.ok(!JSON.stringify(logs).includes('clave-privada'));
});

test('diagnóstico HTTP registra código pero no el cuerpo privado', async () => {
  const logs = [];
  const provider = createProvider(
    { ...config, key: 'prueba', debug: true },
    async () => new Response(JSON.stringify({
      error: { code: 'json_validate_failed', message: 'texto privado' }
    }), { status: 400 }),
    { info: (...args) => logs.push(args) }
  );
  await assert.rejects(provider([], 800), /no pudo responder/);
  assert.equal(logs[0][1].status, 400);
  assert.equal(logs[0][1].code, 'json_validate_failed');
  assert.ok(!JSON.stringify(logs).includes('texto privado'));
});

test('diagnóstico desactivado por defecto', () => {
  assert.equal(readConfig({}).debug, false);
  assert.equal(readConfig({ AI_DEBUG: 'true' }).debug, true);
  assert.throws(() => readConfig({ AI_DEBUG: 'incorrecto' }));
});

// Simulamos un fallo recuperable sin utilizar una cuenta real de IA.
test('reintenta JSON inválido y guarda solo la respuesta válida', async () => {
  let calls = 0;
  const agents = createAgents(config, async () => {
    calls++;
    return calls === 1 ? '{}' : faq;
  });
  await agents.generateQuestions(input);
  await agents.generateQuestions(input);
  assert.equal(calls, 2);
});

test('no supera la cuota diaria al reintentar', async () => {
  let calls = 0;
  const agents = createAgents({ ...config, dailyLimit: 1 }, async () => {
    calls++;
    return '{}';
  });
  await assert.rejects(agents.generateQuestions(input), { status: 502 });
  assert.equal(calls, 1);
});

test('dos fallos consecutivos no se guardan en caché', async () => {
  let calls = 0;
  const agents = createAgents(config, async () => {
    calls++;
    return calls <= 2 ? '{}' : faq;
  });
  await assert.rejects(agents.generateQuestions(input), { status: 502 });
  await agents.generateQuestions(input);
  assert.equal(calls, 3);
});

test('no reintenta errores de cuota, clave ni HTTP 400 genérico', async () => {
  for (const status of [429, 401, 403, 402, 400]) {
    let calls = 0;
    const provider = createProvider({ ...config, key: 'fake' }, async () => {
      calls++;
      return new Response('{}', { status });
    });
    const agents = createAgents(config, provider);
    await assert.rejects(agents.generateQuestions(input));
    assert.equal(calls, 1);
  }
});

test('reintenta respuesta vacía, HTTP 503 y error explícito de JSON', async () => {
  const failures = [
    () => new Response('{"choices":[]}'),
    () => new Response('{}', { status: 503 }),
    () => new Response('{"error":{"code":"json_validate_failed"}}', {
      status: 400
    })
  ];
  for (const failure of failures) {
    let calls = 0;
    const provider = createProvider({ ...config, key: 'fake' }, async () => {
      calls++;
      return calls === 1 ? failure() : new Response(JSON.stringify({
        choices: [{ message: { content: faq } }]
      }));
    });
    await createAgents(config, provider).generateQuestions(input);
    assert.equal(calls, 2);
  }
});

test('un reintento no consume otra pregunta de la sesión', async () => {
  let calls = 0;
  const agents = createAgents(config, async () => {
    calls++;
    return calls === 1 ? '{}' : '{"answer":"ok"}';
  });
  const chat = validateBody({
    ...example, question: 'Precio?', sessionId: 'session-retry-123'
  }, 'chat');
  for (let i = 0; i < 5; i++) await agents.answerQuestion(chat);
  await assert.rejects(agents.answerQuestion(chat), { status: 429 });
  assert.equal(calls, 6);
});
