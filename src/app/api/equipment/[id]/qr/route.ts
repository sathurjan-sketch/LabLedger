import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { generateEquipmentQr } from "@/lib/qr";
import { parseIdParam } from "@/lib/request";
import { getEquipmentById } from "@/server/services/equipment.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    await requireUser();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "equipment ID");

    const equipment = await getEquipmentById(id);
    const { url, qrDataUrl, qrSvg } = await generateEquipmentQr(equipment.id);

    const response = ok({
      equipmentId: equipment.id,
      assetCode: equipment.assetCode,
      name: equipment.name,
      url,
      qrDataUrl,
      qrSvg,
    });
    response.headers.set("Cache-Control", "private, max-age=3600");
    return response;
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
