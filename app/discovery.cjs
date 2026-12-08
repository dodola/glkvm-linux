// [INPUT]: depends on Avahi CLI and Node.js child_process and net
// [OUTPUT]: provides discoverDevices
// [POS]: 管理器的局域网发现入口，从 DNS-SD 记录提取直连地址。
// [PROTOCOL]: Update this header on change, then check AGENTS.md
const { execFile } = require('node:child_process');
const { isIP } = require('node:net');

function parseResults(output) {
  const devices = new Map();
  for (const line of output.split('\n')) {
    const [kind, , , instance, type, , host, ip, , ...txt] = line.split(';');
    if (kind !== '=' || type !== '_glinet._tcp' || !isIP(ip)) continue;
    if (!/glkvm|(?:^|[^a-z0-9])(?:gl[-_ ]?)?rm(?:10rc|10|1pe|1v[12]|1|q1|4pe)(?=[^a-z0-9]|$)|\bcomet\b/i.test(
      [instance, host, ...txt].join(' '),
    )) continue;
    if (isIP(ip) === 6 && /^fe[89ab]/i.test(ip)) continue;
    const url = `http://${isIP(ip) === 6 ? `[${ip}]` : ip}/`;
    const name = instance.replace(/(?:\\\d{3})+/g, (sequence) => (
      Buffer.from(sequence.slice(1).split('\\').map(Number)).toString('utf8')
    ));
    devices.set(url, { name, url });
  }
  return [...devices.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function discoverDevices() {
  return new Promise((resolve, reject) => {
    execFile('avahi-browse', ['-rpkt', '_glinet._tcp'], {
      timeout: 7000,
      maxBuffer: 256 * 1024,
    }, (error, stdout) => {
      if (error?.code === 'ENOENT') {
        return reject(new Error('系统缺少 avahi-utils。你可以直接输入设备触屏显示的 IP。'));
      }
      if (error?.killed && stdout) return resolve(parseResults(stdout));
      if (error) return reject(new Error('发现服务暂不可用。请检查 avahi-daemon，或手动输入设备 IP。'));
      resolve(parseResults(stdout));
    });
  });
}

module.exports = { discoverDevices };
