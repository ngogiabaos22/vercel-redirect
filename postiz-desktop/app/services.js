// Starts and stops everything Postiz needs. No Electron in here, so that the
// whole stack can be tested from a plain Node script (scripts/smoke.mjs).
const { spawn, execFile } = require('node:child_process');
const { EventEmitter } = require('node:events');
const { promisify } = require('node:util');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { createGateway } = require('./gateway');

const run = promisify(execFile);
const exe = process.platform === 'win32' ? '.exe' : '';
const secret = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const portIsFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
  });

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

const canConnect = (port) =>
  new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => (socket.destroy(), resolve(true)));
    socket.once('error', () => resolve(false));
  });

const responds = (port, pathname, accept) =>
  new Promise((resolve) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: pathname, timeout: 15000 },
      (res) => (res.resume(), resolve(accept(res.statusCode)))
    );
    req.once('timeout', () => req.destroy());
    req.once('error', () => resolve(false));
  });

// Windows ends a program's children together with it, unless they are detached.
// The supervisors have to live on for a moment, to shut the databases down
const outlives = { detached: process.platform === 'win32' };

const SESSION_SECONDS = 365 * 24 * 60 * 60;

class Services extends EventEmitter {
  constructor({ resources, dataDir, version }) {
    super();
    this.resources = resources;
    this.dataDir = dataDir;
    this.version = version;
    this.children = new Map();
    this.stopping = false;
    this.configFile = path.join(dataDir, 'config.json');
    this.logDir = path.join(dataDir, 'logs');
    this.uploads = path.join(dataDir, 'uploads');
    fs.mkdirSync(this.logDir, { recursive: true });
    fs.mkdirSync(this.uploads, { recursive: true });
    this.config = this.readConfig();
  }

  bin(...parts) {
    return path.join(this.resources, ...parts);
  }

  // ---- configuration

  readConfig() {
    let saved = {};
    if (fs.existsSync(this.configFile)) {
      // Never fall back to new secrets when the file is there but unreadable:
      // the database password is in it
      saved = JSON.parse(fs.readFileSync(this.configFile, 'utf8'));
    }
    const config = {
      port: 4007,
      env: {},
      ...saved,
      secrets: { jwt: secret(), database: secret(16), ...saved.secrets },
    };
    this.writeConfig(config);
    return config;
  }

  writeConfig(config) {
    const temporary = `${this.configFile}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(config, null, 2), {
      mode: 0o600,
    });
    fs.renameSync(temporary, this.configFile);
    this.config = config;
  }

  get localUrl() {
    return `http://localhost:${this.config.port}`;
  }

  get url() {
    return (this.config.env.PUBLIC_URL || this.localUrl).replace(/\/+$/, '');
  }

  environment() {
    const { PUBLIC_URL, ...settings } = this.config.env;
    const { ports } = this;
    const own = Object.fromEntries(
      Object.entries(settings).filter(([, value]) => value)
    );
    const cloudStorage = own.STORAGE_PROVIDER === 'cloudflare';
    return {
      // Only what Windows programs need, not whatever the PC has set: a stray
      // DATABASE_URL or OPENAI_API_KEY must not end up in Postiz
      ...Object.fromEntries(
        Object.entries(process.env).filter(([key]) =>
          /^(path|pathext|systemroot|systemdrive|windir|comspec|temp|tmp|tmpdir|home|homedrive|homepath|userprofile|username|appdata|localappdata|programdata|number_of_processors|processor_architecture|https?_proxy|no_proxy|node_extra_ca_certs|lang|ld_library_path)$/i.test(
            key
          )
        )
      ),
      ...own,
      NODE_ENV: 'production',
      IS_GENERAL: 'true',
      NEXT_TELEMETRY_DISABLED: '1',
      // Prisma's, otherwise in the program folder, which is read-only
      CACHE_DIR: path.join(this.dataDir, 'cache'),
      MAIN_URL: this.url,
      FRONTEND_URL: this.url,
      NEXT_PUBLIC_BACKEND_URL: `${this.url}/api`,
      BACKEND_INTERNAL_URL: `http://127.0.0.1:${ports.backend}`,
      JWT_SECRET: this.config.secrets.jwt,
      DATABASE_URL: `postgresql://postiz:${this.config.secrets.database}@127.0.0.1:${ports.postgres}/postiz`,
      REDIS_URL: `redis://:${this.kvPassword}@127.0.0.1:${ports.kv}`,
      TEMPORAL_ADDRESS: `127.0.0.1:${ports.temporal}`,
      STORAGE_PROVIDER: cloudStorage ? 'cloudflare' : 'local',
      UPLOAD_DIRECTORY: this.uploads,
      NEXT_PUBLIC_UPLOAD_DIRECTORY: '/uploads',
      NEXT_PUBLIC_UPLOAD_STATIC_DIRECTORY: '/uploads',
      TEMPORAL_WORKFLOW_BUNDLE: this.bin('server', 'workflow-bundle.js'),
    };
  }

