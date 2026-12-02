
import prisma from '../config/prisma';
import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError';
import { maxVnd, quotedPrice } from '../utils/money';
import { increaseStock, recordStock } from './stock.service';
import { checkoutAmounts } from './commerce.service';

// =====================================================
// TYPES
// =====================================================

export interface CreateOrderItemInput {
  bookId: number;
  quantity: number;
  expectedUnitPrice: number;
}

export interface CreateOrderInput {
  voucherCode?: string;
  expectedTotal?: string;
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  paymentMethod?: 'COD';
  note?: string;
  clientRequestId?: string;
  checkoutSource?: 'CART' | 'BUY_NOW';
  items: CreateOrderItemInput[];
}

type OrderStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

interface OrderItemData {
  bookId: number;
  quantity: number;
  price: number;
  priceExact: Prisma.Decimal;
}

// Tạo lỗi nghiệp vụ
function createHttpError(
  message: string,
  statusCode: number
): Error {
  return new HttpError(statusCode, message);
}

export class OrderPriceChanged extends HttpError {
  constructor() {
    super(409, 'Giá sách đã thay đổi. Vui lòng xác nhận lại.', 'PRICE_CHANGED');
  }
}

function orderFingerprint(order: Pick<CreateOrderInput, 'recipientName' | 'recipientPhone' | 'shippingAddress' | 'note' | 'checkoutSource' | 'voucherCode' | 'expectedTotal'>, items: CreateOrderItemInput[]) {
  return createHash('sha256').update(JSON.stringify([
    order.recipientName, order.recipientPhone, order.shippingAddress, order.note ?? '',
    items.map(({ bookId, quantity, expectedUnitPrice }) => [bookId, quantity, expectedUnitPrice]),
    ...(order.checkoutSource === 'BUY_NOW' ? ['BUY_NOW'] : []),
    ...(order.voucherCode || order.expectedTotal ? [{ voucherCode: order.voucherCode, expectedTotal: order.expectedTotal }] : []),
  ])).digest('hex');
}

// =====================================================
// ORDER SERVICE
// =====================================================

export class OrderService {

  // ===================================================
  // 1. TẠO ĐƠN HÀNG
  // ===================================================

