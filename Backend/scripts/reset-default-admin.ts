import 'dotenv/config';
import { provisionAdmin } from './admin-account';
import prisma from '../src/config/prisma';

async function main() {
  if (process.env.NODE_ENV !== 'development' || process.env.ENABLE_DEMO_ACCOUNTS !== 'true') {
    throw new Error('Admin demo yêu cầu NODE_ENV=development và ENABLE_DEMO_ACCOUNTS=true.');
  }

  const { DEMO_ADMIN_PASSWORD } = process.env;
  if (!DEMO_ADMIN_PASSWORD) throw new Error('Cần thiết lập DEMO_ADMIN_PASSWORD.');

  const user = await provisionAdmin('admin@example.com', 'Quản trị BookStore', DEMO_ADMIN_PASSWORD, 'DEMO_ADMIN_PASSWORD');
  console.log(`Đã tạo Admin demo ID ${user.id}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Không thể tạo Admin demo.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
