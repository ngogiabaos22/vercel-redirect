// Runs a program that is not ours (Postgres, Temporal) for as long as the
// desktop app lives, so a crash of the app never leaves it running.
// usage: node supervise.cjs '{"command","args","cwd","stop":{"command","args"}}'
const { spawn, spawnSync } = require('node:child_process');

const spec = JSON.parse(process.argv[2]);
const child = spawn(spec.command, spec.args, {
  cwd: spec.cwd,
  stdio: ['ignore', 'inherit', 'inherit'],
  windowsHide: true,
});

let stopping = false;
const stop = () => {
  if (stopping) {
    return;
  }
  stopping = true;
  if (spec.stop) {
    spawnSync(spec.stop.command, spec.stop.args, {
      stdio: 'ignore',
      windowsHide: true,
      timeout: 30000,
    });
    process.exit(0);
  }
  // Only end once it has: it holds a lock on its database until then
  child.kill();
  setTimeout(() => child.kill('SIGKILL'), 5000);
};

child.on('error', (err) => {
  console.error(err);
  process.exit(1);
});
child.on('exit', (code) => {
  // pg_ctl returns once Postgres is up; the server itself keeps running
  if (!spec.detaches || code !== 0) {
    process.exit(stopping ? 0 : (code ?? 1));
  }
  process.send?.('started');
});

process.on('message', (message) => message === 'stop' && stop());
process.on('disconnect', stop);
process.on('SIGTERM', stop);
// keeps this process alive after pg_ctl returned
setInterval(() => {}, 1 << 30);
