// Builds everything in build/bundle from source, on the platform it is for.
// usage: node scripts/build.mjs   (needs git, Node, Go; see versions.json)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
// Short, for Windows' 260-character limit
const work = path.resolve(process.env.POSTIZ_WORK || path.join(here, 'build', 'work'));
const versions = JSON.parse(fs.readFileSync(path.join(here, 'versions.json')));
const exe = process.platform === 'win32' ? '.exe' : '';
const since = Date.now();

if (process.versions.node !== versions.node) {
  throw new Error(`Node ${versions.node} is needed, it goes into the installer`);
}

const run = (name, command, args, options = {}) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' && !/^(git|go|node)$/.test(command), ...options, env: { ...process.env, ...options.env } });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', reject);
    child.on('exit', (code) => {
      console.log(`[${Math.round((Date.now() - since) / 1000)}s] ${name}: ${code === 0 ? 'done' : `FAILED (${code})`}`);
      if (code === 0) {
        return resolve(output);
      }
      console.log(output.slice(-8000));
      reject(new Error(name));
    });
  });

const clone = async (url, ref, commit, to) => {
  if (!fs.existsSync(to)) {
    await run(`clone ${url}`, 'git', ['clone', '-q', '-c', 'core.longpaths=true', '-c', 'core.autocrlf=false', '--filter=blob:none', '--no-checkout', url, to]);
  }
  await run(`checkout ${ref}`, 'git', ['-C', to, 'checkout', '-q', '-f', commit]);
};

const postiz = path.join(work, 'postiz');
const temporalSource = path.join(work, 'temporal');
const temporal = path.join(work, `temporal-server${exe}`);
const kvserver = path.join(work, `kvserver${exe}`);
const postgres = path.join(work, 'postgres');
fs.mkdirSync(work, { recursive: true });

const buildPostiz = async () => {
  await clone('https://github.com/gitroomhq/postiz-app', versions.postiz.version, versions.postiz.commit, postiz);
  await run('patch', 'git', ['-C', postiz, 'apply', '--ignore-whitespace', path.join(here, 'patches', 'postiz-desktop.patch')]);
  const pnpm = (name, args) =>
    run(name, 'npx', ['-y', `pnpm@${versions.pnpm}`, ...args], {
      cwd: postiz,
      env: { NEXT_TELEMETRY_DISABLED: '1', NODE_OPTIONS: '--max-old-space-size=5000', STORAGE_PROVIDER: 'local', NEXT_PUBLIC_APP_VERSION: versions.postiz.version },
    });
  await pnpm('install', ['install', '--frozen-lockfile']);
  await Promise.all(['backend', 'orchestrator', 'frontend'].map((app) => pnpm(app, ['--filter', `./apps/${app}`, 'run', 'build'])));
};

const buildTemporal = async () => {
  await clone('https://github.com/temporalio/cli', versions.temporal.tag, versions.temporal.commit, temporalSource);
  await run('temporal', 'go', ['build', '-trimpath', '-ldflags=-s -w', '-o', temporal, './cmd/temporal'], { cwd: temporalSource, env: { CGO_ENABLED: '0' } });
};

const getPostgres = async () => {
  const name = `@embedded-postgres/${process.platform === 'win32' ? 'windows' : process.platform}-x64`;
  fs.mkdirSync(postgres, { recursive: true });
  fs.writeFileSync(path.join(postgres, 'package.json'), '{"private":true}');
  await run('postgres', 'npm', ['install', '--no-audit', '--no-fund', '--save-exact', `${name}@${versions.postgres}`], { cwd: postgres });
  return path.join(postgres, 'node_modules', name, 'native');
};

const [postgresFiles] = await Promise.all([
  getPostgres(),
  buildPostiz(),
  buildTemporal(),
  run('kvserver', 'go', ['build', '-trimpath', '-ldflags=-s -w', '-o', kvserver, '.'], { cwd: path.join(here, 'kvserver'), env: { CGO_ENABLED: '0' } }),
]);
const report = await run('assemble', 'node', [path.join(here, 'scripts', 'assemble.mjs'), postiz, temporal, kvserver, postgresFiles]);
console.log(report.split('\n').filter((line) => /files, /.test(line)).join('\n'));
