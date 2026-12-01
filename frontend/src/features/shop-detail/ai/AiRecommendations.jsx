
import { Lightbulb, Sparkles } from "lucide-react";

import { useAiRecommendations } from "./useAiRecommendations";

export default function AiRecommendations({ detail, variants }) {
  const advisor = useAiRecommendations(detail, variants);

  return (
    <section className="fixly-ai-section">
      <h2 className="fixly-ai-heading">
        <Sparkles aria-hidden="true" />
        Recomendaciones para ti
      </h2>

      <p className="fixly-ai-muted">
        Consejos generados por nuestro asesor de IA para
        ayudarte a elegir y preparar este servicio.
      </p>

      {advisor.status === "loading" && (
        <p role="status">Generando recomendaciones...</p>
      )}

      {advisor.status === "error" && (
        <div className="fixly-ai-error">
          <p>{advisor.error}</p>

          <button type="button" onClick={advisor.retry}>
            Reintentar
          </button>
        </div>
      )}

      {advisor.status === "unavailable" && (
        <p>No hay recomendaciones disponibles.</p>
      )}

      {advisor.status === "ready" && (
        <div className="fixly-ai-recommendations">
          {advisor.recommendations.map((item) => (
            <article
              className="fixly-ai-recommendation"
              key={item.title}
            >
              <Lightbulb size={24} aria-hidden="true" />

              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      )}

      <p className="fixly-ai-disclaimer">
        Recomendaciones orientativas generadas por IA.
      </p>
    </section>
  );
}
