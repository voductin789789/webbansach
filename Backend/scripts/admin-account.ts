import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { requireDatabaseUrl } from '../src/config/env';
import prisma from '../src/config/prisma';
import { meetsAdminPasswordPolicy } from '../src/validators/auth.validator';

export async function provisionAdmin(
  emailValue: string,
  nameValue: string,
  password: string,
  passwordKey: string
) {
  const email = emailValue.trim().toLowerCase();
  const name = nameValue.trim();

  if (
    email.length > 191 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error('Email Admin không hợp lệ.');
  }

  if (name.length < 2 || name.length > 100) {
    throw new Error(
      'Tên Admin phải có từ 2 đến 100 ký tự.'
    );
  }

  if (!meetsAdminPasswordPolicy(password)) {
    if (process.env.NODE_ENV === 'development') {
      throw new Error(
        `${passwordKey} phải có ít nhất 8 ký tự, tối đa 72 byte UTF-8 và không có khoảng trắng ở hai đầu.`
      );
    }

    throw new Error(
      `${passwordKey} phải có ít nhất 16 ký tự, tối đa 72 byte UTF-8, có chữ và số, và không có khoảng trắng ở hai đầu.`
    );
  }

  requireDatabaseUrl();

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    return await prisma.user.create({
      data: {
        email,
        name,
        password: passwordHash,
        role: 'ADMIN',
        cart: {
          create: {}
        }
      },
      select: {
        id: true,
        email: true,
        role: true
      }
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new Error(
        'Email đã tồn tại. Hãy chọn email khác để tạo Admin.'
      );
    }

    throw error;
  }
}