import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface ZoneSeed {
  id: string;
  name: string;
  description: string;
  isVip?: boolean;
}

interface TableSeed {
  zoneId: string;
  tableNumber: string;
  minCapacity: number;
  maxCapacity: number;
  combinationGroupId?: string;
}

const zones: ZoneSeed[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    name: 'Nile View',
    description: 'Window-side tables with a panoramic view over the Nile.',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    name: 'Outdoor Terrace',
    description: 'Open-air terrace tables, ideal for evening dining in the breeze.',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    name: 'Indoor Main',
    description: 'The main dining hall, centrally located and soberly lit.',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    name: 'VIP Booth',
    description: 'Private booths with dedicated service for VIP guests.',
    isVip: true,
  },
];

const tables: TableSeed[] = [
  { zoneId: zones[0].id, tableNumber: 'NV1', minCapacity: 2, maxCapacity: 4, combinationGroupId: 'nv-north' },
  { zoneId: zones[0].id, tableNumber: 'NV2', minCapacity: 2, maxCapacity: 4, combinationGroupId: 'nv-north' },
  { zoneId: zones[0].id, tableNumber: 'NV3', minCapacity: 4, maxCapacity: 6, combinationGroupId: 'nv-south' },
  { zoneId: zones[0].id, tableNumber: 'NV4', minCapacity: 4, maxCapacity: 6, combinationGroupId: 'nv-south' },
  { zoneId: zones[0].id, tableNumber: 'NV5', minCapacity: 6, maxCapacity: 8 },

  { zoneId: zones[1].id, tableNumber: 'OT1', minCapacity: 2, maxCapacity: 2 },
  { zoneId: zones[1].id, tableNumber: 'OT2', minCapacity: 2, maxCapacity: 2 },
  { zoneId: zones[1].id, tableNumber: 'OT3', minCapacity: 4, maxCapacity: 6, combinationGroupId: 'ot-west' },
  { zoneId: zones[1].id, tableNumber: 'OT4', minCapacity: 4, maxCapacity: 6, combinationGroupId: 'ot-west' },
  { zoneId: zones[1].id, tableNumber: 'OT5', minCapacity: 8, maxCapacity: 12 },

  { zoneId: zones[2].id, tableNumber: 'IM1', minCapacity: 2, maxCapacity: 4, combinationGroupId: 'im-a' },
  { zoneId: zones[2].id, tableNumber: 'IM2', minCapacity: 2, maxCapacity: 4, combinationGroupId: 'im-a' },
  { zoneId: zones[2].id, tableNumber: 'IM3', minCapacity: 4, maxCapacity: 6, combinationGroupId: 'im-b' },
  { zoneId: zones[2].id, tableNumber: 'IM4', minCapacity: 4, maxCapacity: 6, combinationGroupId: 'im-b' },
  { zoneId: zones[2].id, tableNumber: 'IM5', minCapacity: 6, maxCapacity: 10 },
  { zoneId: zones[2].id, tableNumber: 'IM6', minCapacity: 6, maxCapacity: 10 },

  { zoneId: zones[3].id, tableNumber: 'VB1', minCapacity: 2, maxCapacity: 6 },
  { zoneId: zones[3].id, tableNumber: 'VB2', minCapacity: 2, maxCapacity: 6 },
  { zoneId: zones[3].id, tableNumber: 'VB3', minCapacity: 4, maxCapacity: 10 },
  { zoneId: zones[3].id, tableNumber: 'VB4', minCapacity: 4, maxCapacity: 10 },
];

async function main(): Promise<void> {
  for (const zone of zones) {
    await prisma.diningZone.upsert({
      where: { id: zone.id },
      update: {
        name: zone.name,
        description: zone.description,
        isActive: true,
        isVip: zone.isVip ?? false,
      },
      create: {
        id: zone.id,
        name: zone.name,
        description: zone.description,
        isActive: true,
        isVip: zone.isVip ?? false,
      },
    });
    console.log(`Upserted dining zone: ${zone.name}`);
  }

  for (const table of tables) {
    await prisma.diningTable.upsert({
      where: {
        zoneId_tableNumber: { zoneId: table.zoneId, tableNumber: table.tableNumber },
      },
      update: {
        minCapacity: table.minCapacity,
        maxCapacity: table.maxCapacity,
        isActive: true,
        combinationGroupId: table.combinationGroupId ?? null,
      },
      create: {
        zoneId: table.zoneId,
        tableNumber: table.tableNumber,
        minCapacity: table.minCapacity,
        maxCapacity: table.maxCapacity,
        isActive: true,
        combinationGroupId: table.combinationGroupId,
      },
    });
    console.log(`Upserted table: ${table.tableNumber}`);
  }

  console.log('Seed completed');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error('Seed failed', error);
    await prisma.$disconnect();
    process.exit(1);
  });