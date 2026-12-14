import { spawn } from "node:child_process";

const apps = [
  { name: "website", cwd: "/workspace/website", port: "3000" },
  { name: "backoffice", cwd: "/workspace/backoffice", port: "3001" },
];

const children = apps.map(({ name, cwd, port }) => {
  const child = spawn("npm", ["run", "start", "--", "--hostname", "0.0.0.0", "--port", port], {
    cwd,
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production" },
  });
  child.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`${name} exited unexpectedly with code ${code}`);
      shutdown(code ?? 1);
    }
  });
  return child;
});

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill("SIGTERM");
  setTimeout(() => process.exit(exitCode), 1000).unref();
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
