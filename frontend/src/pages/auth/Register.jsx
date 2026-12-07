import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate } from "react-router-dom";

import { PageLoader } from "@/components/common/PageLoader";
import { loginDestination } from "@/pages/auth/authDestination";
import { registerSchema } from "@/pages/auth/registerSchema";
import { useAuth } from "@/providers/AuthProvider";
import { normalizeAxiosError } from "@/utils/errorHandler";

function registrationErrorMessage(error) {
  const normalized = normalizeAxiosError(error);
  const backendMessages = [normalized.message, ...normalized.details];
  if (backendMessages.some((message) => message === "Email already exists")) {
    return "Ya existe una cuenta con ese correo electrónico. Prueba a iniciar sesión.";
  }
  if (backendMessages.some((message) => message === "Client role is not available")) {
    return "No se pueden crear cuentas ahora porque el rol de cliente no está disponible.";
  }
  if (normalized.type === "timeout" || normalized.type === "network" || normalized.status >= 500) {
    return "No se pudo confirmar la creación de la cuenta. La solicitud podría haberse completado; comprueba el correo antes de volver a intentarlo.";
  }
  if (normalized.status === 400 || normalized.status === 422) {
    return "Los datos no superaron la validación. Revísalos e inténtalo de nuevo.";
  }
  if (normalized.status === 401 || normalized.status === 403) {
    return "No se pudo completar el registro. Comprueba la sesión y vuelve a intentarlo.";
  }
  return "No se pudo completar el registro. Inténtalo más tarde.";
}

// Formulario público; AuthProvider conserva el token solo tras comprobar /auth/me.
export default function Register() {
  const { status, user, signUp, restoreSession, sessionError } = useAuth();
  const [requestError, setRequestError] = useState(null);
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  async function submit(values) {
    if (submitting.current) return;
    submitting.current = true;
    setRequestError(null);
    try {
      await signUp({ name: values.name, email: values.email, password: values.password });
    } catch (error) {
      setRequestError({
        message: error?.accountCreated
          ? "La cuenta se ha creado, pero no se pudo verificar la sesión. Inicia sesión para continuar."
          : registrationErrorMessage(error),
        accountCreated: Boolean(error?.accountCreated),
      });
    } finally {
      // Se retiran secretos del estado del formulario incluso cuando falla la API.
      resetField("password");
      resetField("confirmPassword");
      submitting.current = false;
    }
  }

  if (status === "checking") return <PageLoader />;
  if (status === "authenticated") return <Navigate to={loginDestination(user)} replace />;

  return (
    <div className="login-page">
      <section className="card login-content">
        <div className="login-heading"><h1>Crear cuenta</h1></div>
        {status === "unavailable" ? (
          <div className="auth-session-unavailable">
            <p role="alert">{sessionError || "No se pudo comprobar la sesión actual."}</p>
            <button className="button button-secondary" type="button" onClick={restoreSession}>
              Reintentar sesión
            </button>
          </div>
        ) : (
          <>
            <form className="login-form" onSubmit={handleSubmit(submit)} noValidate>
              <label htmlFor="register-name">
                <span>Nombre</span>
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "register-name-error" : undefined}
                  {...register("name")}
                />
                {errors.name && <small id="register-name-error" className="field-error">{errors.name.message}</small>}
              </label>
              <label htmlFor="register-email">
                <span>Correo electrónico</span>
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "register-email-error" : undefined}
                  {...register("email")}
                />
                {errors.email && <small id="register-email-error" className="field-error">{errors.email.message}</small>}
              </label>
              <label htmlFor="register-password">
                <span>Contraseña</span>
                <input
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "register-password-error" : undefined}
                  {...register("password")}
                />
                {errors.password && <small id="register-password-error" className="field-error">{errors.password.message}</small>}
              </label>
              <label htmlFor="register-confirm-password">
                <span>Confirmar contraseña</span>
                <input
                  id="register-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined}
                  {...register("confirmPassword")}
                />
                {errors.confirmPassword && <small id="register-confirm-password-error" className="field-error">{errors.confirmPassword.message}</small>}
              </label>
              {requestError && (
                <p className="field-error" role="alert">
                  {requestError.message}{" "}
                  {requestError.accountCreated && <Link to="/login">Iniciar sesión</Link>}
                </p>
              )}
              <button className="button" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creando cuenta…" : "Crear cuenta"}
              </button>
            </form>
            <p className="auth-form-switch">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
          </>
        )}
      </section>
    </div>
  );
}