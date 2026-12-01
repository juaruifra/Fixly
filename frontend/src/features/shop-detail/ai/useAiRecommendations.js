
import { useEffect, useState } from "react";

import { getAiRecommendations } from "@/services/aiAdvisorService";
import { buildAiContext } from "@/utils/buildAiContext";

export function useAiRecommendations(detail, variants) {
  const [state, setState] = useState({
    status: "loading",
    recommendations: [],
  });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    if (variants.length === 0) {
      setState({
        status: "unavailable",
        recommendations: [],
      });
      return;
    }

    setState({
      status: "loading",
      recommendations: [],
    });

    const context = buildAiContext(detail, variants);

    getAiRecommendations(context, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;

        setState({
          status: "ready",
          recommendations: response.recommendations,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          status: "error",
          recommendations: [],
          error: error.message,
        });
      });

    // Cancelamos la espera al abandonar el servicio.
    return () => controller.abort();
  }, [detail, variants, attempt]);

  return {
    ...state,
    retry: () => setAttempt((value) => value + 1),
  };
}
