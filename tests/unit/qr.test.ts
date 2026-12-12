import { afterEach, describe, expect, it } from "vitest";
import { buildEquipmentUrl, generateEquipmentQr } from "@/lib/qr";

describe("QR code generator (src/lib/qr.ts)", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("builds canonical equipment URL and strips trailing slashes", () => {
    expect(
      buildEquipmentUrl("eq_123", "https://lab-ledger-jet.vercel.app///")
    ).toBe("https://lab-ledger-jet.vercel.app/equipment/eq_123");
  });

  it("uses NEXT_PUBLIC_APP_URL when baseUrl is omitted and falls back to localhost", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://lab.example.edu/";
    expect(buildEquipmentUrl("eq_456")).toBe(
      "https://lab.example.edu/equipment/eq_456"
    );

    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(buildEquipmentUrl("eq_789")).toBe(
      "http://localhost:3000/equipment/eq_789"
    );
  });

  it("generates an on-demand PNG data URL and SVG markup for the equipment URL", async () => {
    const result = await generateEquipmentQr(
      "eq_abc",
      "https://lab-ledger-jet.vercel.app"
    );

    expect(result.url).toBe(
      "https://lab-ledger-jet.vercel.app/equipment/eq_abc"
    );
    expect(result.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(result.qrDataUrl.length).toBeGreaterThan(100);
    expect(result.qrSvg).toContain("<svg");
    expect(result.qrSvg).toContain("</svg>");
  });
});
