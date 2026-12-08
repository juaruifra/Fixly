export const ESSENTIAL_ROLE_NAMES = Object.freeze(["ADMIN", "CLIENT"]);

export function normalizeRoleName(name) {
  return typeof name === "string" ? name.trim().toUpperCase() : "";
}

export function isEssentialRoleName(name) {
  return ESSENTIAL_ROLE_NAMES.includes(normalizeRoleName(name));
}
