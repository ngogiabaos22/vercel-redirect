const id = (name) => document.getElementById(name);
window.desktop.onStatus(({ text, percent, failed }) => {
  id('text').textContent = text;
  id('bar').style.width = `${percent || 5}%`;
  document.body.classList.toggle('failed', !!failed);
});
id('retry').onclick = () => window.desktop.retry();
id('logs').onclick = () => window.desktop.openLogs();
id('quit').onclick = () => window.desktop.quit();
