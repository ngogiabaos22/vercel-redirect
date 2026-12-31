// Puts everything the app runs into build/bundle, from a Postiz checkout that
// is already built. usage: node scripts/assemble.mjs <postiz> <temporal> <kvserver> <postgres> <node>
// TARGET=win32 assembles for Windows on another platform
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nodeFileTrace } from '@vercel/nft';

const [postiz, temporal, kvserver, postgres, node] = process.argv.slice(2).map((p) => path.resolve(p));
const here = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const bundle = path.join(here, 'build', 'bundle');
const server = path.join(bundle, 'server');
const target = process.env.TARGET || process.platform;
const windows = target === 'win32';
const exe = windows ? '.exe' : '';
const require = createRequire(path.join(postiz, 'package.json'));

fs.rmSync(bundle, { recursive: true, force: true });
fs.mkdirSync(server, { recursive: true });

// Always writes real files: Next links some packages, and links would point
// into this build machine (fs.cpSync leaves the nested ones as links)
const copy = (from, to, filter = () => true) => {
  const real = fs.realpathSync(from);
  if (!filter(from)) {
    return;
  }
  if (fs.statSync(real).isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const name of fs.readdirSync(real)) {
      copy(path.join(real, name), path.join(to, name), filter);
    }
  } else {
    fs.copyFileSync(real, to);
  }
};
const noExtras = (file) => !/\.(map|d\.ts|d\.mts|d\.cts|tsbuildinfo)$/.test(file);

console.log('frontend');
const frontend = path.join(postiz, 'apps/frontend');
copy(path.join(frontend, '.next/standalone'), server, (f) => noExtras(f) && path.basename(f) !== '.env');
copy(path.join(frontend, '.next/static'), path.join(server, 'apps/frontend/.next/static'), noExtras);
copy(path.join(frontend, 'public'), path.join(server, 'apps/frontend/public'));

console.log('backend and orchestrator');
const entries = [
  'apps/backend/dist/apps/backend/src/main.js',
  'apps/orchestrator/dist/apps/orchestrator/src/main.js',
  'node_modules/prisma/build/index.js',
].map((file) => path.join(postiz, file));
const { fileList, warnings } = await nodeFileTrace(entries, {
  base: postiz,
  processCwd: postiz,
});
// A package that is used goes in whole: what it loads by name at run time
// (languages, fonts, templates) isn't in the trace, and would only be missed
// once somebody uses that feature
const packages = new Set();
for (const file of fileList) {
  const at = file.replaceAll('\\', '/').lastIndexOf('node_modules/');
  if (at !== -1) {
    const [scope, name] = file.replaceAll('\\', '/').slice(at + 13).split('/');
    packages.add(file.slice(0, at + 13) + (scope[0] === '@' ? `${scope}/${name}` : scope));
  }
}
// Compilers and the like that some library mentions. They still get the files
// the trace found, just not the rest
const buildTools =
  /^(react-native|typescript|prettier|eslint|webpack|terser|fork-ts-checker-webpack-plugin|es-abstract|playwright-core|fb-dotslash|tailwindcss|sass|esbuild|core-js|next|@angular-devkit\/.*|@babel\/.*|@swc\/.*|@esbuild\/.*|@nestjs\/cli|@nestjs\/schematics|@react-native\/.*|@next\/.*)$/;
const inPackage = (file) =>
  noExtras(file) &&
  !/\.(md|markdown|tsx?|mts|cts|flow)$/i.test(file) &&
  // nested packages are in the trace themselves
  !['node_modules', '.github', '__tests__'].includes(path.basename(file));
