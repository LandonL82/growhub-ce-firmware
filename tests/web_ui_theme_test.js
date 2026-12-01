const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require('node:path').join(__dirname, '../firmware/web/ui.js'), 'utf8');
function environment(hour, preference) {
  let change, tick;
  const data = {};
  const select = {value: '', addEventListener: (_, callback) => { change = callback; }};
  const preferences = new Map(preference ? [['growhub-appearance', preference]] : []);
  const clock = {hour};
  vm.runInNewContext(code, {
    Date: class { getHours() { return clock.hour; } },
    document: {documentElement: {dataset: data, classList: {add() {}}}, getElementById: id => id === 'appearance' ? select : null, querySelector: () => null, querySelectorAll: () => []},
    localStorage: {getItem: key => preferences.get(key), setItem: (key, value) => preferences.set(key, value)},
    setInterval: callback => { tick = callback; }, window: {addEventListener() {}},
  });
  return {data, select, clock, preferences, change: () => change(), tick: () => tick()};
}
for (const [hour, expected] of [[0,'dark'],[6,'dark'],[7,'light'],[18,'light'],[19,'dark'],[23,'dark']])
  assert.equal(environment(hour).data.theme, expected, `automatic theme at ${hour}:00`);
const auto = environment(18);
auto.clock.hour = 19; auto.tick(); assert.equal(auto.data.theme, 'dark');
auto.clock.hour = 7; auto.tick(); assert.equal(auto.data.theme, 'light');
for (const preference of ['light','dark']) {
  const state = environment(preference === 'light' ? 23 : 12, preference);
  assert.equal(state.data.theme, preference);
  state.select.value = preference === 'light' ? 'dark' : 'light'; state.change();
  assert.equal(state.data.theme, state.select.value);
  assert.equal(state.preferences.get('growhub-appearance'), state.select.value);
}
console.log('Day/night boundaries, live time changes, and persisted appearance overrides passed.');
