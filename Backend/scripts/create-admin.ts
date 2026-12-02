import 'dotenv/config';
import { provisionAdmin } from './admin-account';
import prisma from '../src/config/prisma';

async function main() {
  const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_NAME || !ADMIN_PASSWORD) {
    throw new Error('Cần thiết lập ADMIN_EMAIL, ADMIN_NAME và ADMIN_PASSWORD.');
  }

  const user = await provisionAdmin(ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD, 'ADMIN_PASSWORD');
  console.log(`Đã tạo Admin ID ${user.id}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Không thể tạo Admin.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
