// [INPUT]: depends on error.html elements and a reason query from console.cjs
// [OUTPUT]: provides a human-readable recovery message
// [POS]: 区分证书错误、加载超时与普通连接失败。
// [PROTOCOL]: Update this header on change, then check AGENTS.md
const reason = new URLSearchParams(location.search).get('reason');
if (reason === 'certificate') {
  document.getElementById('error-detail').textContent = '设备的 HTTPS 证书无法验证。请检查设备地址、证书或连接配置。';
} else if (reason === 'timeout') {
  document.getElementById('error-detail').textContent = '加载超时。请检查设备是否可达，再重试。';
}
