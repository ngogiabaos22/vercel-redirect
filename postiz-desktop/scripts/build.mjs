// Builds everything in build/bundle from source.
// usage: node scripts/build.mjs   (needs git, Node, Go; see versions.json)
// On Linux, TARGET=win32 builds it for Windows.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
// Short, for Windows' 260-character limit
const work = path.resolve(process.env.POSTIZ_WORK || path.join(here, 'build', 'work'));
const versions = JSON.parse(fs.readFileSync(path.join(here, 'versions.json')));
const target = process.env.TARGET || process.platform;
const exe = target === 'win32' ? '.exe' : '';
const goEnv = { CGO_ENABLED: '0', GOARCH: 'amd64', GOOS: target === 'win32' ? 'windows' : target };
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
  if (target !== process.platform) {
    fs.appendFileSync(path.join(postiz, 'pnpm-workspace.yaml'), `\nsupportedArchitectures:\n  os: [${process.platform}, ${target}]\n  cpu: [x64]\n`);
  }
  await pnpm('install', ['install', '--frozen-lockfile']);
  // pnpm doesn't run this script
  await run('prisma engines', 'node', [path.join(postiz, 'node_modules/@prisma/engines/dist/scripts/postinstall.js')], {
    cwd: postiz,
    env: target === process.platform ? {} : { PRISMA_CLI_BINARY_TARGETS: target === 'win32' ? 'windows' : 'native' },
  });
  await Promise.all(['backend', 'orchestrator', 'frontend'].map((app) => pnpm(app, ['--filter', `./apps/${app}`, 'run', 'build'])));
};

const buildTemporal = async () => {
  await clone('https://github.com/temporalio/cli', versions.temporal.tag, versions.temporal.commit, temporalSource);
  await run('temporal', 'go', ['build', '-trimpath', '-ldflags=-s -w', '-o', temporal, './cmd/temporal'], { cwd: temporalSource, env: goEnv });
};

const getPostgres = async () => {
  const name = `@embedded-postgres/${target === 'win32' ? 'windows' : target}-x64`;
  fs.mkdirSync(postgres, { recursive: true });
  fs.writeFileSync(path.join(postgres, 'package.json'), '{"private":true}');
  await run('postgres', 'npm', ['install', '--no-audit', '--no-fund', '--force', '--save-exact', `${name}@${versions.postgres}`], { cwd: postgres });
  return path.join(postgres, 'node_modules', name, 'native');
};

// Node itself goes along; for another platform from nodejs.org, checked
const getNode = async () => {
  if (target === process.platform) {
    return process.execPath;
  }
  const base = `https://nodejs.org/dist/v${versions.node}`;
  const file = path.join(work, 'node.exe');
  const [sums, body] = await Promise.all([
    fetch(`${base}/SHASUMS256.txt`).then((res) => res.text()),
    fetch(`${base}/win-x64/node.exe`).then((res) => res.arrayBuffer()),
  ]);
  const sum = crypto.createHash('sha256').update(Buffer.from(body)).digest('hex');
  if (!sums.includes(`${sum}  win-x64/node.exe`)) {
    throw new Error('node.exe has the wrong checksum');
  }
  fs.writeFileSync(file, Buffer.from(body));
  return file;
};

const [postgresFiles, node] = await Promise.all([
  getPostgres(),
  getNode(),
  buildPostiz(),
  buildTemporal(),
  run('kvserver', 'go', ['build', '-trimpath', '-ldflags=-s -w', '-o', kvserver, '.'], { cwd: path.join(here, 'kvserver'), env: goEnv }),
]);
const report = await run('assemble', 'node', [path.join(here, 'scripts', 'assemble.mjs'), postiz, temporal, kvserver, postgresFiles, node]);
console.log(report.split('\n').filter((line) => /files, /.test(line)).join('\n'));
