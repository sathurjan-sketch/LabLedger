import QRCode from "qrcode";

const DEFAULT_APP_URL = "http://localhost:3000";

export function buildEquipmentUrl(
  equipmentId: string,
  baseUrl?: string
): string {
  const rawBaseUrl =
    baseUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_APP_URL;
  const normalizedBaseUrl =
    rawBaseUrl.trim().replace(/\/+$/, "") || DEFAULT_APP_URL;

  return `${normalizedBaseUrl}/equipment/${equipmentId}`;
}

export interface GeneratedEquipmentQr {
  url: string;
  qrDataUrl: string;
  qrSvg: string;
}

export async function generateEquipmentQr(
  equipmentId: string,
  baseUrl?: string
): Promise<GeneratedEquipmentQr> {
  const url = buildEquipmentUrl(equipmentId, baseUrl);
  const [qrDataUrl, qrSvg] = await Promise.all([
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
    }),
    QRCode.toString(url, {
      type: "svg",
      margin: 2,
    }),
  ]);

  return {
    url,
    qrDataUrl,
    qrSvg,
  };
}
