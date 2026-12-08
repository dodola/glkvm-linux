// [INPUT]: depends on index.html, DOM and window.kvm preload API
// [OUTPUT]: provides event handlers and rendered device, cloud and discovery states
// [POS]: 本地前端管理连接入口和书签编辑流程。
// [PROTOCOL]: Update this header on change, then check AGENTS.md
const api = window.kvm;
const byId = (id) => document.getElementById(id);
const form = byId('device-form');
const address = byId('device-address');
const name = byId('device-name');
const feedback = byId('feedback');
const formError = byId('form-error');
const savedList = byId('saved');
const foundList = byId('found');
const rowTemplate = byId('device-row');
const removeDialog = byId('remove-dialog');
let devices = [];
let editing = null;
let removing = null;

function message(element, text = '', error = false) {
  element.hidden = !text;
  element.textContent = text;
  element.classList.toggle('error-state', error);
}

async function run(button, work, onError) {
  if (button) button.disabled = true;
  try {
    await work();
  } catch (error) {
    onError(error.message || '操作失败，请重试。');
  } finally {
    if (button) button.disabled = false;
  }
}

async function result(reply) {
  const response = await reply;
  if (!response.ok) throw new Error(response.error);
  return response.data;
}

function taskError(text) {
  message(feedback, text, true);
}

function clearFormError() {
  message(formError);
  address.removeAttribute('aria-invalid');
}

function showFormError(text) {
  message(formError, text, true);
  address.setAttribute('aria-invalid', 'true');
  address.focus();
}

function setForm(device, edit = false) {
  editing = edit ? device.id : null;
  byId('form-title').textContent = edit ? '编辑设备' : '添加设备';
  byId('save-device').textContent = edit ? '保存修改' : '保存设备';
  byId('cancel-edit').hidden = !edit;
  name.value = device?.name || '';
  address.value = device?.url || '';
  clearFormError();
  if (device) address.focus();
}

function button(label, className, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = className;
  control.textContent = label;
  control.addEventListener('click', () => action(control));
  return control;
}

function renderRow(device, controls) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector('.device-title').textContent = device.name;
  row.querySelector('.device-address').textContent = device.url;
  row.querySelector('.row-actions').append(...controls);
  for (const control of controls) {
    control.setAttribute('aria-label', `${control.textContent} ${device.name}`);
  }
  return row;
}

function connect(control, url, onError = taskError) {
  message(feedback);
  return run(control, () => result(api.connect(url)), onError);
}

function renderDevices(next) {
  devices = next;
  const focused = document.activeElement?.closest('.device-row');
  const focusIndex = [...savedList.children].indexOf(focused);
  const focusLabel = document.activeElement?.textContent;
  savedList.replaceChildren(...devices.map((device) => renderRow(device, [
    button('连接', 'secondary', (control) => connect(control, device.url)),
    button('编辑', 'quiet', () => setForm(device, true)),
    button('移除', 'quiet danger-text', () => {
      removing = device.id;
      byId('remove-description').textContent = `从此设备列表移除「${device.name}」。`;
      removeDialog.returnValue = 'cancel';
      removeDialog.showModal();
    }),
  ])));
  byId('loading').hidden = true;
  byId('empty').hidden = devices.length > 0;
  savedList.hidden = devices.length === 0;
  if (focusIndex >= 0) {
    const nearest = savedList.children[Math.min(focusIndex, devices.length - 1)];
    const restore = [...(nearest?.querySelectorAll('button') || [])]
      .find((control) => control.textContent === focusLabel);
    (restore || byId('discover')).focus();
  }
}

function inputAddress() {
  const value = address.value.trim();
  if (!value) throw new Error('请填写设备 IP 或主机名。');
  return value;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearFormError();
  message(feedback);
  run(byId('save-device'), async () => {
    const currentId = editing;
    renderDevices(await result(api.save(currentId, name.value, inputAddress())));
    setForm(null);
    address.focus();
    message(feedback, currentId ? '设备已更新。' : '设备已保存。');
  }, showFormError);
});

address.addEventListener('input', clearFormError);
byId('cancel-edit').addEventListener('click', () => {
  setForm(null);
  address.focus();
});
byId('direct-connect').addEventListener('click', (event) => {
  clearFormError();
  connect(event.currentTarget, address.value, showFormError);
});
byId('default-connect').addEventListener('click', (event) => connect(event.currentTarget, 'glkvm.local'));

removeDialog.addEventListener('close', () => {
  const id = removing;
  removing = null;
  if (removeDialog.returnValue !== 'remove' || !id) return;
  run(null, async () => {
    renderDevices(await result(api.remove(id)));
    if (editing === id) setForm(null);
    message(feedback, '设备已移除。');
  }, taskError);
});

byId('discover').addEventListener('click', (event) => {
  const status = byId('discovery-status');
  byId('discovery-result').hidden = false;
  message(status, '正在搜索同一网络中的 KVM…');
  foundList.replaceChildren();
  run(event.currentTarget, async () => {
    const found = await result(api.discover());
    message(status, found.length
      ? `找到 ${found.length} 个设备地址。`
      : '没有找到设备。可在设备触屏查看 IP，再手动连接。');
    foundList.replaceChildren(...found.map((device) => renderRow(device, [
      button('使用地址', 'secondary', () => {
        const saved = devices.find((entry) => entry.url === device.url);
        setForm(saved || device, Boolean(saved));
      }),
    ])));
  }, (text) => message(status, text, true));
});

for (const region of ['cn', 'global']) {
  byId(`cloud-${region}`).addEventListener('click', (event) => {
    message(feedback);
    run(event.currentTarget, () => result(api.cloud(region)), taskError);
  });
}
byId('guide').addEventListener('click', (event) => run(
  event.currentTarget, () => result(api.guide()), taskError,
));

run(null, async () => renderDevices(await result(api.list())), (text) => {
  byId('loading').hidden = true;
  taskError(text);
});
