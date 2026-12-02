import { Prisma, Role } from '@prisma/client';
import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';

const publicUser = { id: true, name: true, email: true, role: true, lockedAt: true, createdAt: true } as const;
type UserChange = { locked: boolean } | { role: Role };

export async function changeAccount(actorId: number, targetId: number, change: UserChange) {
  return prisma.$transaction(async tx => {
    // Serialize all changes to Admin authority and recheck the actor after acquiring the locks.
    const admins = await tx.$queryRaw<{ id: number; lockedAt: Date | null }[]>`
      SELECT id, lockedAt FROM users WHERE role = 'ADMIN' ORDER BY id FOR UPDATE
    `;
    const active = admins.filter(user => !user.lockedAt);
    if (!active.some(user => user.id === actorId)) throw new HttpError(403, 'Quyền quản trị không còn hiệu lực');
    const target = await tx.user.findUnique({ where: { id: targetId }, select: publicUser });
    if (!target) throw new HttpError(404, 'Không tìm thấy người dùng');
    const locking = 'locked' in change && change.locked;
    if (locking && actorId === targetId) throw new HttpError(409, 'Bạn không thể tự khóa tài khoản');
    const demoting = 'role' in change && change.role === 'CUSTOMER' && target.role === 'ADMIN';
    if ((locking || demoting) && active.length === 1 && active[0].id === targetId) {
      throw new HttpError(409, 'Cần giữ ít nhất một Admin đang hoạt động');
    }
    const result = await tx.user.update({
      where: { id: targetId },
      data: 'locked' in change ? { lockedAt: change.locked ? target.lockedAt ?? new Date() : null } : { role: change.role },
      select: publicUser,
    });
    if (locking || result.role !== target.role) await tx.authSession.deleteMany({ where: { userId: targetId } });
    return result;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function listUsers(query: {
  page: number; limit: number; search: string; role?: Role; state?: 'ACTIVE' | 'LOCKED';
}) {
  const { page, limit, search, role, state } = query;
  const where: Prisma.UserWhereInput = {
    ...(role && { role }), ...(state && { lockedAt: state === 'ACTIVE' ? null : { not: null } }),
    ...(search && { OR: [{ name: { contains: search } }, { email: { contains: search } }] }),
  };
  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select: publicUser, orderBy: { id: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.user.count({ where }),
  ]);
  return { users, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function dashboard() {
  const [inventory, users, categories, groups, paymentGroups, [amounts], recent] = await prisma.$transaction([
    prisma.book.aggregate({ _count: { _all: true }, _sum: { stock: true } }),
    prisma.user.count(),
    prisma.category.count(),
    prisma.order.groupBy({ by: ['orderStatus'], _count: { _all: true } }),
    prisma.order.groupBy({ by: ['paymentStatus'], where: { paymentMethod: 'COD', orderStatus: { not: 'CANCELLED' } }, _count: { _all: true } }),
    prisma.$queryRaw<{ delivered: Prisma.Decimal; collected: Prisma.Decimal; historicalPaid: Prisma.Decimal }[]>`
      SELECT
        COALESCE(SUM(CASE WHEN orderStatus = 'DELIVERED' THEN amount END), 0) AS delivered,
        COALESCE(SUM(CASE WHEN orderStatus <> 'CANCELLED' AND paymentStatus = 'PAID'
          AND paymentMethod = 'COD' AND codCollectedAt IS NOT NULL THEN amount END), 0) AS collected,
        COALESCE(SUM(CASE WHEN orderStatus <> 'CANCELLED' AND paymentStatus = 'PAID'
          AND (paymentMethod <> 'COD' OR codCollectedAt IS NULL) THEN amount END), 0) AS historicalPaid
      FROM (SELECT orderStatus, paymentStatus, paymentMethod, codCollectedAt,
        COALESCE(totalPriceExact, CAST(CAST(totalPrice AS CHAR) AS DECIMAL(65, 25))) AS amount
        FROM orders) AS totals
    `,
    prisma.order.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 8,
      select: { id: true, orderCode: true, orderStatus: true, createdAt: true, totalPrice: true, totalPriceExact: true, recipientName: true } }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  return {
    books: inventory._count._all, stock: inventory._sum.stock ?? 0, users, categories,
    orders: groups.reduce((sum, row) => sum + row._count._all, 0),
    orderStatuses: { PENDING: 0, PROCESSING: 0, SHIPPED: 0, DELIVERED: 0, CANCELLED: 0,
      ...Object.fromEntries(groups.map(row => [row.orderStatus, row._count._all])) },
    codStatuses: { PAID: 0, UNPAID: 0, FAILED: 0,
      ...Object.fromEntries(paymentGroups.map(row => [row.paymentStatus, row._count._all])) },
    deliveredValue: amounts.delivered.toFixed(), collectedRevenue: amounts.collected.toFixed(),
    historicalPaidValue: amounts.historicalPaid.toFixed(), recent,
  };
}
