import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("returns HTTP 200 with { data: { status: 'ok' } }", async () => {
    const response = await GET();
    const body = (await response.json()) as { data: { status: string } };

    expect(response.status).toBe(200);
    expect(body).toEqual({ data: { status: "ok" } });
  });
});
