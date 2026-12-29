import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import launcher from '../scripts/start-expo.cjs';

const require = createRequire(import.meta.url);
const cli = createRequire(createRequire(require.resolve('expo/bin/cli')).resolve('@expo/cli'));
const { SimulatorAppPrerequisite } = cli('../src/start/doctor/apple/SimulatorAppPrerequisite');
const { AppleDeviceManager } = cli('../src/start/platforms/ios/AppleDeviceManager');
const hub = '/Applications/Xcode.app/Contents/Applications/DeviceHub.app';

test('only the selected Xcode with Device Hub opts into the adapter', t => {
  const root = mkdtempSync(join(tmpdir(), 'elevateu-xcode-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dev = join(root, 'Contents/Developer');
  const app = join(root, 'Contents/Applications/DeviceHub.app');
  assert.equal(launcher.findHub(undefined), null);
  assert.equal(launcher.findHub(dev), null);
  mkdirSync(join(app, 'Contents/MacOS'), { recursive: true });
  writeFileSync(join(app, 'Contents/MacOS/DeviceHub'), '');
  assert.equal(launcher.findHub(dev), app);
});

test('SDK 53 checks the Device Hub identifier and simctl, then opens the selected phone', async () => {
  const calls = [];
  const run = (file, args) => {
    calls.push([file, ...args]);
    if (file.endsWith('/plutil')) return 'com.apple.dt.Devices\n';
  };
  assert.equal(launcher.useDeviceHub(hub, run), true);
  await SimulatorAppPrerequisite.instance.assertAsync();
  const phone = new AppleDeviceManager({ name: 'iPhone', udid: 'ABC-123' });
  await phone.activateWindowAsync();
  assert.equal(calls[0].at(-1), hub + '/Contents/Info.plist');
  assert.deepEqual(calls.slice(1), [
    ['/usr/bin/xcrun', 'simctl', 'help'],
    ['/usr/bin/open', '-a', hub, 'devices://device/open?id=ABC-123'],
  ]);
});

test('wrong application and unavailable simulator services stop startup', async () => {
  launcher.useDeviceHub(hub, () => 'other.app');
  await assert.rejects(SimulatorAppPrerequisite.instance.assertAsync(), /Unexpected Xcode/);
  launcher.useDeviceHub(hub, file => {
    if (file.endsWith('/plutil')) return 'com.apple.dt.Devices';
    throw new Error('simctl unavailable');
  });
  await assert.rejects(SimulatorAppPrerequisite.instance.assertAsync(), /simctl unavailable/);
});
