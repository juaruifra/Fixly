import { apiService } from "@/services/apiService";

// Comprueba las credenciales usando el endpoint de autenticación existente.
export async function login(credentials) {
  const { data } = await apiService.post("/auth/login", credentials);
  return data;
}

/**
 * Registra un cliente a través del API Gateway sin aceptar campos de control del servidor.
 * @param {{name:string,email:string,password:string}} customer - Datos públicos del formulario.
 * @returns {Promise<{user:Object,token:string}>} Respuesta de autenticación del backend.
 */
export async function registerClient({ name, email, password }) {
  const { data } = await apiService.post("/auth/register", { name, email, password });
  return data;
}

// /auth/me comprueba el token y devuelve la identidad vigente.
export async function getCurrentUser(token) {
  const { data } = await apiService.get("/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

// El endpoint siempre cambia la contraseña de la sesión autenticada.
export async function changeOwnPassword(currentPassword, newPassword) {
  await apiService.patch("/auth/password", { currentPassword, newPassword });
}

export async function logout() {
  await apiService.post("/auth/logout");
}

export async function updateOwnProfile(profileData) {
  const { data } = await apiService.patch("/auth/me", profileData);
  return data;
}