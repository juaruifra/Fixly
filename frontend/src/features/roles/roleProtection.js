export function isEssentialRoleName(name) {
  const normalized = typeof name === "string" ? name.trim().toUpperCase() : "";
  return normalized === "ADMIN" || normalized === "CLIENT";
}
