import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  CartStatus,
  OrderStatus,
  PaymentMethod,
  Prisma,
  RefundStatus,
} from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { distanceKm } from '../../shared/utils/geo';
import { CartService } from '../cart/cart.service';
import { RealtimeService } from '../../realtime/realtime.service';
import { PlaceOrderDto } from './dto/order.dto';

export const orderInclude = {
  items: { include: { dish: { select: { id: true, name: true } } } },
  outlet: { select: { id: true, name: true } },
} satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly carts: CartService,
    private readonly realtime: RealtimeService,
  ) {}

  // CUS-08: each cart produces exactly one order.
  async place(customerId: number, dto: PlaceOrderDto) {
    const cart = await this.prisma.cart.findFirst({
      where: { id: dto.cartId, customerId, status: CartStatus.ACTIVE },
      include: { outlet: true },
    });
    if (!cart) throw new NotFoundException('Cart not found');

    const priced = await this.carts.view(customerId, cart.id);
    if (priced.items.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }
    if (priced.items.some((i) => !i.available)) {
      throw new BadRequestException('Some dishes are no longer available');
    }
    if (priced.offerMessage) throw new BadRequestException(priced.offerMessage);

    const o = cart.outlet;
    if (!o.isActive || !o.isOpen || o.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new BadRequestException('This outlet is not taking orders');
    }
    // BR-01: the delivery point must be inside the outlet range.
    const d = distanceKm(dto.deliveryLat, dto.deliveryLng, o.lat, o.lng);
    if (d > o.deliveryRadiusKm) {
      throw new BadRequestException(
        'Your location is outside this outlet delivery range',
      );
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          customerId,
          outletId: cart.outletId,
          offerId: cart.appliedOfferId,
          subtotal: priced.subtotal,
          discount: priced.discount,
          deliveryFee: priced.deliveryFee,
          total: priced.total,
          paymentMethod: dto.paymentMethod ?? PaymentMethod.COD,
          deliveryAddress: dto.deliveryAddress,
          deliveryLat: dto.deliveryLat,
          deliveryLng: dto.deliveryLng,
          items: {
            create: priced.items.map((i) => ({
              dishId: i.dishId,
              quantity: i.quantity,
              variant: (i as any).variant ?? null,
              unitPrice: i.unitPrice,
            })),
          },
        },
        select: { id: true },
      });
      await tx.cart.update({
        where: { id: cart.id },
        data: { status: CartStatus.CHECKED_OUT },
      });
      return created;
    });
    this.realtime.emitNewOrder(order.id);
    return this.getMine(customerId, order.id);
  }

  // CUS-13: previous orders.
  listMine(customerId: number) {
    return this.prisma.order.findMany({
      where: { customerId },
      orderBy: { placedAt: 'desc' },
      include: orderInclude,
    });
  }

  async getMine(customerId: number, id: number) {
    const order = await this.prisma.order.findFirst({
      where: { id, customerId },
      include: orderInclude,
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  // CUS-11 / BR-03: cancel only while PLACED or ACCEPTED.
  async cancel(customerId: number, id: number) {
    const order = await this.getMine(customerId, id);
    const res = await this.prisma.order.updateMany({
      where: {
        id,
        customerId,
        status: { in: [OrderStatus.PLACED, OrderStatus.ACCEPTED] },
      },
      data: {
        status: OrderStatus.CANCELLED,
        refundStatus:
          order.paymentMethod === PaymentMethod.MOCK
            ? RefundStatus.PENDING
            : RefundStatus.NONE,
      },
    });
    if (res.count === 0) {
      throw new BadRequestException('This order can no longer be cancelled');
    }
    this.realtime.emitOrderStatus(id, OrderStatus.CANCELLED);
    return this.getMine(customerId, id);
  }

  // CUS-13: reorder puts the same dishes into a fresh cart.
  async reorder(customerId: number, id: number) {
    const order = await this.getMine(customerId, id);
    const cart = await this.carts.open(customerId, order.outletId);
    let latest = cart;
    for (const item of order.items) {
      try {
        latest = await this.carts.addItem(customerId, cart.id, {
          dishId: item.dishId,
          quantity: item.quantity,
        });
      } catch {
        // A dish that is no longer available is skipped.
      }
    }
    return latest;
  }
}
