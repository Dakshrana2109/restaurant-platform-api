import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, PaymentMethod, RefundStatus } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { orderInclude } from './orders.service';
import { RiderService } from './rider.service';
import { RealtimeService } from '../../realtime/realtime.service';

// Which current status each new status may come from (section 6 of the SRS).
const ALLOWED_FROM: Partial<Record<OrderStatus, OrderStatus[]>> = {
  [OrderStatus.ACCEPTED]: [OrderStatus.PLACED],
  [OrderStatus.REJECTED]: [OrderStatus.PLACED],
  [OrderStatus.PREPARING]: [OrderStatus.ACCEPTED],
  [OrderStatus.READY]: [OrderStatus.PREPARING],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.READY],
  [OrderStatus.DELIVERED]: [OrderStatus.OUT_FOR_DELIVERY],
};

@Injectable()
export class VendorOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rider: RiderService,
    private readonly realtime: RealtimeService,
  ) {}

  // VEN-09: incoming orders of this vendor outlets.
  list(userId: number, status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: { outlet: { vendor: { userId } }, ...(status ? { status } : {}) },
      orderBy: { placedAt: 'desc' },
      include: {
        ...orderInclude,
        customer: { select: { id: true, name: true, phone: true } },
      },
    });
  }

  async setStatus(userId: number, id: number, to: OrderStatus) {
    const order = await this.prisma.order.findFirst({
      where: { id, outlet: { vendor: { userId } } },
    });
    if (!order) throw new NotFoundException('Order not found');

    const res = await this.prisma.order.updateMany({
      where: { id, status: { in: ALLOWED_FROM[to] ?? [] } },
      data: {
        status: to,
        ...(to === OrderStatus.REJECTED &&
        order.paymentMethod === PaymentMethod.MOCK
          ? { refundStatus: RefundStatus.PENDING }
          : {}),
      },
    });
    if (res.count === 0) {
      throw new BadRequestException(
        'Cannot move an order from ' + order.status + ' to ' + to,
      );
    }
    if (to === OrderStatus.OUT_FOR_DELIVERY) await this.rider.dispatch(id);
    if (to === OrderStatus.DELIVERED) await this.rider.release(id);
    const updated = await this.prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    if (updated) {
      this.realtime.emitOrderStatus(updated.id, updated.status);
    }

    return updated;
  }
}


