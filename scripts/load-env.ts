import { existsSync } from "fs";
import { resolve } from "path";
import dotenv from "dotenv";

const root = process.cwd();
const envFile = [".env.local", ".env"]
  .map((name) => resolve(root, name))
  .find((path) => existsSync(path));

if (envFile) {
  dotenv.config({ path: envFile });
} else {
  console.warn(
    "[load-env] No .env.local or .env found in project root. Copy .env.example → .env.local",
  );
}