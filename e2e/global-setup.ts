import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const e2eDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(e2eDir, '..');
const apiDir = path.join(repoRoot, 'services', 'api');

/**
 * Ensures the PostgreSQL schema is migrated. Travel test data is created by
 * the e2e specs themselves; there is no global reference geography anymore.
 */
function run(script: string): void {
  const result = spawnSync('pnpm', ['-C', apiDir, script], {
    cwd: repoRoot,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`globalSetup: "pnpm -C services/api ${script}" failed`);
  }
}

export default function globalSetup(): void {
  run('db:migrate');
}
