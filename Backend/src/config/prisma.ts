import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export function prismaErrorCode(error: unknown): string | undefined {
  const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code
    : error instanceof Prisma.PrismaClientInitializationError ? error.errorCode
    : undefined;
  return code && /^P\d{4}$/.test(code) ? code : undefined;
}

export default prisma;

