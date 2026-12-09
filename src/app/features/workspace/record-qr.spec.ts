import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { qrBase, recordCode } from './record-qr';

describe('QR de registros XAE', () => {
  const id = '5ee0d3a1-3745-4e1e-8bc1-444f215a7292';

  it('recupera el identificador al escanear el QR de la web', () => {
    const symbol = QRCode.create(qrBase + id, { errorCorrectionLevel: 'M' }).modules;
    const size = (symbol.size + 8) * 6;
    const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let row = 0; row < symbol.size; row++) {
      for (let col = 0; col < symbol.size; col++) {
        if (!symbol.get(row, col)) continue;
        for (let dy = 0; dy < 6; dy++) {
          for (let dx = 0; dx < 6; dx++) {
            const offset = (((row + 4) * 6 + dy) * size + (col + 4) * 6 + dx) * 4;
            pixels.fill(0, offset, offset + 3);
          }
        }
      }
    }
    const hit = jsQR(pixels, size, size);
    expect(recordCode(hit?.data ?? '')).toBe(id);
  });

  it('conserva etiquetas de inventario anteriores y rechaza enlaces ajenos y credenciales', () => {
    expect(recordCode('XAE-EQUIPO:' + id)).toBe('XAE-EQUIPO:' + id);
    expect(recordCode(id)).toBe(id);
    for (const invalid of ['XAE-MEMBER:' + id, 'https://example.org/qr/' + id, qrBase + id + '/edit',
      qrBase + id + '?action=delete', qrBase + 'XAE-EQUIPO:' + id, 'javascript:alert(1)', 'a'.repeat(64)]) {
      expect(recordCode(invalid)).toBeNull();
    }
  });
});
