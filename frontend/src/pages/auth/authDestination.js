// Mantiene el destino de salida igual para login y para visitas a /register autenticadas.
export function loginDestination(user) {
  return user?.role?.name === "ADMIN" ? "/services" : "/";
}