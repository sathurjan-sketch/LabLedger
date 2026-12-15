import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PrintTriggerButton } from "@/components/features/equipment/PrintTriggerButton";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "@/lib/errors";
import { generateEquipmentQr } from "@/lib/qr";
import { getEquipmentById } from "@/server/services/equipment.service";

export const dynamic = "force-dynamic";

interface EquipmentPrintPageProps {
  params: Promise<{ id: string }>;
}

export default async function EquipmentPrintPage({
  params,
}: EquipmentPrintPageProps) {
  const { id } = await params;

  try {
    await requireRole("LAB_ASSISTANT");
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    if (error instanceof ForbiddenError) {
      redirect(`/equipment/${id}`);
    }
    throw error;
  }

  let equipment;
  try {
    equipment = await getEquipmentById(id);
  } catch (error: unknown) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }

  const qrResult = await generateEquipmentQr(equipment.id, undefined, {
    format: "png",
  });

  return (
    <div className="mx-auto max-w-xl space-y-6 print:m-0 print:max-w-none print:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href={`/equipment/${equipment.id}`} prefetch={false}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Asset Details</span>
          </Link>
        </Button>
        <PrintTriggerButton />
      </div>

      <section
        aria-label="Printable equipment QR sticker"
        className="mx-auto w-full max-w-sm rounded-xl border-2 border-slate-900 bg-white p-6 text-center shadow-sm print:mx-0 print:rounded-none print:border-2 print:shadow-none"
      >
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-600">
          LabLedger Asset Tag
        </p>

        <div className="my-4 flex justify-center">
          <Image
            src={qrResult.qrDataUrl}
            alt={`Printable QR code for ${equipment.assetCode} (${equipment.name})`}
            width={240}
            height={240}
            unoptimized
            className="h-56 w-56"
          />
        </div>

        <p className="font-mono text-2xl font-extrabold tracking-wider text-slate-900">
          {equipment.assetCode}
        </p>
        <p className="mt-1 text-base font-semibold text-slate-900">
          {equipment.name}
        </p>
        <p className="mt-1 text-xs text-slate-700">
          {equipment.category.name} · {equipment.location.name}
        </p>
        <p className="mt-3 break-all font-mono text-[10px] text-slate-500">
          {qrResult.url}
        </p>
      </section>
    </div>
  );
}
