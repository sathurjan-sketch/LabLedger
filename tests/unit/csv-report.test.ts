import { describe, expect, it, vi } from "vitest";
import { escapeCsvCell, toCsvString } from "@/lib/csv";
import {
  generateAuditLogsCsv,
  generateBorrowingsCsv,
  generateInventoryCsv,
  sanitizeAuditMetadataForCsv,
  streamInventoryCsv,
  type AuditLogReportDbClient,
  type ReportDbClient,
} from "@/server/services/report.service";

const FIXED_NOW = new Date("2026-12-12T12:00:00.000Z");

describe("CSV utility (src/lib/csv.ts)", () => {
  it("escapes commas, double quotes, and newlines per RFC 4180", () => {
    expect(escapeCsvCell("Oscilloscope, 100MHz")).toBe(
      '"Oscilloscope, 100MHz"'
    );
    expect(escapeCsvCell('Bench "A"')).toBe('"Bench ""A"""');
    expect(escapeCsvCell("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell(FIXED_NOW)).toBe("2026-12-12T12:00:00.000Z");
  });

  it("neutralizes spreadsheet formula-injection prefixes (=, +, -, @, tab, CR)", () => {
    expect(escapeCsvCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A5)")).toBe("'+SUM(A1:A5)");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@HYPERLINK(\"http://evil\")")).toBe(
      '"\'@HYPERLINK(""http://evil"")"'
    );
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(escapeCsvCell("\r=1+1")).toBe('"\'\r=1+1"');
  });

  it("joins headers and rows with CRLF line endings", () => {
    const csv = toCsvString(
      ["Code", "Name"],
      [
        ["OSC-01", "Scope, Pro"],
        ["DMM-02", "=1+1"],
      ]
    );
    expect(csv).toBe('Code,Name\r\nOSC-01,"Scope, Pro"\r\nDMM-02,\'=1+1');
  });
});

describe("Report service (F-08)", () => {
  it("generates sanitized inventory CSV excluding archived items by default", async () => {
    const findManyEquipment = vi.fn(async () => [
      {
        assetCode: "OSC-001",
        name: '=HYPERLINK("http://bad"), Scope',
        serialNumber: 'SN-"42"',
        status: "AVAILABLE" as const,
        isArchived: false,
        createdAt: FIXED_NOW,
        category: { name: "Oscilloscopes" },
        location: { name: "Lab A" },
      },
    ]);

    const client: ReportDbClient = {
      equipment: { findMany: findManyEquipment },
      borrowRequest: { findMany: vi.fn(async () => []) },
    };

    const csv = await generateInventoryCsv({}, { client });

    expect(findManyEquipment).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isArchived: false },
        orderBy: { assetCode: "asc" },
      })
    );

    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "Asset Code,Name,Serial Number,Category,Location,Status,Archived,Created At"
    );
    expect(lines[1]).toBe(
      'OSC-001,"\'=HYPERLINK(""http://bad""), Scope","SN-""42""",Oscilloscopes,Lab A,AVAILABLE,No,2026-12-12T12:00:00.000Z'
    );
  });

  it("generates sanitized borrowings CSV with computed Overdue flag", async () => {
    const findManyBorrowings = vi.fn(async () => [
      {
        id: "req_1",
        status: "ISSUED" as const,
        dueDate: new Date("2026-12-10T12:00:00.000Z"),
        issuedAt: new Date("2026-12-08T12:00:00.000Z"),
        returnedAt: null,
        returnCondition: null,
        createdAt: new Date("2026-12-08T10:00:00.000Z"),
        equipment: { assetCode: "OSC-001", name: "Tektronix Scope" },
        student: { name: "+Ada", email: "ada@uni.edu" },
        approvedBy: { name: "Bob Staff" },
        issuedBy: { name: "Bob Staff" },
        returnedTo: null,
      },
    ]);

    const client: ReportDbClient = {
      equipment: { findMany: vi.fn(async () => []) },
      borrowRequest: { findMany: findManyBorrowings },
    };

    const csv = await generateBorrowingsCsv(
      { overdueOnly: true },
      { client, now: () => FIXED_NOW }
    );

    expect(findManyBorrowings).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: "ISSUED", dueDate: { lt: FIXED_NOW } },
      })
    );

    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "Request ID,Asset Code,Equipment Name,Student Name,Student Email,Status,Overdue,Due Date,Approved By,Issued At,Returned At,Return Condition,Created At"
    );
    expect(lines[1]).toContain("'+Ada,ada@uni.edu,ISSUED,Yes,");
  });

  it("generates sanitized audit logs CSV with formula-injection protection", async () => {
    const findManyAuditLogs = vi.fn(async () => [
      {
        createdAt: FIXED_NOW,
        action: "ISSUE_EQUIPMENT",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_01",
        metadata: { assetCode: "=LL-PWR-089" },
        actor: {
          name: "+Marcus Chen",
          email: "assistant.demo+clerk_test@example.com",
          role: "LAB_ASSISTANT" as const,
        },
      },
    ]);

    const client: AuditLogReportDbClient = {
      auditLog: { findMany: findManyAuditLogs },
    };

    const csv = await generateAuditLogsCsv(
      { entityType: "BorrowRequest", search: "LL-PWR" },
      { client }
    );

    expect(findManyAuditLogs).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          entityType: "BorrowRequest",
        }),
        orderBy: { createdAt: "desc" },
      })
    );

    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "Timestamp,Actor Name,Actor Email,Actor Role,Action,Entity Type,Entity ID,Metadata"
    );
    expect(lines[1]).toContain(
      "2026-12-12T12:00:00.000Z,'+Marcus Chen,assistant.demo+clerk_test@example.com,LAB_ASSISTANT,ISSUE_EQUIPMENT,BorrowRequest,seed_borrow_01,"
    );
  });

  it("redacts sensitive keys and truncates oversized audit metadata in CSV", () => {
    const sanitized = sanitizeAuditMetadataForCsv({
      assetCode: "LL-OSC-1",
      password: "do-not-export",
      clerkId: "user_internal",
      nested: { token: "tok_secret" },
    });
    expect(sanitized).toContain("LL-OSC-1");
    expect(sanitized).not.toContain("do-not-export");
    expect(sanitized).not.toContain("user_internal");
    expect(sanitized).not.toContain("tok_secret");
    expect(sanitized).toContain("[REDACTED]");

    const truncated = sanitizeAuditMetadataForCsv({
      note: "x".repeat(800),
    });
    expect(truncated.endsWith("...[truncated]")).toBe(true);
  });

  it("streams inventory CSV with narrow select and respects maxRows cap", async () => {
    const findManyEquipment = vi.fn(async () => [
      {
        id: "eq_1",
        assetCode: "OSC-001",
        name: "Scope 1",
        serialNumber: null,
        status: "AVAILABLE" as const,
        isArchived: false,
        createdAt: FIXED_NOW,
        category: { name: "Scopes" },
        location: { name: "Lab A" },
      },
      {
        id: "eq_2",
        assetCode: "OSC-002",
        name: "Scope 2",
        serialNumber: null,
        status: "AVAILABLE" as const,
        isArchived: false,
        createdAt: FIXED_NOW,
        category: { name: "Scopes" },
        location: { name: "Lab A" },
      },
    ]);

    const client: ReportDbClient = {
      equipment: { findMany: findManyEquipment },
      borrowRequest: { findMany: vi.fn(async () => []) },
    };

    const stream = streamInventoryCsv({}, { client, maxRows: 2 });
    const text = await new Response(stream).text();
    const lines = text.split("\r\n");

    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("OSC-001");
    expect(lines[2]).toContain("OSC-002");
    expect(findManyEquipment).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 2,
        select: expect.objectContaining({
          assetCode: true,
          category: { select: { name: true } },
          location: { select: { name: true } },
        }),
      })
    );
  });
});
