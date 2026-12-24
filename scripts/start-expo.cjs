// Expo SDK 53 predates Apple's move from Simulator.app to Device Hub.
// Keep the CLI's own device selection, boot, Expo Go installer and Metro URL.
// Remove this adapter when upgrading to an Expo CLI with Device Hub support.
const { execFileSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');

const expoEntry = require.resolve('expo/bin/cli');
const expoRequire = createRequire(expoEntry);

function findHub(developerDir) {
  if (!developerDir) return null;
  const app = resolve(developerDir, '../Applications/DeviceHub.app');
  return existsSync(resolve(app, 'Contents/MacOS/DeviceHub')) ? app : null;
}

function useDeviceHub(hub, run = execFileSync) {
  // Scope changes to this Node process and to the SDK 53 CLI that needs them.
  const cli = createRequire(expoRequire.resolve('@expo/cli'));
  if (!cli('../../package.json').version.startsWith('0.24.')) return false;
  const { SimulatorAppPrerequisite } = cli('../src/start/doctor/apple/SimulatorAppPrerequisite');
  const { AppleDeviceManager } = cli('../src/start/platforms/ios/AppleDeviceManager');

  const check = SimulatorAppPrerequisite.instance;
  check.assertImplementation = async () => {
    const id = run('/usr/bin/plutil', [
      '-extract', 'CFBundleIdentifier', 'raw', '-o', '-', resolve(hub, 'Contents/Info.plist'),
    ], { encoding: 'utf8' }).trim();
    if (id !== 'com.apple.dt.Devices') throw new Error('Unexpected Xcode Device Hub identifier.');
    run('/usr/bin/xcrun', ['simctl', 'help'], { stdio: 'pipe' });
  };
  // Expo memoizes the original check in the prerequisite constructor.
  check.resetAssertion();
  AppleDeviceManager.prototype.activateWindowAsync = async function () {
    const args = ['-a', hub];
    if (this.identifier) args.push('devices://device/open?id=' + encodeURIComponent(this.identifier));
    try {
      run('/usr/bin/open', args, { stdio: 'pipe' });
    } catch {
      // The CLI does not await window activation. A focus failure should not
      // prevent simctl from opening the app on the already booted device.
      console.warn('Open Xcode > Open Developer Tool > Device Hub to view ' + this.name + '.');
    }
  };
  return true;
}

if (require.main === module) {
  if (process.platform === 'darwin' && !process.argv.includes('--android') && !process.argv.includes('--web')) {
    let developerDir = process.env.DEVELOPER_DIR;
    if (!developerDir) {
      try {
        developerDir = execFileSync('/usr/bin/xcode-select', ['-p'], { encoding: 'utf8', stdio: 'pipe' }).trim();
      } catch { /* Let Expo report a missing Xcode installation. */ }
    }
    if (developerDir?.endsWith('.app')) developerDir = resolve(developerDir, 'Contents/Developer');
    const hub = findHub(developerDir);
    if (hub && useDeviceHub(hub)) console.log('ElevateU • Using Xcode Device Hub for iOS');
  }
  process.argv.splice(1, 1, expoEntry, 'start');
  require(expoEntry);
}

module.exports = { findHub, useDeviceHub };
