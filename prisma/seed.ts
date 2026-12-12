import {
  PrismaClient,
  type BorrowStatus,
  type DamageStatus,
  type EquipmentStatus,
  type Prisma,
  type ReturnCondition,
  type Role,
} from "@prisma/client";

function loadEnvSafely(): void {
  const loadEnvFile = (
    process as NodeJS.Process & { loadEnvFile?: (path?: string) => void }
  ).loadEnvFile;

  if (typeof loadEnvFile !== "function") {
    return;
  }

  for (const filename of [".env.local", ".env"]) {
    try {
      loadEnvFile(filename);
    } catch {
      // Ignore missing env files
    }
  }
}

interface DemoAccountSpec {
  readonly key: "admin" | "assistant" | "student";
  readonly email: string;
  readonly password: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly fullName: string;
  readonly role: Role;
  readonly fallbackClerkId: string;
}

const DEMO_ACCOUNTS: ReadonlyArray<DemoAccountSpec> = [
  {
    key: "admin",
    email: "admin.demo+clerk_test@example.com",
    password: "LabLedger#Admin2026!",
    firstName: "Dr. Elena",
    lastName: "Vance",
    fullName: "Dr. Elena Vance",
    role: "ADMIN",
    fallbackClerkId: "seed_clerk_admin_demo",
  },
  {
    key: "assistant",
    email: "assistant.demo+clerk_test@example.com",
    password: "LabLedger#Staff2026!",
    firstName: "Marcus",
    lastName: "Chen",
    fullName: "Marcus Chen",
    role: "LAB_ASSISTANT",
    fallbackClerkId: "seed_clerk_assistant_demo",
  },
  {
    key: "student",
    email: "student.demo+clerk_test@example.com",
    password: "LabLedger#Student2026!",
    firstName: "Sophia",
    lastName: "Lin",
    fullName: "Sophia Lin",
    role: "STUDENT",
    fallbackClerkId: "seed_clerk_student_demo",
  },
];

interface ClerkUserRecord {
  readonly id: string;
}

interface ClerkErrorPayload {
  readonly errors?: ReadonlyArray<{
    readonly code?: string;
    readonly message?: string;
    readonly long_message?: string;
  }>;
}

function formatClerkError(status: number, payload: unknown): string {
  if (typeof payload === "object" && payload !== null && "errors" in payload) {
    const errors = (payload as ClerkErrorPayload).errors;
    if (Array.isArray(errors) && errors.length > 0) {
      const details = errors
        .map((e) => e.long_message || e.message || e.code || "unknown error")
        .join("; ");
      return `Clerk API HTTP ${status}: ${details}`;
    }
  }
  return `Clerk API HTTP ${status}`;
}

