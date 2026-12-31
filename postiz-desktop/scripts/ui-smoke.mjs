// Drives the real app window: first start, sign out, settings, hand-over to the
// browser, close to tray, quit.
// usage: node scripts/ui-smoke.mjs <data folder> <screenshots> [installed .exe]
// <data folder> "default" leaves the choice to the app
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const playwright = process.platform === 'win32' ? 'playwright-core' : 'playwright';
const { _electron } = require(playwright);
let dataDir = process.argv[2] === 'default' ? undefined : path.resolve(process.argv[2]);
const [shots, executablePath] = process.argv.slice(3).map((p) => path.resolve(p));
fs.mkdirSync(shots, { recursive: true });
const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : detail}`);
  ok || failures.push(name);
};

const env = { ...process.env, ...(dataDir ? { POSTIZ_DESKTOP_DATA: dataDir } : {}) };
const app = await _electron.launch(
  executablePath
    ? { executablePath, args: process.env.ELECTRON_ARGS?.split(',') ?? [], env, timeout: 120000 }
    : { args: [path.resolve(import.meta.dirname, '..'), '--no-sandbox'], executablePath: require('electron'), env, timeout: 60000 }
);
app.process().stderr.on('data', (d) => process.env.VERBOSE && process.stderr.write(d));
// Pictures are for looking at, not a check: a hidden window can't be drawn
const picture = (window, name) =>
  window.screenshot({ path: path.join(shots, `${name}.png`), timeout: 10000 }).catch(() => console.log(`     no picture ${name}`));
const windowAt = async (test, seconds) => {
  for (let i = 0; i < seconds * 4; i++) {
    const found = app.windows().find((w) => !w.isClosed() && test(w.url()));
    if (found) {
      return found;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`no such window, only ${app.windows().map((w) => w.url())}`);
};

try {
  dataDir = path.dirname(await app.evaluate(({ app: a }) => a.getPath('userData')));
  console.log(`     data in ${dataDir}`);
  const splash = await windowAt((url) => url.includes('splash'), 30);
  await picture(splash, '1-splash');
  const since = Date.now();
  const main = await windowAt((url) => url.startsWith('http://localhost'), 240);
  console.log(`     window after ${((Date.now() - since) / 1000).toFixed(1)}s`);
  main.setDefaultTimeout(60000);
  const visited = [];
  main.on('framenavigated', (frame) => frame === main.mainFrame() && visited.push(new URL(frame.url()).pathname));
  await main.waitForLoadState('load');
  await main.waitForTimeout(5000);
  const signedIn = () => main.evaluate(() => fetch('/api/user/self').then((res) => res.ok));
  check('opens the calendar without signing up', main.url().includes('/launches') && (await signedIn()), main.url());
  check('no sign-in page on the way', !visited.some((p) => p.startsWith('/auth')), visited.join());
  await picture(main, '2-first-start');

  // what Postiz's "Logout" does
  await main.evaluate(() => fetch('/api/user/logout', { method: 'POST' }).then(() => void (location.href = '/')));
  await main.waitForTimeout(6000);
  check('signing out comes back signed in', main.url().includes('/launches') && (await signedIn()), main.url());
  await picture(main, '3-calendar');

  // what would open in the browser
  await app.evaluate(({ shell }) => {
    globalThis.opened = [];
    shell.openExternal = async (url) => void globalThis.opened.push(url);
  });
  await main.evaluate(() => (location.href = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=x'));
  await main.waitForTimeout(1500);
  const [link] = await app.evaluate(() => globalThis.opened);
  check('a platform sign-in goes to the browser', /^http:\/\/localhost:\d+\/__desktop\/open\/\w+$/.test(link), link);
  check('and the window stays', main.url().startsWith('http://localhost'), main.url());
  const answer = await fetch(link, { redirect: 'manual' });
  check('signed in there', answer.status === 302 && answer.headers.getSetCookie().some((c) => c.startsWith('auth=')) && answer.headers.get('location').startsWith('https://accounts.google.com'), `${answer.status} ${answer.headers.getSetCookie().map((c) => c.split('=')[0])}`);

  await app.evaluate(({ BrowserWindow }) => {
    globalThis.mainWindow = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().startsWith('http'));
  });
  await app.evaluate(({ app: a }) => a.emit('postiz:settings'));
  const settings = await windowAt((url) => url.includes('settings.html'), 20);
  await settings.waitForSelector('section');
  await picture(settings, '4-settings');
  check('settings list the channels', (await settings.locator('section').count()) > 20);
  await settings.getByLabel('App ID').first().fill('1234567890');
  await settings.click('#save');
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const again = await windowAt((url) => url.startsWith('http://localhost'), 120);
  for (let i = 0; i < 240; i++) {
    if (await app.evaluate(() => globalThis.mainWindow.isVisible())) {
      break;
    }
    await again.waitForTimeout(500);
  }
  await again.waitForLoadState('load');
  await again.waitForTimeout(3000);
  check('restarts with the new settings, still signed in', !again.url().includes('/auth') && again.url().startsWith('http://localhost'), again.url());
  check('settings are kept', JSON.parse(fs.readFileSync(path.join(dataDir, 'config.json'))).env.FACEBOOK_APP_ID === '1234567890');

  await app.evaluate(() => globalThis.mainWindow.close());
  await again.waitForTimeout(1000);
  check('closing the window keeps Postiz running', (await fetch('http://localhost:4007/auth')).ok && !(await app.evaluate(() => globalThis.mainWindow.isVisible())));
} catch (error) {
  check('no exception', false, error.stack);
  for (const [i, window] of app.windows().entries()) {
    await picture(window, `failed-${i}`);
  }
}
const ended = new Promise((resolve) => app.process().once('exit', resolve));
await app.evaluate(({ app: a }) => a.quit()).catch(() => {});
const quit = await Promise.race([ended.then(() => true), new Promise((resolve) => setTimeout(resolve, 60000, false))]);
check('quits', quit);
check('Postgres shut down properly', !fs.existsSync(path.join(dataDir, 'postgres', 'postmaster.pid')));
quit || app.process().kill();
console.log(failures.length ? `${failures.length} failed` : 'all passed');
process.exit(failures.length ? 1 : 0);
