import axios from "axios";

import { normalizeAxiosError } from "@/utils/errorHandler";

// Dirección base del backend dedicado a los agentes de IA.
const baseURL =
  import.meta.env.VITE_AI_API_URL ||
  "http://localhost:3001/api/ai";

// Instancia independiente de Axios para las peticiones de IA.
// Ampliamos el tiempo de espera porque el backend puede
// realizar un segundo intento si falla el primero.
export const aiApiService = axios.create({
  baseURL,
  timeout: 65000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Reutilizamos la gestión de errores del frontend principal.
// Conservamos las cancelaciones para poder interrumpir
// peticiones cuando el usuario cambia de servicio.
aiApiService.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    return Promise.reject(normalizeAxiosError(error));
  },
);