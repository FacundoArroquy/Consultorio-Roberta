import { Button, Card, Input, LogoPlaceholder } from "@nutrifree/ui";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router";
import { updatePasswordPath } from "./client";
import type { AuthClient } from "./client";

const networkMessage =
  "No hay conexión a internet. Revisá tu red y probá de nuevo.";

export function AccessCard({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <Card className="w-full max-w-md space-y-6 p-6 sm:p-8">
        <LogoPlaceholder />
        {children}
      </Card>
    </main>
  );
}

function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return (
    <>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-estado-error-fondo p-3 text-estado-error"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-nf-sistema p-3">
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
      <h1 className="text-display font-bold">Ingresá al consultorio</h1>
      <Feedback
        error={error}
        notice={
          expired
            ? "Tu sesión se cerró por seguridad. Ingresá de nuevo."
            : undefined
        }
      />
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Correo"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          id="password"
          label="Contraseña"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          required
          trailing={
            <Button
              variant="secondary"
              aria-controls="password"
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Ocultar" : "Mostrar"}
            </Button>
          }
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Ingresando…" : "Entrar"}
        </Button>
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
      <h1 className="text-display font-bold">Recuperá tu contraseña</h1>
      <Feedback
        error={error}
        notice={
          sent
            ? "Si el correo está habilitado, vas a recibir un enlace para continuar."
            : undefined
        }
      />
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Correo"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={initialEmail}
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Enviando…" : "Enviar enlace"}
        </Button>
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
      <h1 className="text-display font-bold">Elegí tu contraseña</h1>
      <Feedback error={error} />
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Contraseña nueva"
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Guardando…" : "Guardar contraseña"}
        </Button>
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
      <h1 className="text-display font-bold">Verificá tu identidad</h1>
      <Feedback error={error} />
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Código de 6 dígitos"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Verificando…" : "Verificar"}
        </Button>
      </form>
    </>
  );
}
