// Starts the whole bundle without Electron, uses it like a person would and
// stops it. usage: node scripts/smoke.mjs <bundle> <empty data folder>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const { Services } = createRequire(import.meta.url)('../app/services.js');
const [resources, dataDir] = process.argv.slice(2).map((p) => path.resolve(p));
fs.mkdirSync(dataDir, { recursive: true });

const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : detail}`);
  ok || failures.push(name);
};
const since = Date.now();
const seconds = () => ((Date.now() - since) / 1000).toFixed(1) + 's';

const services = new Services({ resources, dataDir });
// the make-believe WordPress site below is on this PC
services.config.env.DISABLE_SSRF_PROTECTION = 'true';
services.on('exit', (name, code) => check(`${name} keeps running`, false, code));
services.on('progress', (step) => console.log(`     ${step} ${seconds()}`));

const jar = new Map();
const call = async (pathname, options = {}) => {
  const res = await fetch(services.localUrl + pathname, {
    redirect: 'manual',
    ...options,
    headers: {
      ...(options.json ? { 'Content-Type': 'application/json' } : {}),
      cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
      ...options.headers,
    },
    body: options.json ? JSON.stringify(options.json) : options.body,
  });
  for (const cookie of res.headers.getSetCookie()) {
    const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie);
    value ? jar.set(name, value) : jar.delete(name);
  }
  return res;
};

try {
  await services.startAll();

  let res = await call('/');
  check('signed-out visitor is sent to the sign-in page', res.status === 307 && /\/auth/.test(res.headers.get('location')), `${res.status} ${res.headers.get('location')}`);
  check('redirect stays on the app address', !/127\.0\.0\.1/.test(res.headers.get('location')) , res.headers.get('location'));

  const existing = process.argv.includes('--existing');
  const { owner } = services.config;
  check(existing ? 'the account of the earlier run is used' : 'an account is made', !!owner?.id && (existing || (services.newOwner && !!owner.password)), JSON.stringify(owner));
  jar.set('auth', await services.signIn());
  // someone who has the public address must not get in like this
  check('a made-up session is refused', !(await services.accepts(`${jar.get('auth').slice(0, -4)}AAAA`)));
  if (owner?.password) {
    res = await fetch(`${services.localUrl}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'LOCAL', email: owner.email, password: owner.password }) });
    check('its password works, for other devices', res.ok, `${res.status} ${await res.text()}`);
  }

  res = await call('/api/user/self');
  const self = await res.json();
  check('signed in', res.ok && self.id === owner?.id && self.role === 'SUPERADMIN', JSON.stringify(self));

  res = await call('/launches');
  const html = await res.text();
  check('calendar page renders', res.status === 200 && html.includes('/_next/static'), String(res.status));
  const asset = /\/_next\/static\/[^"]+\.js/.exec(html)?.[0];
  check('scripts are served', asset && (await call(asset)).status === 200, asset);

  res = await call('/api/integrations');
  const { social = [] } = await res.json();
  check(`channel list (${social.length})`, social.length > 30, String(social.length));

  // 1x1 png
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const form = new FormData();
  form.append('file', new Blob([png], { type: 'image/png' }), 'ảnh.png');
  res = await call('/api/media/upload-server', { method: 'POST', body: form });
  const media = await res.json();
  check('upload a picture', res.ok && !!media.path, JSON.stringify(media));
  res = await fetch(media.path);
  check('the picture is served', res.status === 200 && Buffer.from(await res.arrayBuffer()).equals(png), String(res.status));
  res = await call('/uploads/..%2fconfig.json');
  check('files outside the media folder are not', res.status === 404, String(res.status));
  res = await call('/api/user/self', { headers: { 'x-forwarded-host': 'evil.example' } });
  check('request with forwarded host', res.status === 200, String(res.status));

  await smokePost(media.path);

  // what happens after the settings are saved
  await services.stopAll();
  const before = services.config.owner;
  services.config.env.OWNER_EMAIL = 'smoke-new@example.com';
  await services.startAll();
  res = await call('/api/user/self');
  check('restarts, still signed in', res.status === 200, String(res.status));
  check('with the email address of the settings', (await res.json()).email === 'smoke-new@example.com' && services.config.owner.id === before.id && services.config.owner.password === before.password);

  const link = services.gateway.handoff('https://example.com/oauth', ['a=b; Path=/']);
  res = await call(link);
  check('hand-over to the browser', res.status === 302 && res.headers.get('location') === 'https://example.com/oauth', String(res.status));
  check('hand-over works once', (await call(link)).status === 410);
} catch (error) {
  check('no exception', false, error.stack);
} finally {
  const stopping = Date.now();
  await services.stopAll();
  check(`clean stop in ${((Date.now() - stopping) / 1000).toFixed(1)}s`, services.children.size === 0, [...services.children.keys()].join());
  check('Postgres shut down properly', !fs.existsSync(path.join(dataDir, 'postgres', 'postmaster.pid')));
}
console.log(failures.length ? `${failures.length} failed` : 'all passed');
process.exit(failures.length ? 1 : 0);

