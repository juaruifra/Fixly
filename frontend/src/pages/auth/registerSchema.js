import { z } from "zod";

// Estas reglas reflejan el contrato del backend; la contraseña no se transforma.
export const registerSchema = z.object({
  name: z.string()
    .trim()
    .min(1, "El nombre es obligatorio.")
    .max(120, "El nombre no puede superar 120 caracteres."),
  email: z.string()
    .trim()
    .toLowerCase()
    .min(1, "El correo electrónico es obligatorio.")
    .email("Introduce un correo electrónico válido.")
    .max(254, "El correo electrónico no puede superar 254 caracteres."),
  password: z.string()
    .min(1, "La contraseña es obligatoria.")
    .superRefine((value, context) => {
      // El backend cuenta puntos de código Unicode, no unidades UTF-16.
      if (value && [...value].length < 8) {
        context.addIssue({ code: "custom", message: "La contraseña debe tener al menos 8 caracteres." });
      }
      // bcrypt limita bytes UTF-8; el mismo número de caracteres puede ocupar más bytes.
      if (new TextEncoder().encode(value).byteLength > 72) {
        context.addIssue({ code: "custom", message: "La contraseña no puede superar 72 bytes en UTF-8." });
      }
    }),
  confirmPassword: z.string().min(1, "Confirma la contraseña."),
}).refine((values) => values.password === values.confirmPassword, {
  path: ["confirmPassword"],
  message: "Las contraseñas no coinciden.",
});