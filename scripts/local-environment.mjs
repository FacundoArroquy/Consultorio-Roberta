import console from "node:console";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { renameSync, writeFileSync, rmSync } from "node:fs";

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${command} ${args.join(" ")} falló.`);
  return result.stdout;
}

function capture(command, args) {
  return run(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function up() {
  run("supabase", ["start"], { stdio: ["inherit", "ignore", "inherit"] });
  const { API_URL, ANON_KEY } = JSON.parse(
    capture("supabase", ["status", "-o", "json"]),
  );
  if (!API_URL || !ANON_KEY)
    throw new Error("Supabase local no devolvió la URL y la anon key.");

  run("docker", ["compose", "up", "--build", "--wait"], {
    env: {
      ...process.env,
      VITE_SUPABASE_URL: API_URL,
      VITE_SUPABASE_ANON_KEY: ANON_KEY,
    },
  });
  console.log(
    "App: http://localhost:5173 · Studio: http://localhost:54323 · Correo: http://localhost:54324",
  );
}

function down() {
  try {
    run("docker", ["compose", "down"]);
  } finally {
    run("supabase", ["stop"]);
  }
}

function generateTypes() {
  const types = capture("supabase", [
    "gen",
    "types",
    "--lang",
    "typescript",
    "--local",
    "--schema",
    "public",
  ]);
  const destination = "packages/types/database.types.ts";
  const temporary = `${destination}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, `${types.trimEnd()}\n`, { flag: "wx" });
    renameSync(temporary, destination);
  } finally {
    rmSync(temporary, { force: true });
  }
}

const command = process.argv[2];
try {
  switch (command) {
    case "up":
      up();
      break;
    case "down":
      down();
      break;
    case "db:types":
      generateTypes();
      break;
    default:
      throw new Error(`Comando desconocido: ${command}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
