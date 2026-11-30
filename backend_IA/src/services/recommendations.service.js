import { buildMessages } from './recommendations.prompt.js';
import { parseJson, validateItems } from '../utils/ai-output.js';

/** Exige tres recomendaciones distintas con título y descripción. */
export function parseRecommendations(raw) {
  return {
    recommendations: validateItems(parseJson(raw)?.recommendations, 3, 'title', 'description')
  };
}

/** Agente asesor: ofrece consejos orientativos sin ejecutar contrataciones. */
export function createRecommendationsService(runtime) {
  function generateRecommendations(input) {
    // Comparte cuota y caché con FAQ, pero usa su propio prompt y validador.
    return runtime.generate({
      kind: 'recommendations',
      input,
      messages: buildMessages('recommendations', input),
      maxTokens: 1200,
      // Validamos la estructura, no el significado del texto.
      parse: parseRecommendations
    });
  }

  return { generateRecommendations };
}
