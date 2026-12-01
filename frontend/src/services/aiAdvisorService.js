
import { aiApiService } from "@/services/aiApiService";

// Genera tres recomendaciones personalizadas a partir
// de los datos del servicio y sus variantes disponibles.
export async function getAiRecommendations(context, signal) {
  const response = await aiApiService.post(
    "/recommendations",
    context,
    { signal },
  );

  return response.data;
}
