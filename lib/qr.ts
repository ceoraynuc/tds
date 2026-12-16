import 'server-only';
import QRCode from 'qrcode';
export const passPayload = (code: string) => `TDS1:${code}`;
export async function qrSvg(text: string) {
  return QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#12231f', light: '#ffffff' } });
}