  async createOrder(userId: number, data: CreateOrderInput) {

    if (!data.items || data.items.length === 0) {
      throw createHttpError(
        'Đơn hàng phải có ít nhất một sản phẩm',
        400
      );
    }

    // Gộp những sách có cùng bookId
    const itemMap = new Map<number, CreateOrderItemInput>();

    for (const item of data.items) {

      if (
        !Number.isSafeInteger(item.bookId) ||
        item.bookId <= 0 ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        throw createHttpError(
          'Thông tin sản phẩm không hợp lệ',
          400
        );
      }

      const previous = itemMap.get(item.bookId);
      if (previous && previous.expectedUnitPrice !== item.expectedUnitPrice) {
        throw createHttpError('Giá đã xác nhận của cùng một sách phải giống nhau', 400);
      }
      const newQuantity = (previous?.quantity ?? 0) + item.quantity;

      if (newQuantity > 2_147_483_647) {
        throw createHttpError(
          'Số lượng sách vượt giới hạn cho phép',
          400
        );
      }

      itemMap.set(item.bookId, { ...item, quantity: newQuantity });
    }

    const items = [...itemMap.values()].sort((a, b) => a.bookId - b.bookId);

    const bookIds = items.map(item => item.bookId);

    const orderCode = `ORD-${randomUUID()}`;

    // Transaction đảm bảo tất cả thành công hoặc rollback
    return prisma.$transaction(
      async (tx) => {
        const requestHash = data.clientRequestId ? orderFingerprint(data, items) : undefined;
        if (data.clientRequestId) {
          // Serialize keyed requests for this account before looking up orders or touching stock.
          await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
          const existing = await tx.order.findUnique({
            where: { userId_clientRequestId: { userId, clientRequestId: data.clientRequestId } },
            include: { items: { include: { book: true }, orderBy: { bookId: 'asc' } } },
          });
          if (existing) {
            const originalHash = existing.requestHash ?? orderFingerprint(
              { ...existing, note: existing.note ?? undefined, voucherCode: existing.voucherCode ?? undefined },
              existing.items.map(({ bookId, quantity, price }) => ({ bookId, quantity, expectedUnitPrice: price })),
            );
            if (existing.paymentMethod !== 'COD' || originalHash !== requestHash) {
              throw createHttpError('Khóa yêu cầu đã được dùng cho nội dung khác', 409);
            }
            return existing;
          }
        }

        // Keep prices stable until the order commits. Acquire book locks in ID order.
        await tx.$queryRaw`SELECT id FROM books WHERE id IN (${Prisma.join(bookIds)}) ORDER BY id FOR UPDATE`;

        // Lấy sách từ MySQL
        const books = await tx.book.findMany({
          where: {
            id: {
              in: bookIds
            }
          }
        });

        if (books.length !== bookIds.length) {
          throw createHttpError(
            'Một số sách không tồn tại',
            404
          );
        }

        const bookMap = new Map(books.map((book) => [book.id, book]));
        if (books.some(book => !book.isActive)) throw createHttpError('Một số sách hiện không còn mở bán', 409);
        const categoryIds = [...new Set(books.map(book => book.categoryId))];
        const activeCategories = await tx.$queryRaw<{ id: number }[]>`
          SELECT id FROM categories WHERE id IN (${Prisma.join(categoryIds)}) AND isActive = true FOR SHARE
        `;
        if (activeCategories.length !== categoryIds.length) {
          throw createHttpError('Một số sách hiện không còn mở bán', 409);
        }

        let totalPrice = new Prisma.Decimal(0);

        const orderItemsData: OrderItemData[] = [];

        // Kiểm tra và giảm tồn kho
        for (const item of items) {

          const book = bookMap.get(item.bookId);

          if (!book) {
            throw createHttpError(
              `Không tìm thấy sách ID ${item.bookId}`,
              404
            );
          }
          const unitPrice = quotedPrice(book.discountPrice ?? book.price);
          if (!unitPrice.equals(item.expectedUnitPrice.toString())) throw new OrderPriceChanged();

          // Kiểm tra số lượng ngay lúc cập nhật
          const result = await tx.book.updateMany({
            where: {
              id: item.bookId,
              stockVersion: { lt: 2_147_483_647 },
              stock: {
                gte: item.quantity
              }
            },
            data: {
              stock: {
                decrement: item.quantity
              },
              stockVersion: { increment: 1 },
            }
          });

          if (result.count !== 1) {
            throw createHttpError(
              `Sách "${book.title}" không đủ tồn kho`,
              409
            );
          }

          totalPrice = totalPrice.plus(unitPrice.times(item.quantity));
          if (totalPrice.greaterThan(maxVnd)) throw new HttpError(422, 'Tổng tiền vượt giới hạn hỗ trợ.');

          orderItemsData.push({
            bookId: item.bookId,
            quantity: item.quantity,
            price: unitPrice.toNumber(),
            priceExact: unitPrice,
          });
        }

        // Tạo đơn hàng và chi tiết đơn
        const amounts = await checkoutAmounts(tx, totalPrice, userId, data.voucherCode, true);
        if (data.expectedTotal !== undefined && !amounts.total.equals(data.expectedTotal)) {
          throw new HttpError(409, 'Tổng thanh toán đã thay đổi. Vui lòng xác nhận lại.', 'QUOTE_CHANGED');
        }
        const newOrder = await tx.order.create({
          data: {
            orderCode,
            clientRequestId: data.clientRequestId,
            requestHash,
            userId,
            recipientName: data.recipientName,
            recipientPhone: data.recipientPhone,
            shippingAddress: data.shippingAddress,
            paymentMethod: data.paymentMethod ?? 'COD',
            totalPrice: amounts.total.toNumber(),
            totalPriceExact: amounts.total,
            subtotalExact: amounts.subtotal,
            shippingFee: amounts.shippingFee,
            voucherDiscount: amounts.voucherDiscount,
            voucherId: amounts.voucherId,
            voucherCode: data.voucherCode,
            note: data.note,
            items: {
              create: orderItemsData
            },
            statusHistory: {
              create: {
                toStatus: 'PENDING',
                changedById: userId,
                changedByRole: 'CUSTOMER',
                note: 'Khách hàng đặt hàng thành công'
              }
            }
          },
          include: {
            items: {
              include: {
                book: true
              }
            }
          }
        });

        // Mua ngay không điều chỉnh giỏ, kể cả khi sách đã nằm trong giỏ.
        for (const item of newOrder.items) {
          await recordStock(tx, item.book, 'SALE', -item.quantity, userId, newOrder.id);
        }
        const userCart = data.checkoutSource === 'BUY_NOW' ? null : await tx.cart.findUnique({ where: { userId } });
        if (userCart) {
          // Read the current quantities under a write lock so another tab cannot remove
          // or change a line between the availability check and the cart adjustment.
          const entries = await tx.$queryRaw<{ id: number; bookId: number; quantity: number }[]>`
            SELECT id, bookId, quantity FROM cart_items
            WHERE cartId = ${userCart.id} AND bookId IN (${Prisma.join(bookIds)})
            ORDER BY bookId FOR UPDATE
          `;
          for (const entry of entries) {
            const quantity = itemMap.get(entry.bookId)!.quantity;
            if (entry.quantity <= quantity) {
              await tx.cartItem.delete({ where: { id: entry.id } });
            } else {
              await tx.cartItem.update({
                where: { id: entry.id },
                data: { quantity: { decrement: quantity } }
              });
            }
          }
        }

        return newOrder;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async confirmCod(id: number, adminId: number) {
    const updated = await prisma.order.updateMany({
      where: { id, paymentMethod: 'COD', orderStatus: 'DELIVERED', paymentStatus: 'UNPAID' },
      data: { paymentStatus: 'PAID', codCollectedAt: new Date(), codCollectedById: adminId },
    });
    if (updated.count === 0) {
      if (!await prisma.order.findUnique({ where: { id }, select: { id: true } })) {
        throw createHttpError('Không tìm thấy đơn hàng', 404);
      }
      throw createHttpError('Chỉ xác nhận thu tiền cho đơn COD đã giao và chưa thanh toán', 409);
    }
    return prisma.order.findUniqueOrThrow({ where: { id } });
  }

  // ===================================================
  // 2. LẤY ĐƠN HÀNG CỦA KHÁCH HÀNG
  // ===================================================

  async getMyOrders(userId: number) {
    return prisma.order.findMany({
      where: {
        userId
      },
      include: {
        items: {
          include: {
            book: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
  }

  // ===================================================
  // 3. XEM CHI TIẾT ĐƠN HÀNG
  // ===================================================

  async getOrderById(
    id: number,
    userId?: number,
    role?: string
  ) {

    const order = await prisma.order.findUnique({
      where: {
        id
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true
          }
        },
        items: {
          include: {
            book: true
          }
        },
        statusHistory: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }
      }
    });

    if (!order) {
      throw createHttpError(
        'Không tìm thấy đơn hàng',
        404
      );
    }

    // Chỉ Admin hoặc chủ đơn hàng được xem
    if (
      role !== 'ADMIN' &&
      order.userId !== userId
    ) {
      throw createHttpError(
        'Bạn không có quyền xem đơn hàng này',
        403
      );
    }

    return order;
  }

  // ===================================================
  // 4. ADMIN - DANH SÁCH ĐƠN HÀNG
  // ===================================================

  async getAllOrders(
    page: number = 1,
    limit: number = 10,
    status?: OrderStatus
  ) {

    const skip = (page - 1) * limit;

    const where: {
      orderStatus?: OrderStatus;
    } = {};

    if (status) {
      where.orderStatus = status;
    }

    // Dùng Promise.all, tránh lỗi overload Transaction
    const [total, orders] = await Promise.all([
      prisma.order.count({
        where
      }),
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc'
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          items: {
            include: {
              book: true
            }
          }
        }
      })
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  // ===================================================
  // 5. ADMIN - CẬP NHẬT TRẠNG THÁI ĐƠN
  // ===================================================

  // Chuyển trạng thái có điều kiện trong transaction để ngăn tranh chấp.
  // Hoàn tồn kho chỉ khi chuyển lần đầu từ PENDING sang CANCELLED.
  async updateOrderStatus(id: number, status: OrderStatus, adminId: number) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!current) throw createHttpError('Không tìm thấy đơn hàng', 404);
      const allowed: Record<OrderStatus, OrderStatus[]> = {
        PENDING: ['PROCESSING', 'CANCELLED'],
        PROCESSING: ['SHIPPED'],
        SHIPPED: ['DELIVERED'],
        DELIVERED: [],
        CANCELLED: [],
      };
      if (!allowed[current.orderStatus as OrderStatus].includes(status)) {
        throw createHttpError(`Không thể chuyển từ ${current.orderStatus} sang ${status}`, 409);
      }
      if (status === 'CANCELLED' && current.paymentStatus === 'PAID') {
        throw createHttpError('Không thể hủy đơn đã thu tiền', 409);
      }
      const changed = await tx.order.updateMany({
        where: { id, orderStatus: current.orderStatus },
        data: { orderStatus: status },
      });
      if (changed.count !== 1) throw createHttpError('Đơn hàng vừa được thay đổi, hãy tải lại', 409);
      if (status === 'CANCELLED') {
        for (const item of current.items.sort((a, b) => a.bookId - b.bookId)) {
          await increaseStock(tx, item.bookId, item.quantity, 'RETURN', adminId, id);
        }
      }
      await tx.orderStatusHistory.create({ data: {
        orderId: id, fromStatus: current.orderStatus, toStatus: status,
        changedById: adminId, changedByRole: 'ADMIN',
        note: status === 'CANCELLED' ? 'Người bán hủy đơn và hoàn tồn kho' : null
      }});
      return tx.order.findUnique({ where: { id }, include: { items: true, statusHistory: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } } });
    });
  }

