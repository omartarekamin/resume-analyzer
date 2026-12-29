import { spawnSync } from 'node:child_process';

const quick = process.argv.includes('--quick');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const steps = [
  {
    name: 'Prettier (frontend)',
    command: `${npm} --prefix frontend run format:check`,
  },
  {
    name: 'Prettier (backend)',
    command: `${npm} --prefix backend run format:check`,
  },
  {
    name: 'ESLint (frontend)',
    command: `${npm} --prefix frontend run lint`,
  },
  {
    name: 'ESLint (backend)',
    command: `${npm} --prefix backend run lint`,
  },
  {
    name: 'TypeScript (frontend)',
    command: `${npm} --prefix frontend run typecheck`,
  },
  {
    name: 'TypeScript (backend)',
    command: `${npm} --prefix backend run typecheck`,
  },
  {
    name: 'gitleaks',
    command: 'gitleaks dir --config .gitleaks.toml --no-banner --redact .',
  },
  {
    name: 'Unit tests (frontend)',
    command: `${npm} --prefix frontend run test`,
  },
  {
    name: 'Unit tests (backend)',
    command: `${npm} --prefix backend run test`,
  },
];

if (!quick) {
  steps.push({
    name: 'End-to-end tests',
    command: `${npm} --prefix frontend run test:e2e`,
  });
}

let failed = false;

for (const step of steps) {
  console.log(`\n=== ${step.name} ===`);
  const result = spawnSync(step.command, { stdio: 'inherit', shell: true });

  if (result.status !== 0) {
    failed = true;
    console.error(`\nFAILED: ${step.name}`);
  }
}

if (failed) {
  console.error('\nChecks failed.');
  process.exit(1);
}

console.log('\nAll checks passed.');
