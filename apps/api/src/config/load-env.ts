import { resolve } from 'node:path';

// Load apps/api/.env when it exists (development). In production the
// environment is set by the process manager and there is no .env file.
try {
  process.loadEnvFile(resolve(__dirname, '../../.env'));
} catch {
  // No .env file: use the environment as it is.
}
