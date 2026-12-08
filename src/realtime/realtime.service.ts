import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import { PrismaService } from '../shared/prisma/prisma.service';

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private server?: Server;

  constructor(private readonly prisma: PrismaService) {}

  setServer(server: Server) {
    this.server = server;
  }

  // CUS-09 / NFR-02: pushed to the order room, the customer and the vendor.
  emitOrderStatus(orderId: number, status: string): void {
    void this.pushStatus(orderId, status);
  }

  private async pushStatus(orderId: number, status: string) {
    try {
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: {
          customerId: true,
          outlet: { select: { vendor: { select: { userId: true } } } },
        },
      });
      const rooms = ['order:' + orderId];
      if (order) {
        rooms.push(
          'customer:' + order.customerId,
          'vendor:' + order.outlet.vendor.userId,
        );
      }
      this.server?.to(rooms).emit('order:status', {
        orderId,
        status,
        timestamp: new Date().toISOString(),
      });
    } catch (e) {
      this.logger.warn('order:status failed: ' + String(e));
    }
  }

  // CUS-10: the rider position goes to everyone watching that order.
  emitRiderLocation(orderId: number, data: Record<string, unknown>): void {
    this.server?.to('order:' + orderId).emit('rider:position', data);
  }

  // VEN-09: tells the vendor a new order has arrived.
  emitNewOrder(orderId: number): void {
    void this.pushNewOrder(orderId);
  }

  private async pushNewOrder(orderId: number) {
    try {
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          total: true,
          items: { select: { quantity: true, dish: { select: { name: true } } } },
          outlet: {
            select: {
              id: true,
              name: true,
              vendor: { select: { userId: true } },
            },
          },
        },
      });
      if (!order) return;
      const items = order.items.map((i) => ({
        name: i.dish.name,
        quantity: i.quantity,
      }));
      this.server?.to('vendor:' + order.outlet.vendor.userId).emit(
        'vendor:new-order',
        {
          orderId: order.id,
          outletId: order.outlet.id,
          outletName: order.outlet.name,
          total: Number(order.total),
          itemsSummary: items.map((i) => i.quantity + ' x ' + i.name).join(', '),
          items,
          timestamp: new Date().toISOString(),
        },
      );
    } catch (e) {
      this.logger.warn('vendor:new-order failed: ' + String(e));
    }
  }
}