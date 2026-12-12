import type {
  BorrowStatus,
  DamageStatus,
  EquipmentStatus,
  Prisma,
  ReturnCondition,
  Role,
} from "@prisma/client";

export type DemoAccountKey = "admin" | "assistant" | "student";

export interface DemoAccountSpec {
  readonly key: DemoAccountKey;
  readonly email: string;
  readonly password: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly fullName: string;
  readonly role: Role;
  readonly fallbackClerkId: string;
}

export const DEMO_ACCOUNTS: ReadonlyArray<DemoAccountSpec> = [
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

export interface DemoCategorySpec {
  readonly name: string;
  readonly description: string;
}

export const DEMO_CATEGORIES: ReadonlyArray<DemoCategorySpec> = [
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

export interface DemoLocationSpec {
  readonly name: string;
  readonly building: string;
  readonly room: string;
}

export const DEMO_LOCATIONS: ReadonlyArray<DemoLocationSpec> = [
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

export interface TimeOffset {
  readonly days?: number;
  readonly hours?: number;
  readonly minutes?: number;
}

export interface EquipmentSeedSpec {
  readonly assetCode: string;
  readonly name: string;
  readonly serialNumber: string;
  readonly description: string;
  readonly status: EquipmentStatus;
  readonly categoryName: string;
  readonly locationName: string;
  readonly registeredOffset: TimeOffset;
  readonly updatedOffset: TimeOffset;
}

export const DEMO_EQUIPMENT_UNITS: ReadonlyArray<EquipmentSeedSpec> = [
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

export const CORE_DEMO_ASSET_CODES: ReadonlySet<string> = new Set(
  DEMO_EQUIPMENT_UNITS.map((unit) => unit.assetCode.toUpperCase())
);

export const CORE_DEMO_CATEGORY_NAMES: ReadonlySet<string> = new Set(
  DEMO_CATEGORIES.map((category) => category.name.toLowerCase())
);

export const CORE_DEMO_LOCATION_NAMES: ReadonlySet<string> = new Set(
  DEMO_LOCATIONS.map((location) => location.name.toLowerCase())
);

export interface DemoResetDbClient {
  user: {
    upsert: (args: {
      where: { email: string };
      update: {
        clerkId?: string;
        name: string;
        role: Role;
        isActive: boolean;
      };
      create: {
        clerkId: string;
        email: string;
        name: string;
        role: Role;
        isActive: boolean;
      };
    }) => Promise<{ id: string; email: string }>;
  };
  category: {
    upsert: (args: {
      where: { name: string };
      update: { description: string };
      create: { name: string; description: string };
    }) => Promise<{ id: string; name: string }>;
  };
  location: {
    upsert: (args: {
      where: { name: string };
      update: { building: string; room: string };
      create: { name: string; building: string; room: string };
    }) => Promise<{ id: string; name: string }>;
  };
  equipment: {
    upsert: (args: {
      where: { assetCode: string };
      update: {
        name: string;
        serialNumber: string;
        description: string;
        status: EquipmentStatus;
        isArchived: boolean;
        categoryId: string;
        locationId: string;
        createdAt: Date;
        updatedAt: Date;
      };
      create: {
        assetCode: string;
        name: string;
        serialNumber: string;
        description: string;
        status: EquipmentStatus;
        isArchived: boolean;
        categoryId: string;
        locationId: string;
        createdAt: Date;
        updatedAt: Date;
      };
    }) => Promise<{ id: string; assetCode: string }>;
  };
  borrowRequest: {
    upsert: (args: {
      where: { id: string };
      update: {
        equipmentId: string;
        studentId: string;
        approvedById: string | null;
        issuedById: string | null;
        returnedToId: string | null;
        status: BorrowStatus;
        purpose: string;
        dueDate: Date;
        issuedAt: Date | null;
        returnedAt: Date | null;
        returnCondition: ReturnCondition | null;
        returnNotes: string | null;
        rejectionReason: string | null;
        createdAt: Date;
        updatedAt: Date;
      };
      create: {
        id: string;
        equipmentId: string;
        studentId: string;
        approvedById: string | null;
        issuedById: string | null;
        returnedToId: string | null;
        status: BorrowStatus;
        purpose: string;
        dueDate: Date;
        issuedAt: Date | null;
        returnedAt: Date | null;
        returnCondition: ReturnCondition | null;
        returnNotes: string | null;
        rejectionReason: string | null;
        createdAt: Date;
        updatedAt: Date;
      };
    }) => Promise<unknown>;
    updateMany?: (args: {
      where: Prisma.BorrowRequestWhereInput;
      data: Prisma.BorrowRequestUpdateManyMutationInput;
    }) => Promise<unknown>;
  };
  damageReport: {
    upsert: (args: {
      where: { id: string };
      update: {
        equipmentId: string;
        reportedById: string;
        verifiedById: string | null;
        status: DamageStatus;
        description: string;
        repairNotes: string | null;
        resolvedAt: Date | null;
        createdAt: Date;
        updatedAt: Date;
      };
      create: {
        id: string;
        equipmentId: string;
        reportedById: string;
        verifiedById: string | null;
        status: DamageStatus;
        description: string;
        repairNotes: string | null;
        resolvedAt: Date | null;
        createdAt: Date;
        updatedAt: Date;
      };
    }) => Promise<unknown>;
    updateMany?: (args: {
      where: Prisma.DamageReportWhereInput;
      data: Prisma.DamageReportUpdateManyMutationInput;
    }) => Promise<unknown>;
  };
  auditLog: {
    upsert: (args: {
      where: { id: string };
      update: {
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata: Prisma.InputJsonValue;
        createdAt: Date;
      };
      create: {
        id: string;
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata: Prisma.InputJsonValue;
        createdAt: Date;
      };
    }) => Promise<unknown>;
    create: (args: {
      data: {
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata?: Prisma.InputJsonValue;
      };
    }) => Promise<unknown>;
  };
}

export interface SeedDemoDatasetOptions {
  readonly actorId?: string;
  readonly clerkIdsByKey?: Partial<Record<DemoAccountKey, string>>;
  readonly nowMs?: number;
}

export interface DemoResetResult {
  readonly usersRestored: number;
  readonly categoriesRestored: number;
  readonly locationsRestored: number;
  readonly equipmentRestored: number;
  readonly borrowRequestsRestored: number;
  readonly damageReportsRestored: number;
  readonly auditLogsRestored: number;
}

function offsetTime(baseMs: number, offset: TimeOffset): Date {
  const deltaMs =
    ((offset.days ?? 0) * 24 * 60 +
      (offset.hours ?? 0) * 60 +
      (offset.minutes ?? 0)) *
    60 *
    1000;
  return new Date(baseMs + deltaMs);
}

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
  readonly rejectionReason: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

interface DamageSeedSpec {
  readonly id: string;
  readonly equipmentId: string;
  readonly reportedById: string;
  readonly verifiedById: string | null;
  readonly status: DamageStatus;
  readonly description: string;
  readonly repairNotes: string | null;
  readonly resolvedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

interface AuditSeedSpec {
  readonly id: string;
  readonly actorId: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly metadata: Prisma.InputJsonValue;
  readonly createdAt: Date;
}

export async function seedDemoDataset(
  client: DemoResetDbClient,
  options: SeedDemoDatasetOptions = {}
): Promise<DemoResetResult> {
  const nowMs = options.nowMs ?? Date.now();

  // Step 1 — Upsert demo users (preserve existing real clerkId on runtime resets)
  const userByKey: Record<DemoAccountKey, { id: string; email: string }> = {
    admin: { id: "", email: "" },
    assistant: { id: "", email: "" },
    student: { id: "", email: "" },
  };

  for (const account of DEMO_ACCOUNTS) {
    const providedClerkId = options.clerkIdsByKey?.[account.key];
    const dbUser = await client.user.upsert({
      where: { email: account.email },
      update: {
        ...(providedClerkId !== undefined ? { clerkId: providedClerkId } : {}),
        name: account.fullName,
        role: account.role,
        isActive: true,
      },
      create: {
        clerkId: providedClerkId ?? account.fallbackClerkId,
        email: account.email,
        name: account.fullName,
        role: account.role,
        isActive: true,
      },
    });
    userByKey[account.key] = { id: dbUser.id, email: dbUser.email };
  }

  // Step 2 — Upsert Categories & Lab Locations
  const categoryIdByName = new Map<string, string>();
  for (const category of DEMO_CATEGORIES) {
    const saved = await client.category.upsert({
      where: { name: category.name },
      update: { description: category.description },
      create: {
        name: category.name,
        description: category.description,
      },
    });
    categoryIdByName.set(saved.name, saved.id);
  }

  const locationIdByName = new Map<string, string>();
  for (const location of DEMO_LOCATIONS) {
    const saved = await client.location.upsert({
      where: { name: location.name },
      update: { building: location.building, room: location.room },
      create: {
        name: location.name,
        building: location.building,
        room: location.room,
      },
    });
    locationIdByName.set(saved.name, saved.id);
  }

  // Step 3 — Upsert 10 Core Seeded Equipment Units (restore statuses & isArchived: false)
  const equipmentIdByCode = new Map<string, string>();
  for (const unit of DEMO_EQUIPMENT_UNITS) {
    const categoryId = categoryIdByName.get(unit.categoryName);
    const locationId = locationIdByName.get(unit.locationName);
    if (!categoryId || !locationId) {
      throw new Error(`Missing category or location for ${unit.assetCode}`);
    }

    const createdAt = offsetTime(nowMs, unit.registeredOffset);
    const updatedAt = offsetTime(nowMs, unit.updatedOffset);

    const saved = await client.equipment.upsert({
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

  const seededEquipmentIds = Array.from(equipmentIdByCode.values());
  const admin = userByKey.admin;
  const assistant = userByKey.assistant;
  const student = userByKey.student;

  // Step 4 — Upsert Deterministic Borrowing Requests (5)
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
      rejectionReason: null,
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
      rejectionReason: null,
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
      rejectionReason: null,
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
      rejectionReason: null,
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
      rejectionReason: null,
    },
  ];

  const seededBorrowIds = borrowSeeds.map((borrow) => borrow.id);

  if (client.borrowRequest.updateMany) {
    await client.borrowRequest.updateMany({
      where: {
        equipmentId: { in: seededEquipmentIds },
        id: { notIn: seededBorrowIds },
        status: { in: ["PENDING", "APPROVED", "ISSUED"] },
      },
      data: {
        status: "CANCELLED",
      },
    });
  }

  for (const borrow of borrowSeeds) {
    await client.borrowRequest.upsert({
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
        rejectionReason: borrow.rejectionReason,
        createdAt: borrow.createdAt,
        updatedAt: borrow.updatedAt,
      },
      create: borrow,
    });
  }

  // Step 5 — Upsert Deterministic Damage Reports (3)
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
      resolvedAt: null,
      createdAt: offsetTime(nowMs, { days: -4, hours: -3, minutes: -10 }),
      updatedAt: offsetTime(nowMs, { days: -2, hours: -4, minutes: -15 }),
    },
    {
      id: "seed_damage_02",
      equipmentId: getEquipmentId("LL-OSC-108"),
      reportedById: student.id,
      verifiedById: assistant.id,
      status: "VERIFIED",
      description: "Channel 2 BNC input shows intermittent vertical offset",
      repairNotes: null,
      resolvedAt: null,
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
      resolvedAt: null,
      createdAt: offsetTime(nowMs, { minutes: -45 }),
      updatedAt: offsetTime(nowMs, { minutes: -45 }),
    },
  ];

  const seededDamageIds = damageSeeds.map((report) => report.id);

  if (client.damageReport.updateMany) {
    await client.damageReport.updateMany({
      where: {
        equipmentId: { in: seededEquipmentIds },
        id: { notIn: seededDamageIds },
        status: { in: ["PENDING_VERIFICATION", "VERIFIED", "IN_REPAIR"] },
      },
      data: {
        status: "RESOLVED",
        repairNotes: "Cleared during demo environment reset.",
        resolvedAt: new Date(nowMs),
      },
    });
  }

  for (const report of damageSeeds) {
    await client.damageReport.upsert({
      where: { id: report.id },
      update: {
        equipmentId: report.equipmentId,
        reportedById: report.reportedById,
        verifiedById: report.verifiedById,
        status: report.status,
        description: report.description,
        repairNotes: report.repairNotes,
        resolvedAt: report.resolvedAt,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
      },
      create: report,
    });
  }

  // Step 6 — Upsert Baseline Operational Audit Logs (10)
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
    await client.auditLog.upsert({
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

  const result: DemoResetResult = {
    usersRestored: DEMO_ACCOUNTS.length,
    categoriesRestored: DEMO_CATEGORIES.length,
    locationsRestored: DEMO_LOCATIONS.length,
    equipmentRestored: DEMO_EQUIPMENT_UNITS.length,
    borrowRequestsRestored: borrowSeeds.length,
    damageReportsRestored: damageSeeds.length,
    auditLogsRestored: auditSeeds.length,
  };

  if (options.actorId) {
    await client.auditLog.create({
      data: {
        actorId: options.actorId,
        action: "RESET_DEMO_DATA",
        entityType: "System",
        entityId: "demo-dataset",
        metadata: {
          equipmentRestored: result.equipmentRestored,
          borrowRequestsRestored: result.borrowRequestsRestored,
          damageReportsRestored: result.damageReportsRestored,
        },
      },
    });
  }

  return result;
}
