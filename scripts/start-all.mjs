import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const expo = join(root, 'node_modules/expo/bin/cli');
const mac = process.platform === 'darwin';
const windows = process.platform === 'win32';
const bootTimeout = 240000;
let api;
let child;
let stopping = false;

function stop() {
  if (stopping) return;
  stopping = true;
  console.log('\nStopping Field Visits. Saved visits will be kept. Virtual phones stay open.');
  child?.kill('SIGTERM');
  api?.close();
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);

async function runNode(args) {
  child = spawn(process.execPath, args, { stdio: 'inherit' });
  const [code] = await once(child, 'exit');
  child = undefined;
  if (!stopping && code !== 0) throw new Error(`Command failed with exit code ${code}.`);
}

function output(command, args, timeout = 15000) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout });
  return result.status === 0 ? result.stdout.trim() : '';
}

function androidTools() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
    (mac ? join(homedir(), 'Library/Android/sdk') : join(homedir(), 'Android/Sdk'));
  const tool = (folder, name) => {
    const path = join(sdk, folder, windows ? `${name}.exe` : name);
    return existsSync(path) ? path : name;
  };
  return { emulator: tool('emulator', 'emulator'), adb: tool('platform-tools', 'adb') };
}

function runningEmulator(adb) {
  return output(adb, ['devices']).split('\n')
    .map(line => line.trim().split(/\s+/))
    .find(([serial, state]) => serial?.startsWith('emulator-') && state === 'device')?.[0];
}

// Reuse a running emulator, otherwise boot FIELD_VISITS_AVD or the first virtual device.
async function startAndroid() {
  const { emulator, adb } = androidTools();
  if (runningEmulator(adb)) return true;
  const avds = output(emulator, ['-list-avds']).split('\n').map(name => name.trim()).filter(Boolean);
  if (!avds.length) {
    console.log('Skipping Android. Create a virtual device in Android Studio to enable it.');
    return false;
  }
  const avd = avds.includes(process.env.FIELD_VISITS_AVD) ? process.env.FIELD_VISITS_AVD : avds[0];
  console.log(`Starting Android emulator ${avd}…`);
  spawn(emulator, ['-avd', avd], { detached: true, stdio: 'ignore' }).unref();
  const deadline = Date.now() + bootTimeout;
  while (!stopping && Date.now() < deadline) {
    const serial = runningEmulator(adb);
    if (serial && output(adb, ['-s', serial, 'shell', 'getprop', 'sys.boot_completed']) === '1') return true;
    await sleep(2000);
  }
  if (stopping) return false;
  throw new Error(`Android emulator ${avd} did not finish booting. Start it from Android Studio and try again.`);
}

function runtimeVersion(runtime) {
  const [major = 0, minor = 0] = (runtime.match(/iOS-(\d+)-(\d+)/) ?? []).slice(1).map(Number);
  return major * 100 + minor;
}

// Reuse a booted iPhone, otherwise boot FIELD_VISITS_SIMULATOR or an iPhone on the newest iOS.
async function startIos() {
  if (!mac) return false;
  let devices = {};
  try {
    ({ devices } = JSON.parse(output('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])));
  } catch {
    // Treated as no simulators below.
  }
  const iphones = Object.entries(devices)
    .flatMap(([runtime, list]) => list.map(device => ({ ...device, version: runtimeVersion(runtime) })))
    .filter(device => device.name.startsWith('iPhone'))
    .sort((a, b) => b.version - a.version);
  if (!iphones.length) {
    console.log('Skipping iOS. Install an iPhone simulator in Xcode to enable it.');
    return false;
  }
  const iphone = iphones.find(device => device.state === 'Booted') ??
    iphones.find(device => device.name === process.env.FIELD_VISITS_SIMULATOR) ?? iphones[0];
  if (iphone.state !== 'Booted') {
    console.log(`Starting iOS simulator ${iphone.name}…`);
    spawnSync('xcrun', ['simctl', 'boot', iphone.udid], { stdio: 'ignore' });
  }
  spawnSync('open', ['-a', 'Simulator'], { stdio: 'ignore' });
  const booted = spawnSync('xcrun', ['simctl', 'bootstatus', iphone.udid, '-b'], {
    stdio: 'ignore', timeout: bootTimeout,
  });
  if (stopping) return false;
  if (booted.status !== 0) {
    throw new Error(`iOS simulator ${iphone.name} did not finish booting. Open it from Xcode and try again.`);
  }
  return true;
}

async function start() {
  if (Number(process.versions.node.split('.')[0]) < 24) {
    throw new Error('Install Node.js 24, then run npm run dev:all again.');
  }
  if (!existsSync(expo)) {
    console.log('Installing project dependencies for the first run…');
    await runNode([process.env.npm_execpath, 'ci', '--no-audit', '--no-fund']);
    if (stopping) return;
  }

  console.log('Starting the local visit database and API…');
  process.env.PORT = '3030';
  ({ server: api } = await import('../server/index.mts'));
  if (!api.listening) await once(api, 'listening');
  if (stopping) return;
  const health = await fetch('http://127.0.0.1:3030/health', { signal: AbortSignal.timeout(5000) });
  if (!health.ok || (await health.json()).status !== 'ready') {
    throw new Error('The visit database is unavailable. Check the server storage directory.');
  }
  console.log('Database ready.');

  const targets = [];
  if (await startAndroid()) targets.push('--android');
  if (stopping) return;
  if (await startIos()) targets.push('--ios');
  if (stopping) return;
  if (!targets.length) throw new Error('No virtual phone found. See the README setup instructions.');

  console.log('Opening Field Visits on', targets.map(t => t.slice(2)).join(' and '));
  console.log('Leave this terminal open. Press Ctrl+C to stop the app server and API.');
  await runNode([expo, 'start', '--go', '--localhost', '--port', '8081', ...targets]);
}

try {
  await start();
} catch (error) {
  if (!stopping) {
    console.error(error.code === 'EADDRINUSE'
      ? 'Port 3030 is busy. Stop the existing API with Ctrl+C before starting Field Visits.'
      : error.message);
    process.exitCode = 1;
  }
} finally {
  api?.close();
}
