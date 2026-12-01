
import { useEffect, useRef, useState } from "react";

import { sendAiQuestion } from "@/services/aiAssistantService";
import { buildAiContext } from "@/utils/buildAiContext";

const MAX_QUESTIONS = 5;
const MAX_LENGTH = 300;

export function useAiChat(detail, variants) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [used, setUsed] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [sessionId, setSessionId] = useState(
    () => crypto.randomUUID(),
  );

  const controllerRef = useRef(null);

  // Cancelamos cualquier petición pendiente al desmontar el chat.
  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  // Las preguntas sugeridas ya tienen respuesta.
  // No realizan peticiones ni consumen consultas personalizadas.
  function selectFaq(item) {
    if (controllerRef.current) return;

    setError("");

    setMessages((previous) => [
      ...previous,
      { role: "user", content: item.question },
      { role: "assistant", content: item.answer },
    ]);
  }

  async function sendQuestion() {
    const content = question.trim();

    if (
      !content ||
      content.length > MAX_LENGTH ||
      used >= MAX_QUESTIONS ||
      controllerRef.current ||
      variants.length === 0
    ) {
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;

    // Enviamos como máximo los cinco últimos pares de mensajes.
    const history = messages.slice(-10);

    setLoading(true);
    setError("");
    setQuestion("");

    // Contamos el intento porque el backend también puede
    // consumir una consulta aunque falle el proveedor.
    setUsed((previous) => previous + 1);

    setMessages((previous) => [
      ...previous,
      { role: "user", content },
    ]);

    try {
      const response = await sendAiQuestion(
        {
          ...buildAiContext(detail, variants),
          question: content,
          sessionId,
          history,
        },
        controller.signal,
      );

      if (controller.signal.aborted) return;

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: response.answer },
      ]);
    } catch (requestError) {
      if (controller.signal.aborted) return;

      // Retiramos la pregunta fallida para mantener un historial
      // formado siempre por pares de usuario y asistente.
      setMessages((previous) => previous.slice(0, -1));
      setQuestion(content);
      setError(requestError.message);
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  }

  // Reiniciamos la conversación con una nueva sesión local.
  function reset() {
    controllerRef.current?.abort();
    controllerRef.current = null;

    setSessionId(crypto.randomUUID());
    setMessages([]);
    setQuestion("");
    setUsed(0);
    setLoading(false);
    setError("");
  }

  return {
    messages,
    question,
    setQuestion,
    loading,
    error,
    remaining: MAX_QUESTIONS - used,
    maxLength: MAX_LENGTH,
    selectFaq,
    sendQuestion,
    reset,
  };
}