  // ---- processes

  log(name) {
    const file = path.join(this.logDir, `${name}.log`);
    // one older file is kept
    if (fs.existsSync(file) && fs.statSync(file).size > 5_000_000) {
      fs.rmSync(`${file}.old`, { force: true });
      fs.renameSync(file, `${file}.old`);
    }
    return fs.openSync(file, 'a');
  }

  start(name, command, args, options = {}) {
    if (this.stopping) {
      throw new Error('stopped');
    }
    const output = this.log(name);
    fs.writeSync(output, `\n--- ${new Date().toISOString()} start\n`);
    const child = spawn(command, args, {
      windowsHide: true,
      ...options,
      stdio: [options.stdin || 'ignore', output, output, ...(options.ipc === false ? [] : ['ipc'])],
    });
    fs.closeSync(output);
    child.exited = new Promise((resolve) => {
      child.once('error', (error) => resolve(error));
      child.once('exit', (code, signal) => resolve(code ?? signal));
    });
    this.children.set(name, child);
    child.exited.then((reason) => {
      if (this.children.get(name) !== child) {
        return;
      }
      this.children.delete(name);
      child.hasExited = true;
      if (!this.stopping) {
        this.emit('exit', name, reason);
      }
    });
    return child;
  }

  node(name, args, options = {}) {
    return this.start(name, this.bin(`node${exe}`), args, options);
  }

  // Runs until it exits, for initdb and the like
  async runToEnd(name, command, args, options = {}) {
    const file = path.join(this.logDir, `${name}.log`);
    try {
      const { stdout, stderr } = await run(command, args, {
        windowsHide: true,
        maxBuffer: 50_000_000,
        ...options,
      });
      fs.appendFileSync(file, `${stdout}${stderr}`);
      return stdout;
    } catch (error) {
      fs.appendFileSync(file, `${error.stdout || ''}${error.stderr || ''}${error.message}\n`);
      throw new Error(`${name} failed, see ${file}`);
    }
  }

