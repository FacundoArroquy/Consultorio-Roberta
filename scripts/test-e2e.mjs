import { execFileSync, spawnSync } from "node:child_process";
import console from "node:console";
import { randomBytes } from "node:crypto";
import process from "node:process";
import { URL } from "node:url";

const testAccount =
  "id = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b' and email = 'profesional@example.test'";

function query(sql) {
  const result = spawnSync(
    "supabase",
    ["db", "query", "--local", "-o", "csv", sql],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  if (result.status !== 0)
    throw new Error("Falló la consulta de la cuenta sintética.");
  return result.stdout.trim();
}

function runTests(apiUrl, anonKey, mailpitUrl) {
  const password = randomBytes(24).toString("base64url");
  const recoveryPassword = randomBytes(24).toString("base64url");
  const snapshot =
    query(`select coalesce('x' || encode(convert_to(encrypted_password, 'UTF8'), 'hex'), 'NULL')
    as password_backup from auth.users where ${testAccount}`);
  const [header, previous] = snapshot.split(/\r?\n/);
  if (
    header !== "password_backup" ||
    !previous ||
    !/^(NULL|x[0-9a-f]*)$/.test(previous)
  ) {
    throw new Error("Falta la cuenta sintética. Ejecutá pnpm db:reset.");
  }
  query(`update auth.users
    set encrypted_password = extensions.crypt('${password}', extensions.gen_salt('bf'))
    where ${testAccount}`);

  try {
    const result = spawnSync(
      "pnpm",
      ["exec", "playwright", "test", ...process.argv.slice(2)],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          VITE_SUPABASE_URL: apiUrl,
          VITE_SUPABASE_ANON_KEY: anonKey,
          E2E_PASSWORD: password,
          E2E_RECOVERY_PASSWORD: recoveryPassword,
          E2E_MAILPIT_URL: mailpitUrl,
        },
      },
    );
    if (result.error) throw new Error("No se pudo ejecutar Playwright.");
    return result.status ?? 1;
  } finally {
    const passwordBackup =
      previous === "NULL"
        ? "null"
        : `convert_from(decode('${previous.slice(1)}', 'hex'), 'UTF8')`;
    query(`update auth.users set encrypted_password = ${passwordBackup}
      where ${testAccount}
        and encrypted_password in (
          extensions.crypt('${password}', encrypted_password),
          extensions.crypt('${recoveryPassword}', encrypted_password)
        )`);
  }
}

function localAuth() {
  let status;
  try {
    status = JSON.parse(
      execFileSync("supabase", ["status", "-o", "json"], {
        encoding: "utf8",
      }),
    );
  } catch {
    throw new Error(
      "No se pudo leer el estado de Supabase. Iniciá Supabase local.",
    );
  }
  if (
    !status.API_URL ||
    !status.ANON_KEY ||
    !status.MAILPIT_URL ||
    !["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(status.API_URL).hostname,
    )
  ) {
    throw new Error("Las pruebas requieren Supabase Auth local.");
  }
  return status;
}

try {
  const { API_URL, ANON_KEY, MAILPIT_URL } = localAuth();
  process.exitCode = runTests(API_URL, ANON_KEY, MAILPIT_URL);
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "No se pudo preparar Playwright.",
  );
  process.exitCode = 1;
}
