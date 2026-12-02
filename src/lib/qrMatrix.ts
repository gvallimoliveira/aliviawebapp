import qrcode from "qrcode-generator";

/** Módulos (true = escuro) do QR code de um texto, sem margem. Desenhado como
 *  vetor no PDF, então o código impresso leva exatamente ao texto recebido. */
export function qrModules(text: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(text, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}
