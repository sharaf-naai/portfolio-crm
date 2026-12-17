import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";

const test = process.argv.includes("--test");
const postgres = process.argv.includes("--postgres");
const run = (name, args) => execFileSync(name, args, { stdio: "inherit" });
if (test && !postgres) {
  run(process.execPath, ["--test", "tests/preview.mjs"]);
} else if (!postgres) {
  run("next", [
    "dev",
    ...process.argv.slice(2).filter((arg) => arg !== "--demo"),
  ]);
} else {
  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  process.env.CLIENTOS_MODE = "database";
  const port = test ? 3157 : 3100;
  const databaseDir = test
    ? mkdtempSync(join(tmpdir(), "clientos-test-"))
    : resolve(".clientos/db");
  const secret = () => randomBytes(32).toString("hex");
  const dbPort = test ? 55439 : 55438;
  const name = test ? "clientos_test" : "clientos_demo";
  const origin = "http://127.0.0.1:" + port;
  const env = {
    DATABASE_URL:
      "postgresql://postgres:" + secret() + "@127.0.0.1:" + dbPort + "/" + name,
    BETTER_AUTH_SECRET: secret(),
    BETTER_AUTH_URL: origin,
    DEMO_PASSWORD: secret().slice(0, 20),
  };
  if (test) Object.assign(process.env, env);
  else {
    if (!existsSync(".env.demo"))
      writeFileSync(
        ".env.demo",
        Object.entries(env)
          .map(([k, v]) => k + "=" + v)
          .join("\n") + "\n",
        { mode: 0o600, flag: "wx" },
      );
    process.loadEnvFile(".env.demo");
  }
  const url = new URL(process.env.DATABASE_URL);
  if (
    url.hostname !== "127.0.0.1" ||
    url.pathname !== "/" + name ||
    Number(url.port) !== dbPort ||
    process.env.BETTER_AUTH_URL !== origin
  )
    throw Error(
      "Unexpected local database or origin. Check environment variables.",
    );
  const pg = new EmbeddedPostgres({
    databaseDir,
    port: dbPort,
    password: url.password,
    authMethod: "scram-sha-256",
    autoRehydrateSymlinks: true,
    postgresFlags: ["-h", "127.0.0.1"],
    onLog: () => {},
  });
  let app;
  try {
    if (!existsSync(join(databaseDir, "PG_VERSION"))) await pg.initialise();
    await pg.start();
    const admin = pg.getPgClient("postgres");
    await admin.connect();
    try {
      if (
        !(
          await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [
            name,
          ])
        ).rowCount
      )
        await admin.query("CREATE DATABASE " + name);
    } finally {
      await admin.end();
    }
    run("prisma", ["migrate", "deploy"]);
    run(process.execPath, ["scripts/seed.mjs"]);
    if (!test)
      console.log(
        "Local demo at",
        origin,
        "• sign in as admin@studio.test with DEMO_PASSWORD from .env.demo",
      );
    app = spawn("next", ["start", "-H", "127.0.0.1", "-p", String(port)], {
      stdio: "inherit",
    });
    const done = once(app, "exit");
    if (test) {
      for (let i = 0; i < 80; i++) {
        if (app.exitCode !== null) throw Error("Server failed");
        if (
          await fetch(origin + "/login").then(
            (r) => r.ok,
            () => false,
          )
        )
          break;
        await new Promise((r) => setTimeout(r, 250));
      }
      const suite = spawn(
        process.execPath,
        ["--test", "--test-concurrency=1", "tests/*.test.mjs"],
        { stdio: "inherit" },
      );
      process.exitCode = (await once(suite, "exit"))[0] ?? 1;
    } else process.exitCode = (await done)[0] ?? 1;
  } finally {
    app?.kill();
    await pg.stop();
    if (test) rmSync(databaseDir, { recursive: true, force: true });
  }
}
