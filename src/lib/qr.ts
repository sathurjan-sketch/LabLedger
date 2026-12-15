import QRCode from "qrcode";
import { getValidatedAppUrl } from "@/lib/env";

export type EquipmentQrFormat = "png" | "svg" | "both";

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

export interface GenerateEquipmentQrOptions {
  format?: EquipmentQrFormat;
}

export async function generateEquipmentQr(
  equipmentId: string,
  baseUrl?: string,
  options: GenerateEquipmentQrOptions = {}
): Promise<GeneratedEquipmentQr> {
  const format = options.format ?? "both";
  const url = buildEquipmentUrl(equipmentId, baseUrl);

  const [qrDataUrl, qrSvg] = await Promise.all([
    format === "svg"
      ? Promise.resolve("")
      : QRCode.toDataURL(url, {
          width: 320,
          margin: 2,
        }),
    format === "png"
      ? Promise.resolve("")
      : QRCode.toString(url, {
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
