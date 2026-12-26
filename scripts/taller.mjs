import { dev } from "astro";
if (process.env.NODE_ENV === "production") throw Error("Sólo para desarrollo local");
process.env.ASTRO_TELEMETRY_DISABLED = "1";
process.env.TUBIT_LOCAL = "ficticio";
await dev({ server: { host: "127.0.0.1", port: process.env.TUBIT_TEST === "1" ? 4331 : 4330 } });
