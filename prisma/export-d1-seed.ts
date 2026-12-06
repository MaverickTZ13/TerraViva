import { PrismaClient } from '@prisma/client';
import fs from 'fs';

const prisma = new PrismaClient();

function esc(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return String(v);
  if (v instanceof Date) return `'${v.toISOString()}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

async function main() {
  const datasets: Array<[string, Record<string, unknown>[]]> = [
    ['StaffUser', await prisma.staffUser.findMany()],
    ['Location', await prisma.location.findMany()],
    ['Room', await prisma.room.findMany()],
    ['Reservation', await prisma.reservation.findMany()],
    ['Guest', await prisma.guest.findMany()],
    ['Complaint', await prisma.complaint.findMany()],
  ];

  const lines: string[] = [];
  for (const [table, rows] of datasets) {
    for (const row of rows) {
      const cols = Object.keys(row);
      const vals = cols.map((c) => esc(row[c]));
      lines.push(
        `INSERT OR REPLACE INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${vals.join(', ')});`
      );
    }
  }

  fs.writeFileSync('prisma/seed-d1.sql', lines.join('\n') + '\n', 'utf8');
  console.log(`Exportadas ${lines.length} filas a prisma/seed-d1.sql`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
