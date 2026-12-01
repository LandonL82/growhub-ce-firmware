const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require('node:path').join(__dirname, '../firmware/web/ui.js'), 'utf8');
async function checkNameSync() {
  const heading = {textContent: 'Greenhouse'};
  const rename = {dataset: {renameValue: 'Greenhouse'}};
  const input = {value: 'Greenhouse'};
  const identity = {dataset: {deviceId: '000000000001'}};
  const panel = {dataset: {webPanel: 'controls'}, setAttribute() {}};
  const intervals = [];
  let status = {mac: '000000000001', name: 'Kitchen & garden', temp_valid: true};
  const document = {
    title: '', hidden: false, activeElement: null,
    documentElement: {dataset: {}, classList: {add() {}}},
    getElementById: () => null,
    querySelector: selector => ({'.device-title h1': heading, '[data-rename-field=dev_name]': rename,
      '#device-time input[name=dev_name]': input, '[data-device-id]': identity,
      '.tabs': {setAttribute() {}}})[selector] || null,
    querySelectorAll: selector => selector === '[data-web-panel]' ? [panel] : [],
  };
  vm.runInNewContext(code, {
    document, Date, location: {hash: '#controls'}, history: {replaceState() {}},
    localStorage: {getItem() {}, setItem() {}}, sessionStorage: {getItem() {}, removeItem() {}},
    window: {addEventListener() {}}, setInterval: callback => intervals.push(callback),
    fetch: async () => ({ok: true, json: async () => status}),
  });
  async function poll() { intervals[1](); await new Promise(setImmediate); }
  await poll();
  assert.equal(heading.textContent, 'Kitchen & garden');
  assert.equal(rename.dataset.renameValue, status.name);
  assert.equal(input.value, status.name);
  assert.equal(document.title, status.name + ' | Growhub');
  input.value = 'Unsaved name';
  status = {...status, name: '<img src=x onerror=alert(1)>'};
  await poll();
  assert.equal(heading.textContent, status.name); // textContent, never innerHTML.
  assert.equal(input.value, 'Unsaved name');
  document.activeElement = input;
  input.value = status.name;
  status = {...status, name: 'Focused editor preserved'};
  await poll();
  assert.notEqual(input.value, status.name);
  status = {...status, mac: '000000000002', name: 'Different controller'};
  await poll();
  assert.equal(heading.textContent, 'Focused editor preserved');
  assert.equal(identity.dataset.deviceId, '000000000001');
  console.log('External name refresh, rename prefill, unsaved/focused edits and stable identity passed.');
}
checkNameSync().catch(error => { console.error(error); process.exitCode = 1; });
