# EptimLink

Local desktop bridge app that lets the ViBlock web app (eptim.ai/viblock)
flash Arduino Uno boards over USB. Inspired by TryMake's MAKE_Link and
Makeblock's mLink.

## How it works

1. User installs EptimLink on their Windows machine.
2. When launched, it runs silently in the system tray.
3. A local WebSocket server listens on `127.0.0.1:17261`.
4. The ViBlock web app detects the bridge via WebSocket handshake.
5. When user clicks "Upload to Arduino" in the browser, the web app
   sends the C++ source code + selected COM port to the bridge.
6. The bridge compiles the code using bundled arduino-cli and uploads
   the resulting .hex to the Arduino over serial.
7. Progress is reported back to the browser via WebSocket messages.

## Development

```bash
# First-time setup: downloads arduino-cli and pre-installs AVR core
# + libraries into resources/arduino-data/
npm install
npm run prepare

# Run in dev mode
npm start

# Build Windows installer
npm run dist
# Output: dist/EptimLink Setup 0.1.0.exe  (NSIS installer)
#         dist/EptimLink-0.1.0-portable.exe (no-install version)
```

### Icon

A placeholder `resources/icon.ico` is generated automatically the first time
you run `node scripts/gen-icon.js`. Replace it with the real Eptim brand icon
before shipping. The file must be a valid `.ico` containing at least a 256x256
image.

## Protocol

The bridge and web app exchange JSON messages over WebSocket:

```
Bridge sends on connect:
  { type: 'hello', app: 'EptimLink', version: '0.1.0', protocol: 1 }

Web app can send:
  { type: 'ping', id: '...' }
  { type: 'list_ports', id: '...' }
  { type: 'upload', id: '...', code: '<C++ source>', port: 'COM5',
    fqbn: 'arduino:avr:uno' }

Bridge responds with:
  { type: 'pong', id: '...' }
  { type: 'ports', id: '...', ports: [{ path: 'COM5', ... }] }
  { type: 'progress', id: '...', percent: 50, status: 'Uploading...' }
  { type: 'done', id: '...' }
  { type: 'error', id: '...', message: '...' }
```

## Security

- The WebSocket server binds to `127.0.0.1` only — never reachable from the
  network.
- Origin checking: only `https://eptim.ai`, `https://eptim.edu`, and a few
  localhost dev origins are accepted. All other origins are rejected at
  connection time.
- Code size is capped at 400 KB.
- Sketch files are written to a system temp directory and cleaned up after
  each compile/upload.

## Project structure

```
eptimlink/
├── package.json
├── electron-builder.yml
├── resources/
│   ├── icon.ico                  (placeholder; replace with brand icon)
│   ├── arduino-cli.exe           (downloaded by npm run prepare)
│   └── arduino-data/             (pre-populated AVR core + libs)
├── src/
│   ├── main.js                   (Electron main process — tray, lifecycle)
│   ├── server.js                 (WebSocket server + message router)
│   ├── compile.js                (wraps arduino-cli compile + upload)
│   ├── ports.js                  (lists COM ports via serialport)
│   └── tray.js                   (tray icon, menu, status)
└── scripts/
    ├── prepare-arduino.js        (downloads arduino-cli + pre-installs core)
    └── gen-icon.js               (generates placeholder icon.ico)
```

## Bundled dependencies

- **arduino-cli 1.0.4** — Arduino's official CLI tool, bundled so the user
  never needs to install anything separately.
- **arduino:avr core** — AVR toolchain pre-installed at build time so users
  don't need internet after installation.
- **Libraries** pre-installed: Servo, LiquidCrystal I2C, DHT sensor library,
  Adafruit Unified Sensor.

## Building the installer

Requires a Windows machine (or Windows CI runner) with Node.js 20+ and
Git. Run `npm run dist` — this will:

1. Download arduino-cli if not already present.
2. Pre-install the AVR core and libraries into `resources/arduino-data/`.
3. Run electron-builder to produce:
   - `dist/EptimLink Setup 0.1.0.exe` — NSIS installer with Start Menu shortcut
   - `dist/EptimLink-0.1.0-portable.exe` — standalone portable executable

## © EPTIM AI SDN. BHD.
