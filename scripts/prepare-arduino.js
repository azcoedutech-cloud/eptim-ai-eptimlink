const { execSync } = require('node:child_process');
const { mkdir } = require('node:fs/promises');
const { createWriteStream, existsSync } = require('node:fs');
const https = require('node:https');
const { join } = require('node:path');
const { pipeline } = require('node:stream/promises');
const unzipper = require('unzipper');

const ARDUINO_CLI_VERSION = '1.0.4';
const ARDUINO_CLI_URL = `https://downloads.arduino.cc/arduino-cli/arduino-cli_${ARDUINO_CLI_VERSION}_Windows_64bit.zip`;

const RESOURCES = join(__dirname, '..', 'resources');
const DATA_DIR = join(RESOURCES, 'arduino-data');
const CLI_PATH = join(RESOURCES, 'arduino-cli.exe');

async function download(url, outPath) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        return download(res.headers.location, outPath).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      pipeline(res, createWriteStream(outPath)).then(resolve, reject);
    }).on('error', reject);
  });
}

async function main() {
  await mkdir(RESOURCES, { recursive: true });
  await mkdir(DATA_DIR, { recursive: true });

  if (!existsSync(CLI_PATH)) {
    const zipPath = join(RESOURCES, 'arduino-cli.zip');
    console.log('Downloading arduino-cli...');
    await download(ARDUINO_CLI_URL, zipPath);

    console.log('Extracting...');
    const directory = await unzipper.Open.file(zipPath);
    for (const entry of directory.files) {
      if (entry.path.endsWith('arduino-cli.exe')) {
        await pipeline(entry.stream(), createWriteStream(CLI_PATH));
      }
    }
  } else {
    console.log('arduino-cli already present, skipping download.');
  }

  const env = {
    ...process.env,
    ARDUINO_DIRECTORIES_DATA: DATA_DIR,
    ARDUINO_DIRECTORIES_USER: DATA_DIR,
    ARDUINO_DIRECTORIES_DOWNLOADS: join(DATA_DIR, 'downloads'),
  };

  console.log('Updating core index...');
  execSync(`"${CLI_PATH}" core update-index`, { env, stdio: 'inherit' });

  console.log('Installing arduino:avr core...');
  execSync(`"${CLI_PATH}" core install arduino:avr`, { env, stdio: 'inherit' });

  console.log('Installing libraries...');
  for (const lib of [
    'Servo',
    'LiquidCrystal I2C',
    'DHT sensor library',
    'Adafruit Unified Sensor',
  ]) {
    console.log(`  Installing: ${lib}`);
    execSync(`"${CLI_PATH}" lib install "${lib}"`, { env, stdio: 'inherit' });
  }

  console.log('\nDone. Ready to build.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
