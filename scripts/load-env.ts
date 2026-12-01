import { existsSync } from "fs";
import { resolve } from "path";
import dotenv from "dotenv";

const root = process.cwd();
for (const name of [".env.local", ".env"]) {
  const path = resolve(root, name);
  if (existsSync(path)) {
    dotenv.config({ path });
    return;
  }
}

console.warn(
  "[load-env] No .env.local or .env found in project root. Copy .env.example → .env.local",
);