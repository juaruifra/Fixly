
import { useEffect, useRef, useState } from "react";

import {
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";

import { useAiFaq } from "./useAiFaq";
import { useAiChat } from "./useAiChat";

export default function AiAssistant({ detail, variants }) {
  const faq = useAiFaq(detail, variants);
  const chat = useAiChat(detail, variants);

  const [open, setOpen] = useState(false);
  const messagesRef = useRef(null);

  // Desplazamos el chat hasta el último mensaje recibido.
  useEffect(() => {
    const element = messagesRef.current;

    if (open && element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [open, chat.messages, chat.loading]);

  function handleFaq(item) {
    chat.selectFaq(item);
    setOpen(true);
  }

  function handleSubmit(event) {
    event.preventDefault();
    chat.sendQuestion();
  }

  return (
    <section className="fixly-ai-section">
      <h2 className="fixly-ai-heading">
        <Sparkles aria-hidden="true" />
        Pregunta a nuestro asistente
      </h2>

      <p className="fixly-ai-muted">
        Resuelve tus dudas sobre este servicio con ayuda
        de nuestra inteligencia artificial.
      </p>

      {faq.status === "loading" && (
        <p role="status">Generando preguntas sugeridas...</p>
      )}

      {faq.status === "error" && (
        <div className="fixly-ai-error">
          <p>{faq.error}</p>
          <button type="button" onClick={faq.retry}>
            Reintentar
          </button>
        </div>
      )}

      {faq.status === "unavailable" && (
        <p>No hay preguntas sugeridas disponibles.</p>
      )}

      {faq.status === "ready" && (
        <div className="fixly-ai-suggestions">
          {faq.questions.map((item) => (
            <button
              type="button"
              key={item.question}
              disabled={chat.loading}
              onClick={() => handleFaq(item)}
            >
              {item.question}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        className="fixly-ai-launcher"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-controls="fixly-ai-chat"
      >
        <MessageCircle size={20} aria-hidden="true" />
        Asistente IA
      </button>

      {open && (
        <aside
          id="fixly-ai-chat"
          className="fixly-ai-chat"
          aria-label="Asistente de Fixly"
        >
          <header className="fixly-ai-chat-header">
            <Sparkles size={20} aria-hidden="true" />

            <strong>Asistente Fixly</strong>

            <button
              type="button"
              onClick={chat.reset}
              title="Reiniciar conversación"
              aria-label="Reiniciar conversación"
            >
              <RotateCcw size={18} />
            </button>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar asistente"
            >
              <X size={20} />
            </button>
          </header>

          <div
            className="fixly-ai-messages"
            ref={messagesRef}
            role="log"
            aria-live="polite"
          >
            {chat.messages.length === 0 && (
              <p className="fixly-ai-message assistant">
                ¡Hola! Puedo ayudarte a resolver dudas sobre
                {` ${detail.name}.`}
              </p>
            )}

            {chat.messages.map((message, index) => (
              <p
                key={index}
                className={`fixly-ai-message ${message.role}`}
              >
                {message.content}
              </p>
            ))}

            {chat.loading && (
              <p className="fixly-ai-message assistant">
                Preparando respuesta...
              </p>
            )}
          </div>

          <div className="fixly-ai-chat-footer">
            {chat.error && (
              <p className="fixly-ai-error" role="alert">
                {chat.error}
              </p>
            )}

            <p className="fixly-ai-muted">
              Consultas disponibles: {chat.remaining} de 5
            </p>

            {chat.remaining === 0 && (
              <p>
                Has alcanzado el límite de esta conversación.
              </p>
            )}

            <form
              className="fixly-ai-form"
              onSubmit={handleSubmit}
            >
              <input
                type="text"
                aria-label="Escribe tu pregunta"
                placeholder="Escribe tu pregunta..."
                value={chat.question}
                maxLength={chat.maxLength}
                onChange={(event) =>
                  chat.setQuestion(event.target.value)
                }
                disabled={
                  chat.loading ||
                  chat.remaining === 0 ||
                  variants.length === 0
                }
              />

              <button
                type="submit"
                aria-label="Enviar pregunta"
                disabled={
                  chat.loading ||
                  chat.remaining === 0 ||
                  variants.length === 0 ||
                  !chat.question.trim()
                }
              >
                <Send size={18} />
              </button>
            </form>

            <p className="fixly-ai-disclaimer">
              Las respuestas de IA son orientativas.
              Consulta los datos oficiales del servicio.
              No compartas información personal.
            </p>
          </div>
        </aside>
      )}
    </section>
  );
}
