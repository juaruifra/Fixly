
import { aiApiService } from "@/services/aiApiService";

// Genera las cinco preguntas frecuentes con sus respuestas
// a partir de los datos del servicio y sus variantes.
export async function getAiFaq(context, signal) {
  const response = await aiApiService.post(
    "/faq",
    context,
    { signal },
  );

  return response.data;
}

// Envía una pregunta personalizada junto con el contexto,
// el identificador de sesión y el historial de conversación.
export async function sendAiQuestion(payload, signal) {
  const response = await aiApiService.post(
    "/chat",
    payload,
    { signal },
  );

  return response.data;
}
