// [INPUT]: depends on Node.js fs, net, path and crypto
// [OUTPUT]: provides normalizeAddress and createDeviceStore
// [POS]: 存储管理器书签，与设备网页会话独立。
// [PROTOCOL]: Update this header on change, then check AGENTS.md
const fs = require('node:fs');
const { isIP } = require('node:net');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function normalizeAddress(value) {
  const invalid = '请输入设备的 IP、主机名或 HTTP(S) 地址。';
  if (typeof value !== 'string') throw new Error(invalid);
  let address = value.trim();
  if (!address || address.length > 512 || /[\s\\]/u.test(address)) throw new Error(invalid);
  if (isIP(address) === 6) address = `[${address}]`;
  if (!address.includes('://')) address = `http://${address}`;
  let url;
  try {
    url = new URL(address);
  } catch {
    throw new Error(invalid);
  }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) throw new Error(invalid);
  if (url.username || url.password || /[?#]/u.test(address)) {
    throw new Error('设备地址只接受主机名、端口和路径。');
  }
  return url.href;
}

function createDeviceStore(directory) {
  const file = path.join(directory, 'devices.json');

  function read() {
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!Array.isArray(data) || data.some((entry) => (
        typeof entry?.id !== 'string' || typeof entry.name !== 'string' ||
        normalizeAddress(entry.url) !== entry.url
      ))) throw new Error('格式无效');
      return data;
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw new Error('无法读取设备列表。请检查本地数据文件 devices.json。');
    }
  }

  function write(devices) {
    try {
      fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
      fs.writeFileSync(file + '.tmp', JSON.stringify(devices, null, 2) + '\n', { mode: 0o600 });
      fs.renameSync(file + '.tmp', file);
    } catch {
      throw new Error('无法保存设备列表。请检查磁盘空间和目录权限。');
    }
    return devices;
  }

  return {
    list: read,
    save(id, name, address) {
      const url = normalizeAddress(address);
      const title = typeof name === 'string' ? name.trim() : '';
      if (title.length > 80) throw new Error('设备名称最多 80 个字符。');
      const devices = read();
      if (devices.some((entry) => entry.url === url && entry.id !== id)) {
        throw new Error('该地址已在设备列表中。');
      }
      const entry = { id: id || randomUUID(), name: title || new URL(url).host, url };
      if (!id) return write([...devices, entry]);
      if (!devices.some((item) => item.id === id)) throw new Error('找不到要编辑的设备。');
      return write(devices.map((item) => item.id === id ? entry : item));
    },
    remove(id) {
      return write(read().filter((entry) => entry.id !== id));
    },
  };
}

module.exports = { normalizeAddress, createDeviceStore };
