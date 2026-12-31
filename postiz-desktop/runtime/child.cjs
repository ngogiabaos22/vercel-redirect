// Preloaded (node -r) into every Postiz server that the desktop app starts.
require('./title.cjs');
const net = require('node:net');

// Postiz listens on every network interface, which is right for a server but
// not for a PC: keep it on the loopback one (no firewall prompt, no LAN access)
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
  const [first, second] = args;
  if (first && typeof first === 'object' && 'port' in first) {
    args[0] = { ...first, host: '127.0.0.1' };
  } else if (
    typeof first === 'number' ||
    (typeof first === 'string' && /^\d+$/.test(first))
  ) {
    if (typeof second === 'string') {
      args[1] = '127.0.0.1';
    } else {
      args.splice(1, 0, '127.0.0.1');
    }
  }
  return listen.apply(this, args);
};

// Don't outlive the desktop app, however it ended
if (process.send) {
  process.on('disconnect', () => process.exit(0));
  process.channel?.unref?.();
}