  async until(name, check, seconds) {
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      if (this.stopping) {
        throw new Error('stopped');
      }
      if (await check()) {
        return;
      }
      if (!this.children.has(name)) {
        break;
      }
      await wait(300);
    }
    throw new Error(
      `${name} did not start, see ${path.join(this.logDir, `${name}.log`)}`
    );
  }

  // ---- the services, in the order they depend on each other

  async startPostgres() {
    const data = path.join(this.dataDir, 'postgres');
    const pgCtl = this.bin('postgres', 'bin', `pg_ctl${exe}`);

    if (!fs.existsSync(path.join(data, 'PG_VERSION'))) {
      // initdb was interrupted: it only accepts an empty folder. A folder
      // without PG_VERSION never held a database
      fs.rmSync(data, { recursive: true, force: true });
      const passwordFile = path.join(this.dataDir, 'pg-password');
      fs.writeFileSync(passwordFile, this.config.secrets.database, {
        mode: 0o600,
      });
      try {
        await this.runToEnd('postgres-init', this.bin('postgres', 'bin', `initdb${exe}`), [
          '-D', data, '-U', 'postiz', '-E', 'UTF8', '--locale=C',
          // case-insensitive search has to work for Vietnamese as well
          '--locale-provider=builtin', '--builtin-locale=C.UTF-8',
          '-A', 'scram-sha-256', `--pwfile=${passwordFile}`,
        ]);
      } finally {
        fs.rmSync(passwordFile, { force: true });
      }
    }

    // left by a power cut or a crash: stop it before starting ours
    if (fs.existsSync(path.join(data, 'postmaster.pid'))) {
      await run(pgCtl, ['stop', '-D', data, '-m', 'fast', '-w', '-t', '30'], {
        windowsHide: true,
      }).catch(() => {});
    }

    const options = [
      `-p ${this.ports.postgres}`,
      '-c listen_addresses=127.0.0.1',
      '-c max_connections=100',
      ...(exe ? [] : ["-c unix_socket_directories=''"]),
    ].join(' ');
    // pg_ctl, not postgres itself: it drops administrator rights, with which
    // Postgres refuses to run
    this.node('postgres', [
      this.bin('runtime', 'supervise.cjs'),
      JSON.stringify({
        command: pgCtl,
        args: ['start', '-D', data, '-l', path.join(this.logDir, 'postgres-server.log'), '-w', '-t', '60', '-o', options],
        stop: { command: pgCtl, args: ['stop', '-D', data, '-m', 'fast', '-w', '-t', '25'] },
        detaches: true,
      }),
    ], outlives);
    await this.until('postgres', () => canConnect(this.ports.postgres), 70);
  }

  async startKv() {
    this.kvPassword = secret(16);
    // It stops when its stdin closes, that is with this process
    this.start('kv', this.bin(`kvserver${exe}`), ['-port', String(this.ports.kv)], {
      env: { ...process.env, KV_PASSWORD: this.kvPassword },
      stdin: 'pipe',
      ipc: false,
    });
    await this.until('kv', () => canConnect(this.ports.kv), 20);
  }

  async startTemporal() {
    this.node('temporal', [
      this.bin('runtime', 'supervise.cjs'),
      JSON.stringify({
        command: this.bin(`temporal${exe}`),
        args: [
          'server', 'start-dev', '--headless',
          '--ip', '127.0.0.1',
          '--port', String(this.ports.temporal),
          '--db-filename', path.join(this.dataDir, 'temporal.db'),
          '--search-attribute', 'organizationId=Text',
          '--search-attribute', 'postId=Text',
          '--log-level', 'error',
        ],
      }),
    ], outlives);
    await this.until('temporal', () => canConnect(this.ports.temporal), 60);
  }

  async updateSchema() {
    const schema = this.bin('server', 'schema.prisma');
    const hash = crypto.createHash('sha256').update(fs.readFileSync(schema)).digest('hex');
    if (this.config.schema === hash) {
      return;
    }
    // Refuses changes that lose data, the app then reports it instead
    await this.runToEnd(
      'database-schema',
      this.bin(`node${exe}`),
      ['-r', this.bin('runtime', 'title.cjs'), this.bin('server', 'node_modules', 'prisma', 'build', 'index.js'), 'db', 'push', '--skip-generate', '--schema', schema],
      {
        cwd: this.bin('server'),
        env: { ...this.environment(), CHECKPOINT_DISABLE: '1', PRISMA_HIDE_UPDATE_MESSAGE: '1' },
      }
    );
    this.writeConfig({ ...this.config, schema: hash });
  }

  startServer(name, script, env) {
    return this.node(
      name,
      ['--experimental-require-module', '-r', this.bin('runtime', 'child.cjs'), this.bin('server', ...script)],
      { cwd: this.bin('server'), env: { ...this.environment(), ...env } }
    );
  }

  startBackend() {
    this.startServer('backend', ['apps/backend/dist/apps/backend/src/main.js'], {
      PORT: String(this.ports.backend),
      // looks every hour for posts that were due while the PC was off
      RUN_CRON: 'true',
    });
    return this.until('backend', () => responds(this.ports.backend, '/', (s) => s < 500), 180);
  }

  startOrchestrator() {
    this.startServer('orchestrator', ['apps/orchestrator/dist/apps/orchestrator/src/main.js'], {
      ORCHESTRATOR_PORT: String(this.ports.orchestrator),
    });
    return this.until('orchestrator', () => responds(this.ports.orchestrator, '/health/status', (s) => s === 200), 180);
  }

  startFrontend() {
    this.startServer('frontend', ['apps/frontend/server.js'], {
      PORT: String(this.ports.frontend),
      HOSTNAME: '127.0.0.1',
    });
    return this.until('frontend', () => responds(this.ports.frontend, '/auth', (s) => s < 500), 120);
  }

  // Waits for all of them even when one fails, so that nothing is still
  // starting while everything is being stopped
  async together(starts) {
    const results = await Promise.allSettled(starts);
    const failed = results.find(({ status }) => status === 'rejected');
    if (failed) {
      throw failed.reason;
    }
  }

  startAll() {
    this.stopping = false;
    this.starting = this.startInOrder();
    return this.starting;
  }

  async startInOrder() {
    if (!(await portIsFree(this.config.port))) {
      const error = new Error(`Port ${this.config.port} is in use`);
      error.code = 'PORT_IN_USE';
      throw error;
    }
    this.ports = {};
    for (const name of ['postgres', 'kv', 'temporal', 'backend', 'orchestrator', 'frontend']) {
      this.ports[name] = await freePort();
    }

    this.emit('progress', 'database');
    await this.together([this.startPostgres(), this.startKv(), this.startTemporal()]);
    this.emit('progress', 'schema');
    await this.updateSchema();
    this.emit('progress', 'servers');
    await this.together([this.startBackend(), this.startOrchestrator(), this.startFrontend()]);

    // before anyone can reach it, so that the first account is always the app's
    await this.signIn().catch((error) => console.error(error));

    this.gateway = createGateway({
      ports: this.ports,
      uploads: this.uploads,
      hosts: [`localhost:${this.config.port}`, `127.0.0.1:${this.config.port}`, new URL(this.url).host],
      onConnected: () => this.emit('connected'),
    });
    await this.gateway.listen(this.config.port);
    this.emit('progress', 'ready');
  }

  // ---- the account. The app belongs to whoever uses this PC: it makes the
  // account itself and signs in to it, instead of asking for a password

  sessionOf(id) {
    const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const text = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ id, iat: now, exp: now + SESSION_SECONDS })}`;
    return `${text}.${crypto.createHmac('sha256', this.config.secrets.jwt).update(text).digest('base64url')}`;
  }

  async accepts(session) {
    const res = await fetch(`http://127.0.0.1:${this.ports.backend}/user/self`, { headers: { auth: session } });
    return res.ok;
  }

  async findOwner(email) {
    const output = await this.runToEnd(
      'account',
      this.bin(`node${exe}`),
      [this.bin('runtime', 'owner.cjs'), ...(email ? [email] : [])],
      { cwd: this.bin('server'), env: this.environment() }
    );
    return JSON.parse(output.trim().split('\n').pop());
  }

  // Returns a session of the owner's account, which is made when there is none
  async signIn() {
    const { owner } = this.config;
    const email = this.config.env.OWNER_EMAIL;
    if (owner?.id && (!email || email === owner.email)) {
      const session = this.sessionOf(owner.id);
      if (await this.accepts(session)) {
        return session;
      }
    }

    // an account made by hand in an earlier version is used as it is
    let found = await this.findOwner(email);
    let password = found?.id === owner?.id ? owner?.password : undefined;
    if (!found) {
      password = secret(12);
      const res = await fetch(`http://127.0.0.1:${this.ports.backend}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'LOCAL', email: email || 'toi@postiz.local', password, company: 'Postiz của tôi' }),
      });
      found = await this.findOwner();
      if (!found) {
        throw new Error(`No account could be made: ${res.status} ${await res.text()}`);
      }
      this.newOwner = true;
    }
    // the password is only for signing in from another device (PUBLIC_URL)
    this.writeConfig({ ...this.config, owner: { ...found, ...(password ? { password } : {}) } });
    const session = this.sessionOf(found.id);
    if (!(await this.accepts(session))) {
      throw new Error('The account was refused');
    }
    return session;
  }

  // Restarts one Node server that ended on its own
  async restart(name) {
    const start = { backend: 'startBackend', orchestrator: 'startOrchestrator', frontend: 'startFrontend' }[name];
    if (!start) {
      throw new Error(`${name} stopped`);
    }
    await this[start]();
  }

  async stopOne(name) {
    const child = this.children.get(name);
    if (!child) {
      return;
    }
    if (name === 'postgres' || name === 'temporal') {
      child.connected && child.send('stop');
    } else if (name === 'kv') {
      child.stdin.end();
    } else {
      child.connected ? child.disconnect() : child.kill();
    }
    const ended = await Promise.race([child.exited.then(() => true), wait(name === 'postgres' ? 35000 : 8000)]);
    if (!ended) {
      child.kill('SIGKILL');
    }
  }

  async stopAll() {
    this.stopping = true;
    await this.starting?.catch(() => {});
    await this.gateway?.close();
    this.gateway = undefined;
    await Promise.all(['backend', 'orchestrator', 'frontend'].map((name) => this.stopOne(name)));
    await Promise.all(['temporal', 'kv', 'postgres'].map((name) => this.stopOne(name)));
  }
}

module.exports = { Services, SESSION_SECONDS };
