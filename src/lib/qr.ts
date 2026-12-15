import QRCode from "qrcode";
import { getValidatedAppUrl } from "@/lib/env";

export function buildEquipmentUrl(
  equipmentId: string,
  baseUrl?: string
): string {
  const normalizedBaseUrl = getValidatedAppUrl(baseUrl);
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
