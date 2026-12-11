import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router";
import { updatePasswordPath } from "./client";
import type { AuthClient } from "./client";

const networkMessage =
  "No hay conexión a internet. Revisá tu red y probá de nuevo.";

function LogoPlaceholder() {
  return <p className="text-3xl font-semibold">NutriFree</p>;
}

export function AccessCard({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <section className="w-full max-w-md space-y-6 rounded-xl border border-[#D9D2BC] bg-white p-6 sm:p-8">
        <LogoPlaceholder />
        {children}
      </section>
    </main>
  );
}

function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return (
    <>
      {error && (
        <p role="alert" className="rounded-lg bg-[#FBEAEA] p-3 text-[#B42318]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-[#E7F0ED] p-3">
          {notice}
        </p>
      )}
    </>
  );
}

export function Login({
  client,
  expired,
}: {
  client: AuthClient;
  expired: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await client.auth.signInWithPassword({
        email: email.trim(),
        password: String(values.get("password") ?? ""),
      });
      if (result.error) {
        setError(
          isAuthRetryableFetchError(result.error)
            ? networkMessage
            : "El correo o la contraseña no son correctos.",
        );
      }
    } catch {
      setError(networkMessage);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Ingresá al consultorio</h1>
      <Feedback
        error={error}
        notice={
          expired
            ? "Tu sesión se cerró por seguridad. Ingresá de nuevo."
            : undefined
        }
      />
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span>Correo</span>
          <input
            className="field"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <div>
          <label htmlFor="password">Contraseña</label>
          <div className="flex items-end gap-2">
            <input
              id="password"
              className="field min-w-0"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              required
            />
            <button
              className="secondary"
              type="button"
              aria-controls="password"
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>
        <button className="primary w-full" disabled={busy}>
          {busy ? "Ingresando…" : "Entrar"}
        </button>
        <Link to="/login/recuperar" state={{ email }}>
          Olvidé mi contraseña
        </Link>
      </form>
    </>
  );
}

export function RecoverPassword({
  client,
  initialEmail,
}: {
  client: AuthClient;
  initialEmail: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: new URL(updatePasswordPath, window.location.origin).href,
      });
      if (isAuthRetryableFetchError(error)) setError(networkMessage);
      else setSent(true);
    } catch {
      setError(networkMessage);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Recuperá tu contraseña</h1>
      <Feedback
        error={error}
        notice={
          sent
            ? "Si el correo está habilitado, vas a recibir un enlace para continuar."
            : undefined
        }
      />
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          Correo
          <input
            className="field"
            name="email"
            type="email"
            autoComplete="username"
            required
            defaultValue={initialEmail}
          />
        </label>
        <button className="primary w-full" disabled={busy}>
          {busy ? "Enviando…" : "Enviar enlace"}
        </button>
        <Link to="/login">Volver al ingreso</Link>
      </form>
    </>
  );
}

export function UpdatePassword({
  client,
  onDone,
}: {
  client: AuthClient;
  onDone: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setBusy(true);
    setError("");
    try {
      const result = await client.auth.updateUser({ password });
      if (result.error) {
        setError(
          isAuthRetryableFetchError(result.error)
            ? networkMessage
            : "No se pudo guardar la contraseña. Usá una contraseña nueva de al menos ocho caracteres.",
        );
      } else {
        await onDone();
      }
    } catch {
      setError(networkMessage);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Elegí tu contraseña</h1>
      <Feedback error={error} />
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          Contraseña nueva
          <input
            className="field"
            name="password"
            type="password"
            minLength={8}
            autoComplete="new-password"
            required
          />
        </label>
        <button className="primary w-full" disabled={busy}>
          {busy ? "Guardando…" : "Guardar contraseña"}
        </button>
      </form>
    </>
  );
}

export function VerifyTotp({
  client,
  factorId,
}: {
  client: AuthClient;
  factorId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code"));
    setError("");
    setBusy(true);
    try {
      const result = await client.auth.mfa.challengeAndVerify({
        factorId,
        code,
      });
      if (result.error) {
        setError(
          isAuthRetryableFetchError(result.error)
            ? networkMessage
            : "El código no es válido. Revisá tu aplicación de autenticación.",
        );
      }
    } catch {
      setError(networkMessage);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Verificá tu identidad</h1>
      <Feedback error={error} />
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          Código de 6 dígitos
          <input
            className="field"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
          />
        </label>
        <button className="primary w-full" disabled={busy}>
          {busy ? "Verificando…" : "Verificar"}
        </button>
      </form>
    </>
  );
}
