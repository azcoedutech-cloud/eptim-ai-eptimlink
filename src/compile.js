const { spawn } = require('node:child_process');
const { writeFile, mkdtemp, rm, mkdir } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { app } = require('electron');

function arduinoCliPath() {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'arduino-cli.exe');
  }
  return join(__dirname, '..', 'resources', 'arduino-cli.exe');
}

function arduinoDataPath() {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'arduino-data');
  }
  return join(__dirname, '..', 'resources', 'arduino-data');
}

function runCli(args, { onStdout, onStderr } = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(arduinoCliPath(), args, {
      env: {
        ...process.env,
        ARDUINO_DIRECTORIES_DATA: arduinoDataPath(),
        ARDUINO_DIRECTORIES_USER: arduinoDataPath(),
        ARDUINO_DIRECTORIES_DOWNLOADS: join(arduinoDataPath(), 'downloads'),
      },
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', d => {
      stdout += d;
      if (onStdout) onStdout(d.toString());
    });

    proc.stderr.on('data', d => {
      stderr += d;
      if (onStderr) onStderr(d.toString());
    });

    proc.on('close', code => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr || `arduino-cli exited with code ${code}`));
    });

    proc.on('error', reject);
  });
}

async function compileAndUpload({ code, port, fqbn, onProgress }) {
  onProgress?.(5, 'Menyediakan fail...');

  const sketchDir = await mkdtemp(join(tmpdir(), 'eptim-sketch-'));
  const sketchPath = join(sketchDir, 'sketch');
  await mkdir(sketchPath, { recursive: true });
  const inoPath = join(sketchPath, 'sketch.ino');
  await writeFile(inoPath, code, 'utf-8');

  try {
    onProgress?.(15, 'Menyusun kod...');

    await runCli([
      'compile',
      '-b', fqbn,
      '--build-path', join(sketchDir, 'build'),
      sketchPath,
    ]);

    onProgress?.(60, 'Memuat naik ke Arduino...');

    await runCli([
      'upload',
      '-b', fqbn,
      '-p', port,
      '--input-dir', join(sketchDir, 'build'),
      sketchPath,
    ], {
      onStderr: (data) => {
        const match = data.match(/(\d+)%/);
        if (match) {
          const pct = 60 + Math.round((parseInt(match[1]) / 100) * 35);
          onProgress?.(pct, `Memuat naik... ${match[1]}%`);
        }
      },
    });

    onProgress?.(100, 'Selesai!');
  } finally {
    rm(sketchDir, { recursive: true, force: true }).catch(() => {});
  }
}

module.exports = { compileAndUpload };
