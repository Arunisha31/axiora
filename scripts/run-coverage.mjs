import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDirectory = fileURLToPath(new URL('../', import.meta.url));

for (const project of ['frontend', 'backend']) {
  console.log(`\nRunning ${project} coverage...`);
  execSync('npm run test:coverage', {
    cwd: join(rootDirectory, project),
    stdio: 'inherit',
  });
}

await import('./generate-coverage-dashboard.mjs');