for (const name of packages) {
  const from = path.join(postiz, name);
  if (
    fs.existsSync(path.join(from, 'package.json')) &&
    !name.includes('core-bridge') &&
    !buildTools.test(name.replaceAll('\\', '/').split('node_modules/').pop())
  ) {
    copy(from, path.join(server, name), (file) => file === from || inPackage(file));
  }
}
for (const file of fileList) {
  if (!noExtras(file)) {
    continue;
  }
  const from = path.join(postiz, file);
  const to = path.join(server, file);
  if (fs.statSync(from).isDirectory()) {
    continue;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  copy(from, to);
}
fs.writeFileSync(path.join(here, 'build', 'trace-warnings.txt'), [...warnings].map((w) => w.message.split('\n')[0]).join('\n'));

// Without the engines Prisma would download them on the user's PC, into a
// folder it may not write to
const engines = path.join(postiz, 'node_modules/@prisma/engines');
const foreign = (name) => /engine-/.test(name) && /windows/.test(name) !== windows;
const present = fs.readdirSync(engines).filter((name) => !foreign(name));
if (!present.some((name) => name.startsWith('schema-engine-')) || !present.some((name) => /query_engine-/.test(name))) {
  throw new Error('no Prisma engines');
}

// What a trace can't see: files picked by name at run time
const modules = [
  '.prisma/client', '@prisma/client', '@prisma/engines', 'prisma', // engines, wasm
  'nestjs-temporal-core',
];
for (const name of modules) {
  copy(path.join(postiz, 'node_modules', name), path.join(server, 'node_modules', name), (f) => noExtras(f) && !foreign(path.basename(f)));
}
for (const name of present.filter((name) => /query_engine-/.test(name))) {
  fs.copyFileSync(path.join(engines, name), path.join(server, 'node_modules/.prisma/client', name));
}
fs.rmSync(path.join(server, 'node_modules/@img'), { recursive: true, force: true });
for (const name of fs.readdirSync(path.join(postiz, 'node_modules/@img'))) {
  if (name === 'colour' || (name.includes(`${target}-x64`) && !name.includes('musl'))) {
    copy(path.join(postiz, 'node_modules/@img', name), path.join(server, 'node_modules/@img', name), noExtras);
  }
}
const bridge = 'node_modules/@temporalio/core-bridge/releases';
const triple = windows ? 'x86_64-pc-windows-msvc' : 'x86_64-unknown-linux-gnu';
fs.rmSync(path.join(server, bridge), { recursive: true, force: true });
copy(path.join(postiz, bridge, triple), path.join(server, bridge, triple));

console.log('workflows');
const { bundleWorkflowCode } = require('@temporalio/worker');
const { code } = await bundleWorkflowCode({
  workflowsPath: path.join(postiz, 'apps/orchestrator/dist/apps/orchestrator/src/workflows/index.js'),
});
fs.writeFileSync(path.join(server, 'workflow-bundle.js'), code);
fs.copyFileSync(
  path.join(postiz, 'libraries/nestjs-libraries/src/database/prisma/schema.prisma'),
  path.join(server, 'schema.prisma')
);
fs.copyFileSync(path.join(postiz, 'LICENSE'), path.join(bundle, 'LICENSE-Postiz.txt'));

console.log('runtime');
copy(path.join(here, 'runtime'), path.join(bundle, 'runtime'));
copy(postgres, path.join(bundle, 'postgres'));
fs.copyFileSync(node, path.join(bundle, `node${exe}`));
fs.copyFileSync(temporal, path.join(bundle, `temporal${exe}`));
fs.copyFileSync(kvserver, path.join(bundle, `kvserver${exe}`));

// Programs of other platforms are of no use there
const elsewhere = windows
  ? /(^|[-.@/\\])(linux|darwin|linuxmusl|musl|win32-ia32|win32-arm64|freebsd|android)([-.]|$)/
  : /(^|[-.@/\\])(win32|darwin|linuxmusl|musl|freebsd|android)([-.]|$)/;
for (const entry of fs.readdirSync(server, { recursive: true, withFileTypes: true })) {
  const file = path.join(entry.parentPath, entry.name);
  if (entry.isFile() && /\.(node|so|dylib|dll)$/.test(entry.name) && (foreign(entry.name) || elsewhere.test(path.relative(server, file)))) {
    fs.rmSync(file);
  }
}

let files = 0;
let bytes = 0;
let longest = '';
for (const entry of fs.readdirSync(bundle, { recursive: true, withFileTypes: true })) {
  if (entry.isFile()) {
    const file = path.join(entry.parentPath, entry.name);
    files++;
    bytes += fs.statSync(file).size;
    const relative = path.relative(bundle, file);
    longest = relative.length > longest.length ? relative : longest;
  }
}
console.log(`${files} files, ${Math.round(bytes / 1e6)} MB, longest path ${longest.length}: ${longest}`);
