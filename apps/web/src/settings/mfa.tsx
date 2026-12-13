import { Button, Card, Input } from "@nutrifree/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";

type Enrollment = { factorId: string; qr: string; secret: string };

export function MfaSection({ client }: { client: AuthClient }) {
  const cache = useQueryClient();
  const [enrollment, setEnrollment] = useState<Enrollment>();
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [busy, setBusy] = useState(false);

  const factors = useQuery({
    queryKey: ["mfa-factors"],
    queryFn: async () => {
      const { data, error } = await client.auth.mfa.listFactors();
      if (error) throw error;
      return data.totp;
    },
  });
  const active = factors.data?.find((factor) => factor.status === "verified");

  async function start() {
    setBusy(true);
    setMessage(undefined);
    // Un intento anterior sin verificar bloquea un alta nueva con el mismo nombre.
    for (const factor of factors.data ?? [])
      if (factor.status !== "verified")
        await client.auth.mfa.unenroll({ factorId: factor.id });
    const { data, error } = await client.auth.mfa.enroll({
      factorType: "totp",
    });
    setBusy(false);
    if (error) {
      setMessage({
        ok: false,
        text: "No pudimos iniciar la activación. Probá de nuevo.",
      });
      return;
    }
    setEnrollment({
      factorId: data.id,
      qr: data.totp.qr_code,
      secret: data.totp.secret,
    });
  }

  async function confirm(code: string) {
    if (!enrollment) return;
    setBusy(true);
    const { error } = await client.auth.mfa.challengeAndVerify({
      factorId: enrollment.factorId,
      code,
    });
    setBusy(false);
    if (error) {
      setMessage({
        ok: false,
        text: "El código no es válido. Revisá tu aplicación de autenticación.",
      });
      return;
    }
    setEnrollment(undefined);
    setMessage({
      ok: true,
      text: "Listo: desde el próximo ingreso te pedimos el código.",
    });
    await cache.invalidateQueries({ queryKey: ["mfa-factors"] });
  }

  async function disable() {
    if (
      !active ||
      !window.confirm(
        "¿Desactivar la verificación en dos pasos? Tu cuenta queda menos protegida.",
      )
    )
      return;
    const { error } = await client.auth.mfa.unenroll({ factorId: active.id });
    setMessage(
      error
        ? {
            ok: false,
            text: "No pudimos desactivarla. Si tu sesión no está verificada, volvé a ingresar.",
          }
        : { ok: true, text: "Verificación en dos pasos desactivada." },
    );
    await cache.invalidateQueries({ queryKey: ["mfa-factors"] });
  }

  return (
    <Card>
      <h3 className="text-h3 font-bold">Verificación en dos pasos</h3>
      <p className="mt-1 text-small text-nf-gris-texto">
        Además de la contraseña, el ingreso pide un código de 6 dígitos de una
        aplicación de autenticación (Google Authenticator, Authy, 1Password…).
        Recomendado para todas las cuentas.
      </p>
      {factors.isError && (
        <p role="alert" className="mt-3 text-nf-error">
          No pudimos revisar el estado.
        </p>
      )}
      {factors.data && (
        <p className="mt-3 font-bold">{active ? "Activada" : "No activada"}</p>
      )}
      {factors.data && !active && !enrollment && (
        <Button
          type="button"
          className="mt-3"
          disabled={busy}
          onClick={() => void start()}
        >
          Activar
        </Button>
      )}
      {active && (
        <Button
          type="button"
          variant="secondary"
          className="mt-3"
          onClick={() => void disable()}
        >
          Desactivar
        </Button>
      )}
      {enrollment && (
        <form
          className="mt-3 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void confirm(String(new FormData(event.currentTarget).get("code")));
          }}
        >
          <p className="text-small">
            Escaneá el código con tu aplicación y escribí el código que muestra.
          </p>
          <img
            src={enrollment.qr}
            alt="Código QR para la aplicación de autenticación"
            className="h-40 w-40"
          />
          <p className="text-small text-nf-gris-texto">
            ¿No podés escanear? Ingresá esta clave a mano:{" "}
            <code className="break-all">{enrollment.secret}</code>
          </p>
          <Input
            label="Código de 6 dígitos"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
          />
          <Button type="submit" disabled={busy}>
            Confirmar
          </Button>
        </form>
      )}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-3 text-small ${message.ok ? "" : "text-nf-error"}`}
        >
          {message.text}
        </p>
      )}
    </Card>
  );
}
