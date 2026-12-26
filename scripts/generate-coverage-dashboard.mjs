import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDirectory = fileURLToPath(new URL('../', import.meta.url));
const projects = [
  {
    name: 'Frontend',
    summaryPath: join(rootDirectory, 'frontend', 'coverage', 'coverage-summary.json'),
    reportPath: '../frontend/coverage/index.html',
  },
  {
    name: 'Backend',
    summaryPath: join(rootDirectory, 'backend', 'coverage', 'coverage-summary.json'),
    reportPath: '../backend/coverage/index.html',
  },
];
const metrics = ['statements', 'branches', 'functions', 'lines'];

const rows = await Promise.all(
  projects.map(async ({ name, summaryPath, reportPath }) => {
    const summary = JSON.parse(await readFile(summaryPath, 'utf8'));
    const total = summary.total;

    if (!total || metrics.some((metric) => !Number.isFinite(total[metric]?.pct))) {
      throw new Error(`Invalid coverage summary: ${summaryPath}`);
    }

    return `<tr>
      <th scope="row">${name}</th>
      ${metrics.map((metric) => `<td>${total[metric].pct.toFixed(2)}%</td>`).join('')}
      <td><a href="${reportPath}">Open detailed report</a></td>
    </tr>`;
  }),
);

const dashboard = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>AXIORA Code Coverage</title>
    <style>
      body { color: #1f2937; font: 16px/1.5 system-ui, sans-serif; margin: 2rem auto; max-width: 960px; padding: 0 1rem; }
      h1 { margin-bottom: .25rem; }
      p { color: #4b5563; }
      table { border-collapse: collapse; margin-top: 1.5rem; width: 100%; }
      th, td { border-bottom: 1px solid #d1d5db; padding: .75rem; text-align: left; }
      thead { background: #f3f4f6; }
      a { color: #075985; }
    </style>
  </head>
  <body>
    <main>
      <h1>AXIORA Code Coverage</h1>
      <p>Coverage summaries for both projects. Open a detailed report to browse directories, inspect files, and view covered or uncovered lines.</p>
      <table>
        <thead>
          <tr><th scope="col">Project</th><th scope="col">Statements</th><th scope="col">Branches</th><th scope="col">Functions</th><th scope="col">Lines</th><th scope="col">Details</th></tr>
        </thead>
        <tbody>${rows.join('\n')}</tbody>
      </table>
    </main>
  </body>
</html>
`;

const dashboardPath = join(rootDirectory, 'coverage', 'index.html');
await mkdir(dirname(dashboardPath), { recursive: true });
await writeFile(dashboardPath, dashboard, 'utf8');
console.log(`Coverage dashboard generated: ${dashboardPath}`);
