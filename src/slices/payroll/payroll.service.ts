import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, PayoutStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

const r2 = (n: number) => Math.round(n * 100) / 100;

// What the vendor earns from one order: its total without the delivery fee.
const revenue = (o: { total: Prisma.Decimal; deliveryFee: Prisma.Decimal }) =>
  Number(o.total) - Number(o.deliveryFee);

// Allowed batch status changes: DRAFT, then PROCESSED, then PAID.
const NEXT: Record<PayoutStatus, PayoutStatus[]> = {
  [PayoutStatus.DRAFT]: [PayoutStatus.PROCESSED],
  [PayoutStatus.PROCESSED]: [PayoutStatus.PAID],
  [PayoutStatus.PAID]: [],
};

const batchInclude = {
  items: {
    include: { vendor: { select: { id: true, businessName: true } } },
  },
} satisfies Prisma.PayoutBatchInclude;

const money = { total: true, deliveryFee: true } as const;

@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  // BR-08: commission is taken from earnings before the payout.
  private split(gross: number, rate: number, deductions = 0) {
    const g = r2(gross);
    const commission = r2((g * rate) / 100);
    return {
      gross: g,
      commission,
      deductions,
      net: r2(g - commission - deductions),
    };
  }

  // Admin: all-time delivered earnings of every vendor.
  async adminVendorSummary() {
    const rate = (await this.settings.all()).commissionRate;
    const vendors = await this.prisma.vendorProfile.findMany({
      include: {
        outlets: {
          include: {
            orders: {
              where: { status: OrderStatus.DELIVERED },
              select: money,
            },
          },
        },
      },
    });
    return vendors.map((v) => {
      const gross = v.outlets
        .flatMap((o) => o.orders)
        .reduce((s, o) => s + revenue(o), 0);
      const x = this.split(gross, rate);
      return {
        vendorId: v.id,
        businessName: v.businessName,
        gross: x.gross,
        commission: x.commission,
        net: x.net,
      };
    });
  }

  async createBatch(adminId: number, periodStart: string, periodEnd: string) {
    const start = new Date(periodStart);
    const end = new Date(periodEnd);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid period dates');
    }
    if (end <= start) {
      throw new BadRequestException('periodEnd must be after periodStart');
    }

    // Periods may not overlap, so an order can never be paid twice.
    const overlap = await this.prisma.payoutBatch.findFirst({
      where: { periodStart: { lt: end }, periodEnd: { gt: start } },
    });
    if (overlap) {
      throw new ConflictException(
        'This period overlaps payout batch ' + overlap.id,
      );
    }

    const rate = (await this.settings.all()).commissionRate;
    const vendors = await this.prisma.vendorProfile.findMany({
      include: {
        outlets: {
          include: {
            orders: {
              where: {
                status: OrderStatus.DELIVERED,
                placedAt: { gte: start, lt: end },
              },
              select: money,
            },
          },
        },
      },
    });

    const rows = vendors
      .map((v) => {
        const gross = v.outlets
          .flatMap((o) => o.orders)
          .reduce((s, o) => s + revenue(o), 0);
        return { vendorId: v.id, ...this.split(gross, rate) };
      })
      .filter((x) => x.gross > 0);
    if (rows.length === 0) {
      throw new BadRequestException('No delivered orders in this period');
    }

    return this.prisma.payoutBatch.create({
      data: {
        periodStart: start,
        periodEnd: end,
        createdById: adminId,
        totalAmount: r2(rows.reduce((s, x) => s + x.net, 0)),
        items: { create: rows },
      },
      include: batchInclude,
    });
  }

  listBatches() {
    return this.prisma.payoutBatch.findMany({
      orderBy: { createdAt: 'desc' },
      include: batchInclude,
    });
  }

  async getBatch(id: number) {
    const batch = await this.prisma.payoutBatch.findUnique({
      where: { id },
      include: batchInclude,
    });
    if (!batch) throw new NotFoundException('Payout batch not found');
    return batch;
  }

  async setStatus(id: number, to: PayoutStatus) {
    const batch = await this.getBatch(id);
    if (!NEXT[batch.status].includes(to)) {
      throw new BadRequestException(
        'Cannot move a batch from ' + batch.status + ' to ' + to,
      );
    }
    const res = await this.prisma.payoutBatch.updateMany({
      where: { id, status: batch.status },
      data: { status: to },
    });
    if (res.count === 0) {
      throw new ConflictException('The batch just changed, please retry');
    }
    return this.getBatch(id);
  }

  // VEN-10: a vendor sees only their own earnings.
  async vendorEarnings(userId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor) throw new NotFoundException('Vendor profile not found');
    const rate = (await this.settings.all()).commissionRate;
    const orders = await this.prisma.order.findMany({
      where: { status: OrderStatus.DELIVERED, outlet: { vendorId: vendor.id } },
      select: money,
    });
    const gross = orders.reduce((s, o) => s + revenue(o), 0);
    const x = this.split(gross, rate);
    const inBatches = await this.prisma.payoutItem.aggregate({
      where: { vendorId: vendor.id },
      _sum: { net: true },
    });
    return {
      vendorId: vendor.id,
      deliveredOrders: orders.length,
      commissionRate: rate,
      gross: x.gross,
      commission: x.commission,
      net: x.net,
      inPayoutBatches: Number(inBatches._sum.net ?? 0),
    };
  }

  // VEN-10: payout statements, only the vendor's own lines.
  async vendorPayouts(userId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor) return [];
    return this.prisma.payoutItem.findMany({
      where: { vendorId: vendor.id },
      orderBy: { id: 'desc' },
      include: {
        batch: {
          select: {
            id: true,
            periodStart: true,
            periodEnd: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });
  }
}