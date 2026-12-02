import 'dotenv/config';
import bcrypt from 'bcrypt';
import { provisionAdmin } from './admin-account';
import prisma from '../src/config/prisma';
import { meetsAdminPasswordPolicy } from '../src/validators/auth.validator';

async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    process.env.ENABLE_DEMO_ACCOUNTS !== 'true'
  ) {
    throw new Error('Chỉ cho phép sử dụng Admin demo trong development.');
  }

  const email = 'admin@example.com';
  const password = process.env.DEMO_ADMIN_PASSWORD;

  if (!password || !meetsAdminPasswordPolicy(password)) {
    throw new Error('DEMO_ADMIN_PASSWORD không hợp lệ.');
  }

  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    if (existingUser.role !== 'ADMIN') {
      throw new Error('Tài khoản không có quyền ADMIN.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existingUser.id },
        data: { password: passwordHash }
      });

      await tx.authSession.deleteMany({
        where: { userId: existingUser.id }
      });
    });

    console.log(`Đã cập nhật mật khẩu Admin ID ${existingUser.id}.`);
  } else {
    const user = await provisionAdmin(
      email,
      'Quản trị BookStore',
      password,
      'DEMO_ADMIN_PASSWORD'
    );

    console.log(`Đã tạo Admin ID ${user.id}.`);
  }
}

main()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : error
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());