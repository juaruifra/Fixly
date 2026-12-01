
import { useEffect, useState } from "react";

import { getAiFaq } from "@/services/aiAssistantService";
import { buildAiContext } from "@/utils/buildAiContext";

export function useAiFaq(detail, variants) {
  const [state, setState] = useState({
    status: "loading",
    questions: [],
  });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    // No solicitamos preguntas si no hay variantes disponibles.
    if (variants.length === 0) {
      setState({
        status: "unavailable",
        questions: [],
      });

      return;
    }

    setState({
      status: "loading",
      questions: [],
    });

    // Preparamos únicamente los datos que necesita la IA.
    const context = buildAiContext(detail, variants);

    getAiFaq(context, controller.signal)
      .then((response) => {
        // Ignoramos respuestas de peticiones canceladas.
        if (controller.signal.aborted) return;

        setState({
          status: "ready",
          questions: response.questions,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          status: "error",
          questions: [],
          error: error.message,
        });
      });

    // Cancelamos la espera al abandonar el servicio
    // o cuando se inicia una nueva petición.
    return () => controller.abort();
  }, [detail, variants, attempt]);

  return {
    ...state,
    retry: () => setAttempt((value) => value + 1),
  };
}
