import { spawn } from "node:child_process";

const dev = process.argv.includes("--dev");
const port = process.env.PORT || "3001";
const frontendPort = process.env.FRONTEND_PORT || "3000";
if (port === frontendPort) {
  console.error("PORT и FRONTEND_PORT совпадают (" + port + "). Задайте разные значения, например FRONTEND_PORT=3002.");
  process.exit(1);
}
const children = [
  spawn(process.execPath, dev ? ["--watch", "app.js"] : ["server.js"], {
    cwd: "backend",
    stdio: "inherit",
  }),
  spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", ...(dev ? [] : ["preview"])],
    {
      cwd: "frontend",
      stdio: "inherit",
      env: {
        ...process.env,
        API_URL: "http://127.0.0.1:" + port,
        FRONTEND_PORT: frontendPort,
      },
    },
  ),
];

function stop() {
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill();
  }
}
for (const child of children) {
  child.on("exit", (code) => {
    if (code) process.exitCode = code;
    stop();
  });
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
