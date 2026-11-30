import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config/env.js';
import { createAiRuntime } from '../src/services/ai-runtime.service.js';
import { createFaqService, parseChat } from '../src/services/faq.service.js';
import { createProvider } from '../src/services/provider.service.js';

const input = {
  context: { variants: [{ price: 40, duration: 120 }] },
  sessionId: 'prueba-fase32',
  question: '¿Hay antelación mínima?',
  history: []
};

test('modelo predeterminado y limpieza configurable', () => {
  assert.equal(readConfig({}).model, 'openai/gpt-oss-120b');
  assert.equal(readConfig({}).clearConsole, false);
  assert.equal(readConfig({ AI_DEBUG_CLEAR_CONSOLE: 'true' }).clearConsole, true);
  assert.throws(() => readConfig({ AI_DEBUG_CLEAR_CONSOLE: 'yes' }));
});

test('formatea euros sin cambiar el importe', () => {
  assert.equal(parseChat('{"answer":"€40 y €12,50"}').answer, '40 € y 12,50 €');
});

test('acepta una negación prudente con una cifra ajena al catálogo', async () => {
  const answer = 'No consta que debas reservar con 24 horas de antelación.';
  const runtime = createAiRuntime(readConfig({}), async () => JSON.stringify({ answer }));
  assert.equal((await createFaqService(runtime).answerQuestion(input)).answer, answer);
});

test('limpia una vez y relaciona los dos intentos sin registrar contenido', async () => {
  const events = [];
  const logger = {
    clear: () => events.push('clear'),
    info: (_label, data) => events.push(data)
  };
  const config = { ...readConfig({}), debug: true, clearConsole: true, key: 'fake' };
  let calls = 0;
  const provider = createProvider(config, async () => {
    calls++;
    return new Response(JSON.stringify({ choices: [{ message: {
      content: calls === 1 ? '{}' : '{"answer":"texto privado"}'
    } }] }));
  }, logger);
  const runtime = createAiRuntime(config, provider, Date.now, logger);
  await createFaqService(runtime).answerQuestion(input);
  assert.equal(events.filter(e => e === 'clear').length, 1);
  assert.deepEqual(events.filter(e => e.event === 'response_received').map(e => e.attempt), [1, 2]);
  assert.ok(events.filter(e => e !== 'clear').every(e => e.requestId === 1));
  assert.ok(events.some(e => e.event === 'attempt_failed'));
  assert.ok(events.some(e => e.event === 'attempt_succeeded'));
  assert.ok(!JSON.stringify(events).includes('texto privado'));
});

test('no limpia mientras otra consulta está activa ni con diagnóstico apagado', async () => {
  for (const debug of [true, false]) {
    let clears = 0;
    const logger = { clear: () => clears++, info: () => {} };
    const runtime = createAiRuntime({ ...readConfig({}), debug, clearConsole: true },
      async () => '{"answer":"ok"}', Date.now, logger);
    const agent = createFaqService(runtime);
    await Promise.all([agent.answerQuestion(input), agent.answerQuestion(input)]);
    assert.equal(clears, debug ? 1 : 0);
  }
});