async function ensureClerkDemoUser(
  account: DemoAccountSpec,
  clerkSecretKey: string | undefined
): Promise<{ clerkId: string; syncedWithClerk: boolean }> {
  const secret = clerkSecretKey?.trim();
  if (!secret || secret === "clerk_e2e_placeholder_key") {
    return { clerkId: account.fallbackClerkId, syncedWithClerk: false };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/json",
  };

  const lookupUrl = `https://api.clerk.com/v1/users?email_address=${encodeURIComponent(
    account.email
  )}`;
  const lookupResponse = await fetch(lookupUrl, {
    method: "GET",
    headers,
  });

  if (!lookupResponse.ok) {
    const errBody: unknown = await lookupResponse.json().catch(() => null);
    throw new Error(
      `Failed looking up ${account.email} — ${formatClerkError(
        lookupResponse.status,
        errBody
      )}`
    );
  }

  const existingList = (await lookupResponse.json()) as ClerkUserRecord[];
  const existing = existingList[0];

  if (existing?.id) {
    const patchResponse = await fetch(
      `https://api.clerk.com/v1/users/${encodeURIComponent(existing.id)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          first_name: account.firstName,
          last_name: account.lastName,
          password: account.password,
          skip_password_checks: true,
        }),
      }
    );

    if (!patchResponse.ok) {
      const errBody: unknown = await patchResponse.json().catch(() => null);
      throw new Error(
        `Failed updating Clerk user ${account.email} — ${formatClerkError(
          patchResponse.status,
          errBody
        )}`
      );
    }

    return { clerkId: existing.id, syncedWithClerk: true };
  }

  const createResponse = await fetch("https://api.clerk.com/v1/users", {
    method: "POST",
    headers,
    body: JSON.stringify({
      email_address: [account.email],
      password: account.password,
      first_name: account.firstName,
      last_name: account.lastName,
      skip_password_checks: true,
    }),
  });

  if (!createResponse.ok) {
    const errBody: unknown = await createResponse.json().catch(() => null);
    throw new Error(
      `Failed creating Clerk user ${account.email} — ${formatClerkError(
        createResponse.status,
        errBody
      )}`
    );
  }

  const created = (await createResponse.json()) as ClerkUserRecord;
  return { clerkId: created.id, syncedWithClerk: true };
}

const CATEGORIES: ReadonlyArray<{ name: string; description: string }> = [
  {
    name: "Oscilloscopes & Signal Analyzers",
    description:
      "Mixed-domain oscilloscopes, spectrum analyzers, and waveform generators",
  },
  {
    name: "Power Supplies & Loads",
    description:
      "Programmable DC power supplies, electronic loads, and benchtop sources",
  },
  {
    name: "Microcontrollers & Dev Boards",
    description: "ARM Cortex, FPGA, and embedded IoT development kits",
  },
  {
    name: "3D Printers & Prototyping",
    description:
      "FDM/SLA additive manufacturing units and PCB prototyping tools",
  },
  {
    name: "Multimeters & Bench Tools",
    description:
      "Precision digital multimeters, logic analyzers, and soldering stations",
  },
];

const LOCATIONS: ReadonlyArray<{
  name: string;
  building: string;
  room: string;
}> = [
  {
    name: "Main Electronics Lab",
    building: "Engineering Block A",
    room: "Room 402",
  },
  {
    name: "RF & Wireless Lab",
    building: "Engineering Block A",
    room: "Room 102",
  },
  {
    name: "FabLab Prototyping Studio",
    building: "Innovation Wing",
    room: "Room 301",
  },
  {
    name: "Instrument Tool Crib",
    building: "Engineering Block B",
    room: "Room 105",
  },
];

interface EquipmentSeedSpec {
  readonly assetCode: string;
  readonly name: string;
  readonly serialNumber: string;
  readonly description: string;
  readonly status: EquipmentStatus;
  readonly categoryName: string;
  readonly locationName: string;
}

const EQUIPMENT_UNITS: ReadonlyArray<EquipmentSeedSpec> = [
  {
    assetCode: "LL-OSC-204",
    name: "Tektronix MDO3024",
    serialNumber: "C023419",
    description: "Mixed Domain Oscilloscope, 4ch, 200 MHz, integrated spectrum analyzer.",
    status: "AVAILABLE",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "Main Electronics Lab",
  },
  {
    assetCode: "LL-LGC-112",
    name: "Saleae Logic Pro 16",
    serialNumber: "SL-88412",
    description: "16-channel USB logic analyzer with analog capture and protocol decoders.",
    status: "AVAILABLE",
    categoryName: "Multimeters & Bench Tools",
    locationName: "Main Electronics Lab",
  },
  {
    assetCode: "LL-MCU-301",
    name: "STM32 Nucleo-H743ZI Kit",
    serialNumber: "ST-99201",
    description: "ARM Cortex-M7 development kit with ST-LINK/V2-1 debugger and jumper pack.",
    status: "AVAILABLE",
    categoryName: "Microcontrollers & Dev Boards",
    locationName: "Main Electronics Lab",
  },
  {
    assetCode: "LL-GEN-115",
    name: "Keysight 33500B Waveform Generator",
    serialNumber: "MY578014",
    description: "30 MHz dual-channel function and arbitrary waveform generator.",
    status: "AVAILABLE",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "RF & Wireless Lab",
  },
  {
    assetCode: "LL-DMM-410",
    name: "Fluke 87V Industrial Multimeter",
    serialNumber: "FL-44019",
    description: "True-RMS industrial digital multimeter with temperature probe.",
    status: "AVAILABLE",
    categoryName: "Multimeters & Bench Tools",
    locationName: "Instrument Tool Crib",
  },
  {
    assetCode: "LL-PWR-089",
    name: "Keysight E36313A Triple Output DC Power Supply",
    serialNumber: "MY592102",
    description: "Programmable 160W triple-output bench DC power supply.",
    status: "BORROWED",
    categoryName: "Power Supplies & Loads",
    locationName: "Main Electronics Lab",
  },
  {
    assetCode: "LL-3DP-005",
    name: "Ultimaker S5 Dual-Extrusion 3D Printer",
    serialNumber: "UM5-0941",
    description: "Large-format dual-extrusion FDM printer for functional enclosures.",
    status: "BORROWED",
    categoryName: "3D Printers & Prototyping",
    locationName: "FabLab Prototyping Studio",
  },
  {
    assetCode: "LL-VNA-012",
    name: "Rohde & Schwarz FPC1500 Spectrum Analyzer",
    serialNumber: "RS-150088",
    description: "5 kHz to 3 GHz spectrum analyzer with tracking generator and VNA option.",
    status: "IN_MAINTENANCE",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "RF & Wireless Lab",
  },
  {
    assetCode: "LL-OSC-108",
    name: "Rigol DS1054Z Digital Oscilloscope",
    serialNumber: "DS1ZA2219",
    description: "4-channel 50 MHz digital storage oscilloscope with 4 passive probes.",
    status: "DAMAGED",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "Instrument Tool Crib",
  },
  {
    assetCode: "LL-PWR-042",
    name: "Rigol DP832 Programmable DC Power Supply",
    serialNumber: "DP8C2041",
    description: "195W triple-channel linear programmable DC bench supply.",
    status: "AVAILABLE",
    categoryName: "Power Supplies & Loads",
    locationName: "Instrument Tool Crib",
  },
];

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function main(): Promise<void> {
  loadEnvSafely();

  const prisma = new PrismaClient();
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;

  try {
    // Step A — Create/sync verified Clerk demo accounts & upsert into PostgreSQL
    const userByKey: Record<DemoAccountSpec["key"], { id: string; email: string }> = {
      admin: { id: "", email: "" },
      assistant: { id: "", email: "" },
      student: { id: "", email: "" },
    };

    let clerkSyncedCount = 0;

    for (const account of DEMO_ACCOUNTS) {
      const { clerkId, syncedWithClerk } = await ensureClerkDemoUser(
        account,
        clerkSecretKey
      );
      if (syncedWithClerk) {
        clerkSyncedCount += 1;
      }

      const dbUser = await prisma.user.upsert({
        where: { email: account.email },
        update: {
          clerkId,
          name: account.fullName,
          role: account.role,
          isActive: true,
        },
        create: {
          clerkId,
          email: account.email,
          name: account.fullName,
          role: account.role,
          isActive: true,
        },
      });

      userByKey[account.key] = { id: dbUser.id, email: dbUser.email };
    }

    // Step B — Seed Categories & Lab Locations
    const categoryIdByName = new Map<string, string>();
    for (const category of CATEGORIES) {
      const saved = await prisma.category.upsert({
        where: { name: category.name },
        update: { description: category.description },
        create: category,
      });
      categoryIdByName.set(saved.name, saved.id);
    }

    const locationIdByName = new Map<string, string>();
    for (const location of LOCATIONS) {
      const saved = await prisma.location.upsert({
        where: { name: location.name },
        update: { building: location.building, room: location.room },
        create: location,
      });
      locationIdByName.set(saved.name, saved.id);
    }

    // Step C — Seed Individual Equipment Units (10)
    const equipmentIdByCode = new Map<string, string>();
    for (const unit of EQUIPMENT_UNITS) {
      const categoryId = categoryIdByName.get(unit.categoryName);
      const locationId = locationIdByName.get(unit.locationName);
      if (!categoryId || !locationId) {
        throw new Error(`Missing category or location for ${unit.assetCode}`);
      }

      const saved = await prisma.equipment.upsert({
        where: { assetCode: unit.assetCode },
        update: {
          name: unit.name,
          serialNumber: unit.serialNumber,
          description: unit.description,
          status: unit.status,
          isArchived: false,
          categoryId,
          locationId,
        },
        create: {
          assetCode: unit.assetCode,
          name: unit.name,
          serialNumber: unit.serialNumber,
          description: unit.description,
          status: unit.status,
          isArchived: false,
          categoryId,
          locationId,
        },
      });
      equipmentIdByCode.set(saved.assetCode, saved.id);
    }

    const getEquipmentId = (assetCode: string): string => {
      const id = equipmentIdByCode.get(assetCode);
      if (!id) {
        throw new Error(`Seeded equipment not found: ${assetCode}`);
      }
      return id;
    };

    const admin = userByKey.admin;
    const assistant = userByKey.assistant;
    const student = userByKey.student;

    // Step D — Seed Borrowing Requests (5)
    interface BorrowSeedSpec {
      readonly id: string;
      readonly equipmentId: string;
      readonly studentId: string;
      readonly approvedById: string | null;
      readonly issuedById: string | null;
      readonly returnedToId: string | null;
      readonly status: BorrowStatus;
      readonly purpose: string;
      readonly dueDate: Date;
      readonly issuedAt: Date | null;
      readonly returnedAt: Date | null;
      readonly returnCondition: ReturnCondition | null;
      readonly returnNotes: string | null;
    }

    const borrowSeeds: ReadonlyArray<BorrowSeedSpec> = [
      {
        id: "seed_borrow_01",
        equipmentId: getEquipmentId("LL-PWR-089"),
        studentId: student.id,
        approvedById: assistant.id,
        issuedById: assistant.id,
        returnedToId: null,
        status: "ISSUED",
        purpose: "Senior capstone power rail characterization",
        dueDate: daysFromNow(3),
        issuedAt: daysFromNow(-2),
        returnedAt: null,
        returnCondition: null,
        returnNotes: null,
      },
      {
        id: "seed_borrow_02",
        equipmentId: getEquipmentId("LL-3DP-005"),
        studentId: student.id,
        approvedById: admin.id,
        issuedById: assistant.id,
        returnedToId: null,
        status: "ISSUED",
        purpose: "Custom sensor enclosure fabrication",
        dueDate: daysFromNow(-2),
        issuedAt: daysFromNow(-6),
        returnedAt: null,
        returnCondition: null,
        returnNotes: null,
      },
      {
        id: "seed_borrow_03",
        equipmentId: getEquipmentId("LL-OSC-204"),
        studentId: student.id,
        approvedById: null,
        issuedById: null,
        returnedToId: null,
        status: "PENDING",
        purpose: "SPI bus timing verification for embedded lab",
        dueDate: daysFromNow(4),
        issuedAt: null,
        returnedAt: null,
        returnCondition: null,
        returnNotes: null,
      },
      {
        id: "seed_borrow_04",
        equipmentId: getEquipmentId("LL-LGC-112"),
        studentId: student.id,
        approvedById: assistant.id,
        issuedById: null,
        returnedToId: null,
        status: "APPROVED",
        purpose: "UART/I2C protocol debugging",
        dueDate: daysFromNow(5),
        issuedAt: null,
        returnedAt: null,
        returnCondition: null,
        returnNotes: null,
      },
      {
        id: "seed_borrow_05",
        equipmentId: getEquipmentId("LL-MCU-301"),
        studentId: student.id,
        approvedById: assistant.id,
        issuedById: assistant.id,
        returnedToId: assistant.id,
        status: "RETURNED",
        purpose: "Embedded firmware prototyping lab",
        dueDate: daysFromNow(-5),
        issuedAt: daysFromNow(-10),
        returnedAt: daysFromNow(-6),
        returnCondition: "GOOD",
        returnNotes: "Returned complete with USB cable and jumper pack",
      },
    ];

    for (const borrow of borrowSeeds) {
      await prisma.borrowRequest.upsert({
        where: { id: borrow.id },
        update: {
          equipmentId: borrow.equipmentId,
          studentId: borrow.studentId,
          approvedById: borrow.approvedById,
          issuedById: borrow.issuedById,
          returnedToId: borrow.returnedToId,
          status: borrow.status,
          purpose: borrow.purpose,
          dueDate: borrow.dueDate,
          issuedAt: borrow.issuedAt,
          returnedAt: borrow.returnedAt,
          returnCondition: borrow.returnCondition,
          returnNotes: borrow.returnNotes,
        },
        create: borrow,
      });
    }

    // Seed Damage Reports (3)
    interface DamageSeedSpec {
      readonly id: string;
      readonly equipmentId: string;
      readonly reportedById: string;
      readonly verifiedById: string | null;
      readonly status: DamageStatus;
      readonly description: string;
      readonly repairNotes: string | null;
    }

    const damageSeeds: ReadonlyArray<DamageSeedSpec> = [
      {
        id: "seed_damage_01",
        equipmentId: getEquipmentId("LL-VNA-012"),
        reportedById: assistant.id,
        verifiedById: admin.id,
        status: "IN_REPAIR",
        description:
          "RF N-type input connector loose; calibration drift above 1.2 GHz",
        repairNotes:
          "Replacement connector ordered and scheduled for bench recalibration",
      },
      {
        id: "seed_damage_02",
        equipmentId: getEquipmentId("LL-OSC-108"),
        reportedById: student.id,
        verifiedById: assistant.id,
        status: "VERIFIED",
        description:
          "Channel 2 BNC input shows intermittent vertical offset",
        repairNotes: null,
      },
      {
        id: "seed_damage_03",
        equipmentId: getEquipmentId("LL-DMM-410"),
        reportedById: student.id,
        verifiedById: null,
        status: "PENDING_VERIFICATION",
        description: "Backlight flickers intermittently in resistance mode",
        repairNotes: null,
      },
    ];

    for (const report of damageSeeds) {
      await prisma.damageReport.upsert({
        where: { id: report.id },
        update: {
          equipmentId: report.equipmentId,
          reportedById: report.reportedById,
          verifiedById: report.verifiedById,
          status: report.status,
          description: report.description,
          repairNotes: report.repairNotes,
        },
        create: report,
      });
    }

    // Seed Audit Logs (6 — idempotent append-only via upsert with empty update)
    interface AuditSeedSpec {
      readonly id: string;
      readonly actorId: string;
      readonly action: string;
      readonly entityType: string;
      readonly entityId: string;
      readonly metadata: Prisma.InputJsonValue;
    }

    const auditSeeds: ReadonlyArray<AuditSeedSpec> = [
      {
        id: "seed_audit_01",
        actorId: admin.id,
        action: "SEED_DEMO_ADMIN",
        entityType: "User",
        entityId: admin.id,
        metadata: { email: admin.email, role: "ADMIN" },
      },
      {
        id: "seed_audit_02",
        actorId: admin.id,
        action: "CREATE_EQUIPMENT",
        entityType: "Equipment",
        entityId: getEquipmentId("LL-OSC-204"),
        metadata: { assetCode: "LL-OSC-204", name: "Tektronix MDO3024" },
      },
      {
        id: "seed_audit_03",
        actorId: assistant.id,
        action: "APPROVE_BORROW_REQUEST",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_04",
        metadata: { assetCode: "LL-LGC-112", studentEmail: student.email },
      },
      {
        id: "seed_audit_04",
        actorId: assistant.id,
        action: "ISSUE_EQUIPMENT",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_01",
        metadata: { assetCode: "LL-PWR-089", studentEmail: student.email },
      },
      {
        id: "seed_audit_05",
        actorId: admin.id,
        action: "VERIFY_DAMAGE_REPORT",
        entityType: "DamageReport",
        entityId: "seed_damage_01",
        metadata: {
          assetCode: "LL-VNA-012",
          targetEquipmentStatus: "IN_MAINTENANCE",
        },
      },
      {
        id: "seed_audit_06",
        actorId: assistant.id,
        action: "RETURN_EQUIPMENT",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_05",
        metadata: { assetCode: "LL-MCU-301", returnCondition: "GOOD" },
      },
    ];

    for (const log of auditSeeds) {
      await prisma.auditLog.upsert({
        where: { id: log.id },
        update: {},
        create: log,
      });
    }

    const [
      userCount,
      categoryCount,
      locationCount,
      equipmentCount,
      borrowCount,
      damageCount,
      auditCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.category.count(),
      prisma.location.count(),
      prisma.equipment.count(),
      prisma.borrowRequest.count(),
      prisma.damageReport.count(),
      prisma.auditLog.count(),
    ]);

    console.log(
      `Seed completed cleanly (Clerk demo accounts synced: ${clerkSyncedCount}/${DEMO_ACCOUNTS.length}).`
    );
    console.table({
      User: userCount,
      Category: categoryCount,
      Location: locationCount,
      Equipment: equipmentCount,
      BorrowRequest: borrowCount,
      DamageReport: damageCount,
      AuditLog: auditCount,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Failed to seed database.";
  console.error(message);
  process.exitCode = 1;
});