// A make-believe WordPress site on this PC: connect it as a channel, schedule a
// post with a picture and see that it arrives when it is due. This goes
// through all parts: frontend address, backend, database, Temporal, media.
async function smokePost(mediaPath) {
  const received = [];
  const site = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const route = `${req.method} ${req.url.split('?')[0]}`;
    const answers = {
      'GET /wp-json/wp/v2/users/me': { id: 1, name: 'Biên tập viên', avatar_urls: {} },
      'GET /wp-json/wp/v2/types': { post: { slug: 'post', name: 'Posts', rest_base: 'posts', rest_namespace: 'wp/v2' } },
      'POST /wp-json/wp/v2/media': { id: 7 },
      'POST /wp-json/wp/v2/posts': { id: 42, link: 'http://localhost/bai-viet' },
    };
    received.push({ route, at: Date.now(), body: Buffer.concat(chunks) });
    res.writeHead(answers[route] ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(answers[route] || {}));
  });
  await new Promise((resolve) => site.listen(18089, '127.0.0.1', resolve));
  // always the same address, so that a second run finds its channel again
  const domain = `http://127.0.0.1:${site.address().port}`;

  let res = await call('/api/integrations/social/wordpress');
  const { url: state } = await res.json();
  check('start connecting a channel', !!state, String(res.status));
  let connected = 0;
  services.once('connected', () => connected++);
  const code = Buffer.from(JSON.stringify({ domain, username: 'editor', password: 'app password' })).toString('base64');
  res = await call('/api/integrations/social-connect/wordpress', { method: 'POST', json: { state, code, timezone: '420' } });
  check('connect the channel', res.ok, `${res.status} ${await res.text()}`);
  check('the app hears about the new channel', connected === 1);

  res = await call('/api/integrations/list');
  const channel = (await res.json()).integrations?.find((i) => i.identifier === 'wordpress');
  check('the channel is listed', !!channel);

  const due = Math.ceil((Date.now() + 8000) / 1000) * 1000;
  res = await call('/api/posts', {
    method: 'POST',
    json: {
      type: 'schedule',
      shortLink: false,
      tags: [],
      date: new Date(due).toISOString().slice(0, 19),
      posts: [
        {
          integration: { id: channel.id },
          group: 'smoke',
          value: [{ content: '<p>Xin chào từ Postiz Desktop</p>', image: [] }],
          settings: { __type: 'wordpress', title: 'Bài viết thử', type: 'posts', main_image: { id: 'smoke', path: mediaPath } },
        },
      ],
    },
  });
  check('schedule a post', res.ok, `${res.status} ${await res.text()}`);

  const arrived = () => received.find(({ route }) => route.startsWith('POST') && route.endsWith('/posts'));
  for (let i = 0; i < 80 && !arrived(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const post = arrived();
  check('the post was published', !!post, received.map(({ route }) => route).join(', '));
  if (post) {
    const late = (post.at - due) / 1000;
    const { title, content, featured_media } = JSON.parse(post.body);
    check(`on time (${late.toFixed(1)}s after its date)`, late > -1.5 && late < 30, String(late));
    check('with its text and picture', title === 'Bài viết thử' && content.includes('Xin chào') && featured_media === 7, post.body.toString());
  }
  site.close();
}
