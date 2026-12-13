"use client";

import Image from "next/image";
import Link from "next/link";
import { Download, Printer, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface EquipmentQrCardProps {
  equipmentId: string;
  assetCode: string;
  name: string;
  locationName?: string;
  url: string;
  qrDataUrl: string;
  canPrintLabel: boolean;
}

export function EquipmentQrCard({
  equipmentId,
  assetCode,
  name,
  locationName,
  url,
  qrDataUrl,
  canPrintLabel,
}: EquipmentQrCardProps) {
  function handleDownloadPng(): void {
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${assetCode}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <Card className="bg-white print:border-2 print:border-slate-900 print:shadow-none">
      <CardHeader className="pb-3 print:pb-2">
        <div className="flex items-center gap-2">
          <QrCode
            className="h-5 w-5 text-primary print:hidden"
            aria-hidden="true"
          />
          <CardTitle className="text-lg">Equipment QR Label</CardTitle>
        </div>
        <CardDescription className="print:hidden">
          Scan with a phone camera to open this asset&apos;s live status page.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col items-center text-center">
        <div className="rounded-[6px] border border-[#E1E6ED] bg-white p-3 print:border-0 print:p-1">
          <Image
            src={qrDataUrl}
            alt={`QR code for ${assetCode} (${name})`}
            width={220}
            height={220}
            loading="lazy"
            decoding="async"
            unoptimized
            className="h-52 w-52"
          />
        </div>

        <div className="mt-4 space-y-1">
          <p className="font-mono text-base font-bold tracking-wider text-[#172335]">
            {assetCode}
          </p>
          <p className="text-sm font-medium text-[#172335]">{name}</p>
          {locationName ? (
            <p className="text-xs text-[#64748B]">{locationName}</p>
          ) : null}
          <p className="break-all pt-1 font-mono text-[11px] text-[#64748B]">
            {url}
          </p>
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap justify-center gap-2 print:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleDownloadPng}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download QR (PNG)</span>
        </Button>
        {canPrintLabel ? (
          <Button size="sm" asChild>
            <Link href={`/equipment/${equipmentId}/print`} prefetch={false}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print QR Label</span>
            </Link>
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
}