  // Chỉ xác nhận PENDING -> PROCESSING. Một transaction chung cho trạng thái và lịch sử.
  async confirmAllPendingOrders(adminId: number) {
    return prisma.$transaction(async (tx) => {
      const pending = await tx.order.findMany({ where: { orderStatus: 'PENDING' }, select: { id: true } });
      if (pending.length === 0) return { confirmed: 0 };
      const ids = pending.map(order => order.id);
      const changed = await tx.order.updateMany({
        where: { id: { in: ids }, orderStatus: 'PENDING' },
        data: { orderStatus: 'PROCESSING' }
      });
      if (changed.count !== ids.length) {
        throw createHttpError('Có đơn vừa thay đổi trạng thái. Hãy tải lại và thử lại.', 409);
      }
      await tx.orderStatusHistory.createMany({ data: ids.map(orderId => ({
        orderId, fromStatus: 'PENDING', toStatus: 'PROCESSING',
        changedById: adminId, changedByRole: 'ADMIN', note: 'Xác nhận hàng loạt bởi quản trị viên'
      })) });
      return { confirmed: ids.length };
    }, { timeout: 30000 });
  }

  async cancelMyOrder(id: number, userId: number) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!current || current.userId !== userId) throw createHttpError('Không tìm thấy đơn hàng của bạn', 404);
      if (current.orderStatus !== 'PENDING') throw createHttpError('Chỉ được hủy đơn đang chờ xác nhận', 409);
      if (current.paymentStatus === 'PAID') throw createHttpError('Không thể hủy đơn đã thu tiền', 409);
      const result = await tx.order.updateMany({
        where: { id, userId, orderStatus: 'PENDING' }, data: { orderStatus: 'CANCELLED' },
      });
      if (result.count !== 1) throw createHttpError('Đơn hàng đã được cập nhật', 409);
      for (const item of current.items.sort((a, b) => a.bookId - b.bookId)) {
        await increaseStock(tx, item.bookId, item.quantity, 'RETURN', userId, id);
      }
      await tx.orderStatusHistory.create({ data: {
        orderId: id, fromStatus: 'PENDING', toStatus: 'CANCELLED',
        changedById: userId, changedByRole: 'CUSTOMER', note: 'Khách hàng hủy đơn và hoàn tồn kho'
      }});
      return tx.order.findUnique({ where: { id }, include: { items: true, statusHistory: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } } });
    });
  }

}

// =====================================================
// EXPORT
// =====================================================

export const orderService = new OrderService();
