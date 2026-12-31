const { app, BrowserWindow, Menu, Notification, Tray, clipboard, dialog, ipcMain, nativeImage, session, shell } = require('electron');
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Services, SESSION_SECONDS } = require('./services');
const { groups, names } = require('./settings-schema');

const windows = process.platform === 'win32';
const icon = path.join(__dirname, 'icon.png');
const hidden = process.argv.includes('--hidden');

// Postgres can't open a folder whose name has letters outside the PC's code
// page, and Windows puts the user's name in every personal folder ("Nguyễn")
const chooseDataDir = () => {
  if (process.env.POSTIZ_DESKTOP_DATA) {
    return process.env.POSTIZ_DESKTOP_DATA;
  }
  if (!windows) {
    return path.join(app.getPath('appData'), 'PostizDesktop');
  }
  const personal = path.join(process.env.LOCALAPPDATA, 'PostizDesktop');
  if (/^[\x20-\x7e]*$/.test(personal)) {
    return personal;
  }
  const user = crypto.createHash('sha256').update(os.userInfo().username.toLowerCase()).digest('hex').slice(0, 12);
  const shared = path.join(process.env.ProgramData || 'C:\\ProgramData', 'PostizDesktop', user);
  if (!fs.existsSync(shared)) {
    fs.mkdirSync(shared, { recursive: true });
    // Other users of the PC can read ProgramData: keep this one private
    const sid = /S-1-[\d-]+/.exec(execFileSync('whoami', ['/user', '/fo', 'csv', '/nh'], { encoding: 'latin1', windowsHide: true }))[0];
    execFileSync('icacls', [shared, '/inheritance:r', '/grant:r', `*${sid}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F'], { windowsHide: true });
  }
  return shared;
};

let services;
let splash;
let main;
let settings;
let tray;
let quitting = false;
let busy = Promise.resolve();
const crashes = [];

const steps = {
  database: ['Đang mở cơ sở dữ liệu…', 15],
  schema: ['Đang chuẩn bị dữ liệu…', 35],
  servers: ['Đang khởi động Postiz…', 55],
  ready: ['Sắp xong…', 100],
};

const isOwn = (url) => {
  try {
    return [new URL(services.url).origin, new URL(services.localUrl).origin].includes(new URL(url).origin);
  } catch {
    return false;
  }
};

const openOutside = (url) => {
  if (/^(https?|mailto|tg):/i.test(url)) {
    shell.openExternal(url);
  }
};

// Opens a page in the person's own browser, signed in to Postiz as here.
// Channels are connected there: Google refuses to sign people in inside apps,
// and in the browser they mostly are signed in to the platform already.
const openInBrowser = async (target) => {
  if (!services.gateway) {
    return;
  }
  const cookies = await main.webContents.session.cookies.get({ url: services.url });
  const { hostname } = new URL(services.url);
  const values = cookies
    .filter(({ name }) => ['auth', 'showorg', 'connect'].includes(name))
    .map(({ name, value, domain }) => {
      const wide = domain && domain.replace(/^\./, '') !== hostname ? `; Domain=${domain}` : '';
      return `${name}=${value}; Path=/${wide}; Secure; HttpOnly; SameSite=Lax`;
    });
  openOutside(services.url + services.gateway.handoff(target, values));
};

const status = (value) => {
  if (splash && !splash.isDestroyed()) {
    splash.webContents.send('status', value);
  }
};

const localPage = (options, file) => {
  const window = new BrowserWindow({
    backgroundColor: '#0e0e0e',
    icon,
    autoHideMenuBar: true,
    ...options,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true },
  });
  window.removeMenu();
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const loaded = window.loadFile(path.join(__dirname, file));
  return { window, loaded };
};

const showSplash = async () => {
  if (splash && !splash.isDestroyed()) {
    return splash.show();
  }
  const { window, loaded } = localPage({ width: 460, height: 360, resizable: false, maximizable: false, title: 'Postiz Desktop' }, 'splash.html');
  splash = window;
  await loaded;
};

// Signs the window in, unless it still is
const signIn = async () => {
  const { cookies } = main.webContents.session;
  const [current] = await cookies.get({ url: services.url, name: 'auth' });
  if (current && (await services.accepts(current.value))) {
    return;
  }
  const value = await services.signIn();
  await cookies.remove(services.url, 'auth');
  await cookies.set({
    url: services.url,
    name: 'auth',
    value,
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
    expirationDate: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
  });
};

const openHome = async () => {
  await signIn().catch((error) => console.error(error));
  const welcome = services.newOwner ? '?onboarding=true' : '';
  services.newOwner = false;
  await main.loadURL(`${services.url}/launches${welcome}`).catch(() => {});
};

// Postiz shows its sign-in page after signing out or when the session ended.
// There is no password to type there: sign in again instead. If that doesn't
// help either, the page is better than going round in circles
const skipSignInPage = (contents) => {
  let attempts = 0;
  const isSignIn = (url) => isOwn(url) && /^\/auth(\/|$)/.test(new URL(url).pathname);
  contents.on('will-redirect', (event) => {
    if (event.isMainFrame && isSignIn(event.url) && attempts < 2) {
      attempts++;
      event.preventDefault();
      setImmediate(openHome);
    }
  });
  contents.on('did-navigate', (_, url) => {
    if (!isSignIn(url)) {
      attempts = 0;
    } else if (attempts < 2) {
      attempts++;
      openHome();
    }
  });
};

const guard = (contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (isOwn(url) || url === 'about:blank') {
      return { action: 'allow', overrideBrowserWindowOptions: { icon, autoHideMenuBar: true, backgroundColor: '#0e0e0e' } };
    }
    openOutside(url);
    return { action: 'deny' };
  });
  contents.on('did-create-window', (window) => guard(window.webContents));
  const leave = (event, url) => {
    if (isOwn(url) || url.startsWith('blob:')) {
      return;
    }
    // Signing in to Postiz itself with GitHub and the like has to end here
    if (contents === event.sender && /^\/auth/.test(new URL(contents.getURL()).pathname)) {
      return;
    }
    event.preventDefault();
    openInBrowser(url);
  };
  contents.on('will-navigate', (event) => event.isMainFrame !== false && leave(event, event.url));
  contents.on('context-menu', (_, { editFlags, isEditable, selectionText, linkURL }) => {
    const items = [
      ...(isEditable ? [{ role: 'cut', label: 'Cắt', enabled: editFlags.canCut }] : []),
      ...(selectionText ? [{ role: 'copy', label: 'Chép' }] : []),
      ...(isEditable ? [{ role: 'paste', label: 'Dán', enabled: editFlags.canPaste }] : []),
      ...(linkURL ? [{ label: 'Chép liên kết', click: () => clipboard.writeText(linkURL) }] : []),
    ];
    items.length && Menu.buildFromTemplate(items).popup();
  });
};

const showMain = async () => {
  if (!services.gateway) {
    return showSplash();
  }
  if (main && !main.isDestroyed()) {
    main.isMinimized() && main.restore();
    main.show();
    return main.focus();
  }
  main = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#0e0e0e',
    title: 'Postiz Desktop',
    icon,
    webPreferences: { sandbox: true, contextIsolation: true, spellcheck: false },
  });
  main.setMenu(
    Menu.buildFromTemplate([
      {
        label: 'Postiz',
        submenu: [
          { label: 'Cài đặt và khoá API…', accelerator: 'Ctrl+,', click: showSettings },
          { label: 'Mở trong trình duyệt', click: () => openInBrowser(`${services.url}/launches`) },
          { type: 'separator' },
          { label: 'Thoát', click: () => app.quit() },
        ],
      },
      {
        label: 'Xem',
        submenu: [
          { label: 'Tải lại', accelerator: 'F5', click: () => main.reload() },
          { label: 'Quay lại', accelerator: 'Alt+Left', click: () => main.webContents.navigationHistory.goBack() },
          { role: 'zoomIn', label: 'Phóng to', accelerator: 'Ctrl+=' },
          { role: 'zoomOut', label: 'Thu nhỏ' },
          { role: 'resetZoom', label: 'Cỡ gốc' },
          { role: 'togglefullscreen', label: 'Toàn màn hình' },
          { role: 'toggleDevTools', label: 'Công cụ nhà phát triển' },
        ],
      },
    ])
  );
  guard(main.webContents);
  skipSignInPage(main.webContents);
  main.on('page-title-updated', (event) => event.preventDefault());
  main.on('close', (event) => {
    if (quitting) {
      return;
    }
    // Scheduled posts only go out while the app runs
    event.preventDefault();
    main.hide();
    if (!services.config.toldAboutTray) {
      services.writeConfig({ ...services.config, toldAboutTray: true });
      new Notification({ title: 'Postiz vẫn đang chạy', body: 'Bài đã lên lịch vẫn được đăng. Muốn tắt hẳn, bấm chuột phải biểu tượng Postiz ở khay hệ thống và chọn Thoát.', icon }).show();
    }
  });
  main.once('ready-to-show', () => main.show());
  await openHome();
};

const showSettings = () => {
  if (settings && !settings.isDestroyed()) {
    return settings.show();
  }
  settings = localPage({ width: 980, height: 760, title: 'Cài đặt – Postiz Desktop' }, 'settings.html').window;
};

const describe = (error) =>
  error.code === 'PORT_IN_USE'
    ? `Cổng ${services.config.port} đang được chương trình khác dùng. Hãy tắt chương trình đó (hoặc một bản Postiz khác) rồi thử lại.`
    : `Postiz không khởi động được. ${error.message}`;

// One start or restart at a time
const start = () =>
  (busy = busy.then(async () => {
    if (quitting) {
      return;
    }
    // the windows show pages of the servers that are about to stop
    main && !main.isDestroyed() && main.hide();
    if (!hidden || crashes.length || services.started) {
      await showSplash();
    }
    try {
      await services.stopAll();
      status({ text: steps.database[0], percent: 5 });
      await services.startAll();
      services.started = true;
      if (!hidden || main || splash) {
        if (main && !main.isDestroyed()) {
          await openHome();
        }
        await showMain();
      }
      splash && !splash.isDestroyed() && splash.destroy();
    } catch (error) {
      if (quitting) {
        return;
      }
      console.error(error);
      await services.stopAll();
      await showSplash();
      status({ text: describe(error), failed: true });
    }
  }));

const createTray = () => {
  tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }));
  tray.setToolTip('Postiz Desktop');
  const menu = () =>
    Menu.buildFromTemplate([
      { label: 'Mở Postiz', click: showMain },
      { label: 'Mở trong trình duyệt', click: () => main && openInBrowser(`${services.url}/launches`) },
      { label: 'Cài đặt và khoá API…', click: showSettings },
      { type: 'separator' },
      {
        label: 'Khởi động cùng Windows',
        type: 'checkbox',
        checked: app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin,
        click: ({ checked }) => app.setLoginItemSettings({ openAtLogin: checked, args: ['--hidden'] }),
      },
      { label: 'Mở thư mục dữ liệu', click: () => shell.openPath(services.dataDir) },
      { label: 'Khởi động lại Postiz', click: start },
      { type: 'separator' },
      { label: 'Thoát', click: () => app.quit() },
    ]);
  tray.on('click', showMain);
  tray.on('right-click', () => tray.popUpContextMenu(menu()));
  windows || tray.setContextMenu(menu());
};

const handlers = {
  settings: () => ({ groups, values: services.config.env, url: services.url }),
  save: (values) => {
    const env = Object.fromEntries(Object.entries(values).filter(([name, value]) => names.has(name) && typeof value === 'string' && value));
    if (env.PUBLIC_URL && !/^https:\/\/[^/\s]+\/?$/.test(env.PUBLIC_URL)) {
      return 'Địa chỉ công khai phải có dạng https://ten-mien, không kèm đường dẫn.';
    }
    if (env.OWNER_EMAIL && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.OWNER_EMAIL)) {
      return 'Email của bạn chưa đúng.';
    }
    const missing = ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_ACCESS_KEY', 'CLOUDFLARE_SECRET_ACCESS_KEY', 'CLOUDFLARE_BUCKETNAME', 'CLOUDFLARE_BUCKET_URL'].some((name) => !env[name]);
    if (env.STORAGE_PROVIDER === 'cloudflare' && missing) {
      return 'Hãy điền đủ thông tin Cloudflare R2, hoặc chọn lưu trên máy này.';
    }
    if (env.STORAGE_PROVIDER === 'cloudflare') {
      env.CLOUDFLARE_REGION ||= 'auto';
    }
    services.writeConfig({ ...services.config, env });
    settings.close();
    start();
  },
  open: (url) => openOutside(url),
  'open-logs': () => shell.openPath(services.logDir),
  retry: () => void start(),
  quit: () => app.quit(),
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let dataDir;
  try {
    dataDir = chooseDataDir();
    fs.mkdirSync(dataDir, { recursive: true });
    app.setPath('userData', path.join(dataDir, 'window'));
    app.setAppUserModelId('desktop.postiz.app');
    services = new Services({
      resources: app.isPackaged ? path.join(process.resourcesPath, 'bundle') : path.join(__dirname, '..', 'build', 'bundle'),
      dataDir,
    });
  } catch (error) {
    dialog.showErrorBox('Postiz Desktop', `Không mở được dữ liệu trong ${dataDir}.\n\n${error.message}`);
    app.exit(1);
  }

  services.on('progress', (step) => status({ text: steps[step][0], percent: steps[step][1] }));
  // A channel was connected in the browser: show it here as well
  services.on('connected', () => {
    if (main && !main.isDestroyed()) {
      main.loadURL(`${services.url}/launches`).catch(() => {});
    }
  });
  services.on('exit', (name, reason) => {
    console.error(`${name} ended (${reason})`);
    if (!services.gateway) {
      return; // still starting, which reports it
    }
    const now = Date.now();
    crashes.push(now);
    if (crashes.filter((time) => now - time < 10 * 60_000).length > 5) {
      services.stopAll().then(showSplash).then(() => status({ text: `Postiz dừng nhiều lần liên tiếp (${name}).`, failed: true }));
      return;
    }
    services.restart(name).catch(start);
  });

  app.on('second-instance', () => showMain());
  app.on('postiz:settings', showSettings); // for scripts/ui-smoke.mjs
  app.on('window-all-closed', () => {
    // stays in the tray, unless it never got going
    services.gateway || services.started || app.quit();
  });
  let stopped = false;
  app.on('before-quit', (event) => {
    quitting = true;
    if (stopped) {
      return;
    }
    event.preventDefault();
    services.stopAll().finally(() => {
      stopped = true;
      app.quit();
    });
  });

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) =>
      callback(isOwn(contents.getURL()) && ['clipboard-read', 'clipboard-sanitized-write', 'notifications', 'fullscreen'].includes(permission))
    );
    for (const [name, handler] of Object.entries(handlers)) {
      ipcMain.handle(name, (event, value) => {
        // only this app's own pages, never what Postiz shows
        if (!event.senderFrame?.url.startsWith('file:')) {
          throw new Error('not allowed');
        }
        return handler(value);
      });
    }
    createTray();
    start();
  });
}
