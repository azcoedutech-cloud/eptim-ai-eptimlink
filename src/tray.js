const { Tray, Menu, nativeImage, app, shell, dialog } = require('electron');
const path = require('path');
const { getStatus } = require('./server');

function createTray() {
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.ico')
    : path.join(__dirname, '..', 'resources', 'icon.ico');

  const tray = new Tray(nativeImage.createFromPath(iconPath));
  tray.setToolTip('EptimLink — Arduino bridge untuk ViBlock');

  function rebuildMenu() {
    const status = getStatus();
    const menu = Menu.buildFromTemplate([
      {
        label: status.running
          ? `\u2713 Berjalan pada port ${status.port}`
          : '\u2717 Tidak berjalan',
        enabled: false,
      },
      {
        label: `Sambungan aktif: ${status.connections}`,
        enabled: false,
      },
      { type: 'separator' },
      {
        label: 'Buka ViBlock',
        click: () => shell.openExternal('https://eptim.ai/viblock'),
      },
      {
        label: 'Tentang EptimLink',
        click: () => {
          dialog.showMessageBox({
            type: 'info',
            title: 'EptimLink',
            message: `EptimLink v${app.getVersion()}`,
            detail:
              'Jambatan Arduino untuk ViBlock.\n\n' +
              'Jalankan aplikasi ini di latar belakang semasa ' +
              'menggunakan ViBlock di pelayar untuk memuat naik ' +
              'kod ke papan Arduino anda.\n\n' +
              '\u00a9 EPTIM AI SDN. BHD.',
          });
        },
      },
      { type: 'separator' },
      {
        label: 'Keluar',
        click: () => app.quit(),
      },
    ]);
    tray.setContextMenu(menu);
  }

  rebuildMenu();
  setInterval(rebuildMenu, 2000);

  return tray;
}

module.exports = { createTray };
