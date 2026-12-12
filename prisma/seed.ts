import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const sampleCategories: ReadonlyArray<{ name: string; description: string }> = [
  {
    name: "Oscilloscopes",
    description: "Digital storage and mixed-signal benchtop oscilloscopes",
  },
  {
    name: "Microcontrollers",
    description: "Development boards, programmers, and embedded kits",
  },
  {
    name: "Power Supplies",
    description: "Regulated DC bench power supplies and variable sources",
  },
  {
    name: "Multimeters",
    description: "Handheld and benchtop digital multimeters",
  },
  {
    name: "Soldering Stations",
    description: "Temperature-controlled soldering irons and rework tools",
  },
];

const sampleLocations: ReadonlyArray<{
  name: string;
  building: string;
  room: string;
}> = [
  {
    name: "Electronics Lab A",
    building: "Engineering Hall",
    room: "201",
  },
  {
    name: "Embedded Systems Lab B",
    building: "Engineering Hall",
    room: "204",
  },
  {
    name: "Robotics Bench 1",
    building: "Mechatronics Wing",
    room: "105",
  },
  {
    name: "Instrument Storage Cabinet 1",
    building: "Engineering Hall",
    room: "202A",
  },
];

async function main(): Promise<void> {
  for (const category of sampleCategories) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: { description: category.description },
      create: category,
    });
  }

  for (const location of sampleLocations) {
    await prisma.location.upsert({
      where: { name: location.name },
      update: { building: location.building, room: location.room },
      create: location,
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
