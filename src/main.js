const { app, dialog } = require('electron');
const { startServer, stopServer } = require('./server');
const { createTray } = require('./tray');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  dialog.showErrorBox(
    'EptimLink sudah berjalan',
    'EptimLink sudah berjalan di sistem tray. ' +
    'Cari ikon di sebelah kanan bawah skrin.'
  );
  app.quit();
}

app.dock?.hide();

let tray = null;

app.whenReady().then(async () => {
  try {
    await startServer({ port: 17261 });
    tray = createTray();
  } catch (err) {
    dialog.showErrorBox(
      'EptimLink gagal dimulakan',
      `Ralat: ${err.message}\n\nPort 17261 mungkin digunakan oleh aplikasi lain.`
    );
    app.quit();
  }
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});

app.on('before-quit', async () => {
  await stopServer();
  if (tray) tray.destroy();
});
