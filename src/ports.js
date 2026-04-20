const { SerialPort } = require('serialport');

const ARDUINO_VENDORS = new Set([
  '2341',
  '2A03',
  '1A86',
  '0403',
  '10C4',
  '1B4F',
]);

async function listPorts() {
  const ports = await SerialPort.list();
  return ports.map(p => ({
    path: p.path,
    manufacturer: p.manufacturer || null,
    vendorId: (p.vendorId || '').toUpperCase(),
    productId: (p.productId || '').toUpperCase(),
    serial: p.serialNumber || null,
    friendlyName: p.friendlyName || p.path,
    likely_arduino: ARDUINO_VENDORS.has((p.vendorId || '').toUpperCase()),
  }));
}

module.exports = { listPorts };
