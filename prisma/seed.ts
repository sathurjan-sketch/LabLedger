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

function offsetTime(
  baseMs: number,
  offset: { days?: number; hours?: number; minutes?: number }
): Date {
  const deltaMs =
    ((offset.days ?? 0) * 24 * 60 +
      (offset.hours ?? 0) * 60 +
      (offset.minutes ?? 0)) *
    60 *
    1000;
  return new Date(baseMs + deltaMs);
}

interface EquipmentSeedSpec {
  readonly assetCode: string;
  readonly name: string;
  readonly serialNumber: string;
  readonly description: string;
  readonly status: EquipmentStatus;
  readonly categoryName: string;
  readonly locationName: string;
  readonly registeredOffset: { days?: number; hours?: number; minutes?: number };
  readonly updatedOffset: { days?: number; hours?: number; minutes?: number };
}

const EQUIPMENT_UNITS: ReadonlyArray<EquipmentSeedSpec> = [
  {
    assetCode: "LL-3DP-005",
    name: "Ultimaker S5 Dual-Extrusion 3D Printer",
    serialNumber: "UM5-0941",
    description:
      "Large-format dual-extrusion FDM printer for functional enclosures.",
    status: "BORROWED",
    categoryName: "3D Printers & Prototyping",
    locationName: "FabLab Prototyping Studio",
    registeredOffset: { days: -16, hours: -2, minutes: -10 },
    updatedOffset: { days: -6, hours: -2, minutes: -5 },
  },
  {
    assetCode: "LL-VNA-012",
    name: "Rohde & Schwarz FPC1500 Spectrum Analyzer",
    serialNumber: "RS-150088",
    description:
      "5 kHz to 3 GHz spectrum analyzer with tracking generator and VNA option.",
    status: "IN_MAINTENANCE",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "RF & Wireless Lab",
    registeredOffset: { days: -15, hours: -4, minutes: -25 },
    updatedOffset: { days: -2, hours: -4, minutes: -15 },
  },
  {
    assetCode: "LL-OSC-204",
    name: "Tektronix MDO3024",
    serialNumber: "C023419",
    description:
      "Mixed Domain Oscilloscope, 4ch, 200 MHz, integrated spectrum analyzer.",
    status: "AVAILABLE",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "Main Electronics Lab",
    registeredOffset: { days: -14, hours: -3, minutes: -15 },
    updatedOffset: { days: -14, hours: -3, minutes: -15 },
  },
  {
    assetCode: "LL-PWR-089",
    name: "Keysight E36313A Triple Output DC Power Supply",
    serialNumber: "MY592102",
    description: "Programmable 160W triple-output bench DC power supply.",
    status: "BORROWED",
    categoryName: "Power Supplies & Loads",
    locationName: "Main Electronics Lab",
    registeredOffset: { days: -13, hours: -1, minutes: -40 },
    updatedOffset: { days: -2, hours: -3, minutes: -10 },
  },
  {
    assetCode: "LL-LGC-112",
    name: "Saleae Logic Pro 16",
    serialNumber: "SL-88412",
    description:
      "16-channel USB logic analyzer with analog capture and protocol decoders.",
    status: "AVAILABLE",
    categoryName: "Multimeters & Bench Tools",
    locationName: "Main Electronics Lab",
    registeredOffset: { days: -12, hours: -5, minutes: -5 },
    updatedOffset: { days: -12, hours: -5, minutes: -5 },
  },
  {
    assetCode: "LL-MCU-301",
    name: "STM32 Nucleo-H743ZI Kit",
    serialNumber: "ST-99201",
    description:
      "ARM Cortex-M7 development kit with ST-LINK/V2-1 debugger and jumper pack.",
    status: "AVAILABLE",
    categoryName: "Microcontrollers & Dev Boards",
    locationName: "Main Electronics Lab",
    registeredOffset: { days: -11, hours: -6, minutes: -20 },
    updatedOffset: { days: -6, hours: -4, minutes: -30 },
  },
  {
    assetCode: "LL-OSC-108",
    name: "Rigol DS1054Z Digital Oscilloscope",
    serialNumber: "DS1ZA2219",
    description:
      "4-channel 50 MHz digital storage oscilloscope with 4 passive probes.",
    status: "DAMAGED",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "Instrument Tool Crib",
    registeredOffset: { days: -9, hours: -2, minutes: -35 },
    updatedOffset: { days: -2, hours: -18, minutes: -10 },
  },
  {
    assetCode: "LL-GEN-115",
    name: "Keysight 33500B Waveform Generator",
    serialNumber: "MY578014",
    description:
      "30 MHz dual-channel function and arbitrary waveform generator.",
    status: "AVAILABLE",
    categoryName: "Oscilloscopes & Signal Analyzers",
    locationName: "RF & Wireless Lab",
    registeredOffset: { days: -7, hours: -4, minutes: -50 },
    updatedOffset: { days: -7, hours: -4, minutes: -50 },
  },
  {
    assetCode: "LL-DMM-410",
    name: "Fluke 87V Industrial Multimeter",
    serialNumber: "FL-44019",
    description:
      "True-RMS industrial digital multimeter with temperature probe.",
    status: "AVAILABLE",
    categoryName: "Multimeters & Bench Tools",
    locationName: "Instrument Tool Crib",
    registeredOffset: { days: -5, hours: -3, minutes: -12 },
    updatedOffset: { days: -5, hours: -3, minutes: -12 },
  },
  {
    assetCode: "LL-PWR-042",
    name: "Rigol DP832 Programmable DC Power Supply",
    serialNumber: "DP8C2041",
    description: "195W triple-channel linear programmable DC bench supply.",
    status: "AVAILABLE",
    categoryName: "Power Supplies & Loads",
    locationName: "Instrument Tool Crib",
    registeredOffset: { days: -1, hours: -2, minutes: -18 },
    updatedOffset: { days: -1, hours: -2, minutes: -18 },
  },
];

async function main(): Promise<void> {
  loadEnvSafely();

  const prisma = new PrismaClient();
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;
  const nowMs = Date.now();

  try {
    // Step A — Create/sync verified Clerk demo accounts & upsert into PostgreSQL
    const userByKey: Record<
      DemoAccountSpec["key"],
      { id: string; email: string }
    > = {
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

    // Step C — Seed Individual Equipment Units (10) with staggered historical timestamps
    const equipmentIdByCode = new Map<string, string>();
    for (const unit of EQUIPMENT_UNITS) {
      const categoryId = categoryIdByName.get(unit.categoryName);
      const locationId = locationIdByName.get(unit.locationName);
      if (!categoryId || !locationId) {
        throw new Error(`Missing category or location for ${unit.assetCode}`);
      }

      const createdAt = offsetTime(nowMs, unit.registeredOffset);
      const updatedAt = offsetTime(nowMs, unit.updatedOffset);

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
          createdAt,
          updatedAt,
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
          createdAt,
          updatedAt,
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

    // Step D — Seed Borrowing Requests (5) with causally consistent timelines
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
      readonly createdAt: Date;
      readonly updatedAt: Date;
    }

    const borrowSeeds: ReadonlyArray<BorrowSeedSpec> = [
      {
        id: "seed_borrow_05",
        equipmentId: getEquipmentId("LL-MCU-301"),
        studentId: student.id,
        approvedById: assistant.id,
        issuedById: assistant.id,
        returnedToId: assistant.id,
        status: "RETURNED",
        purpose: "Embedded firmware prototyping lab",
        createdAt: offsetTime(nowMs, { days: -10, hours: -2, minutes: -15 }),
        issuedAt: offsetTime(nowMs, { days: -9, hours: -22, minutes: -5 }),
        dueDate: offsetTime(nowMs, { days: -5, hours: -1 }),
        returnedAt: offsetTime(nowMs, { days: -6, hours: -4, minutes: -30 }),
        updatedAt: offsetTime(nowMs, { days: -6, hours: -4, minutes: -30 }),
        returnCondition: "GOOD",
        returnNotes: "Returned complete with USB cable and jumper pack",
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
        createdAt: offsetTime(nowMs, { days: -6, hours: -5, minutes: -20 }),
        issuedAt: offsetTime(nowMs, { days: -6, hours: -2, minutes: -5 }),
        dueDate: offsetTime(nowMs, { days: -2, hours: -3 }),
        returnedAt: null,
        updatedAt: offsetTime(nowMs, { days: -6, hours: -2, minutes: -5 }),
        returnCondition: null,
        returnNotes: null,
      },
      {
        id: "seed_borrow_01",
        equipmentId: getEquipmentId("LL-PWR-089"),
        studentId: student.id,
        approvedById: assistant.id,
        issuedById: assistant.id,
        returnedToId: null,
        status: "ISSUED",
        purpose: "Senior capstone power rail characterization",
        createdAt: offsetTime(nowMs, { days: -2, hours: -6, minutes: -45 }),
        issuedAt: offsetTime(nowMs, { days: -2, hours: -3, minutes: -10 }),
        dueDate: offsetTime(nowMs, { days: 3, hours: 2 }),
        returnedAt: null,
        updatedAt: offsetTime(nowMs, { days: -2, hours: -3, minutes: -10 }),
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
        createdAt: offsetTime(nowMs, { days: -1, hours: -7, minutes: -30 }),
        issuedAt: null,
        dueDate: offsetTime(nowMs, { days: 5, hours: 1 }),
        returnedAt: null,
        updatedAt: offsetTime(nowMs, { days: -1, hours: -4, minutes: -20 }),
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
        createdAt: offsetTime(nowMs, { hours: -3, minutes: -15 }),
        issuedAt: null,
        dueDate: offsetTime(nowMs, { days: 4, hours: 3 }),
        returnedAt: null,
        updatedAt: offsetTime(nowMs, { hours: -3, minutes: -15 }),
        returnCondition: null,
        returnNotes: null,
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
          createdAt: borrow.createdAt,
          updatedAt: borrow.updatedAt,
        },
        create: borrow,
      });
    }

    // Step E — Seed Damage Reports (3) with staggered historical timestamps
    interface DamageSeedSpec {
      readonly id: string;
      readonly equipmentId: string;
      readonly reportedById: string;
      readonly verifiedById: string | null;
      readonly status: DamageStatus;
      readonly description: string;
      readonly repairNotes: string | null;
      readonly createdAt: Date;
      readonly updatedAt: Date;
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
        createdAt: offsetTime(nowMs, { days: -4, hours: -3, minutes: -10 }),
        updatedAt: offsetTime(nowMs, { days: -2, hours: -4, minutes: -15 }),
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
        createdAt: offsetTime(nowMs, { days: -3, hours: -5, minutes: -25 }),
        updatedAt: offsetTime(nowMs, { days: -2, hours: -18, minutes: -10 }),
      },
      {
        id: "seed_damage_03",
        equipmentId: getEquipmentId("LL-DMM-410"),
        reportedById: student.id,
        verifiedById: null,
        status: "PENDING_VERIFICATION",
        description: "Backlight flickers intermittently in resistance mode",
        repairNotes: null,
        createdAt: offsetTime(nowMs, { minutes: -45 }),
        updatedAt: offsetTime(nowMs, { minutes: -45 }),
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
          createdAt: report.createdAt,
          updatedAt: report.updatedAt,
        },
        create: report,
      });
    }

    // Step F — Seed Audit Logs (9 chronologically consistent operational records)
    interface AuditSeedSpec {
      readonly id: string;
      readonly actorId: string;
      readonly action: string;
      readonly entityType: string;
      readonly entityId: string;
      readonly metadata: Prisma.InputJsonValue;
      readonly createdAt: Date;
    }

    const auditSeeds: ReadonlyArray<AuditSeedSpec> = [
      {
        id: "seed_audit_01",
        actorId: admin.id,
        action: "CREATE_EQUIPMENT",
        entityType: "Equipment",
        entityId: getEquipmentId("LL-OSC-204"),
        metadata: {
          equipmentId: getEquipmentId("LL-OSC-204"),
          assetCode: "LL-OSC-204",
          name: "Tektronix MDO3024",
        },
        createdAt: offsetTime(nowMs, { days: -14, hours: -3, minutes: -15 }),
      },
      {
        id: "seed_audit_02",
        actorId: assistant.id,
        action: "RETURN_EQUIPMENT",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_05",
        metadata: {
          equipmentId: getEquipmentId("LL-MCU-301"),
          assetCode: "LL-MCU-301",
          returnCondition: "GOOD",
        },
        createdAt: offsetTime(nowMs, { days: -6, hours: -4, minutes: -30 }),
      },
      {
        id: "seed_audit_03",
        actorId: assistant.id,
        action: "ISSUE_EQUIPMENT",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_02",
        metadata: {
          equipmentId: getEquipmentId("LL-3DP-005"),
          assetCode: "LL-3DP-005",
          studentEmail: student.email,
        },
        createdAt: offsetTime(nowMs, { days: -6, hours: -2, minutes: -5 }),
      },
      {
        id: "seed_audit_04",
        actorId: assistant.id,
        action: "CREATE_DAMAGE_REPORT",
        entityType: "DamageReport",
        entityId: "seed_damage_01",
        metadata: {
          equipmentId: getEquipmentId("LL-VNA-012"),
          assetCode: "LL-VNA-012",
          status: "VERIFIED",
        },
        createdAt: offsetTime(nowMs, { days: -4, hours: -3, minutes: -10 }),
      },
      {
        id: "seed_audit_05",
        actorId: admin.id,
        action: "VERIFY_DAMAGE_REPORT",
        entityType: "DamageReport",
        entityId: "seed_damage_01",
        metadata: {
          equipmentId: getEquipmentId("LL-VNA-012"),
          assetCode: "LL-VNA-012",
          targetEquipmentStatus: "IN_MAINTENANCE",
        },
        createdAt: offsetTime(nowMs, { days: -2, hours: -4, minutes: -15 }),
      },
      {
        id: "seed_audit_06",
        actorId: assistant.id,
        action: "ISSUE_EQUIPMENT",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_01",
        metadata: {
          equipmentId: getEquipmentId("LL-PWR-089"),
          assetCode: "LL-PWR-089",
          studentEmail: student.email,
        },
        createdAt: offsetTime(nowMs, { days: -2, hours: -3, minutes: -10 }),
      },
      {
        id: "seed_audit_07",
        actorId: assistant.id,
        action: "APPROVE_BORROW_REQUEST",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_04",
        metadata: {
          equipmentId: getEquipmentId("LL-LGC-112"),
          assetCode: "LL-LGC-112",
          studentEmail: student.email,
        },
        createdAt: offsetTime(nowMs, { days: -1, hours: -4, minutes: -20 }),
      },
      {
        id: "seed_audit_08",
        actorId: admin.id,
        action: "CREATE_EQUIPMENT",
        entityType: "Equipment",
        entityId: getEquipmentId("LL-PWR-042"),
        metadata: {
          equipmentId: getEquipmentId("LL-PWR-042"),
          assetCode: "LL-PWR-042",
          name: "Rigol DP832 Programmable DC Power Supply",
        },
        createdAt: offsetTime(nowMs, { days: -1, hours: -2, minutes: -18 }),
      },
      {
        id: "seed_audit_09",
        actorId: student.id,
        action: "CREATE_BORROW_REQUEST",
        entityType: "BorrowRequest",
        entityId: "seed_borrow_03",
        metadata: {
          equipmentId: getEquipmentId("LL-OSC-204"),
          assetCode: "LL-OSC-204",
        },
        createdAt: offsetTime(nowMs, { hours: -3, minutes: -15 }),
      },
      {
        id: "seed_audit_10",
        actorId: student.id,
        action: "CREATE_DAMAGE_REPORT",
        entityType: "DamageReport",
        entityId: "seed_damage_03",
        metadata: {
          equipmentId: getEquipmentId("LL-DMM-410"),
          assetCode: "LL-DMM-410",
          status: "PENDING_VERIFICATION",
        },
        createdAt: offsetTime(nowMs, { minutes: -45 }),
      },
    ];

    for (const log of auditSeeds) {
      await prisma.auditLog.upsert({
        where: { id: log.id },
        update: {
          actorId: log.actorId,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          metadata: log.metadata,
          createdAt: log.createdAt,
        },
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
