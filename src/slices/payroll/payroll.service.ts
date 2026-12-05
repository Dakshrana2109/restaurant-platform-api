import { Injectable } from '@nestjs/common';
import { OrderStatus, PayoutStatus } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async adminVendorSummary() {

    const commissionRate = (await this.settings.all()).commissionRate;

    const vendors = await this.prisma.vendorProfile.findMany({
      include: {
        outlets: {
          include: {
            orders: {
              where: { status: OrderStatus.DELIVERED },
            },
          },
        },
      },
    });

    return vendors.map((v) => {
      const gross = v.outlets
        .flatMap((o) => o.orders)
        .reduce((s, o) => s + Number(o.total), 0);

      const commission = Number(
  ((gross * commissionRate) / 100).toFixed(2),
);

const net = Number(
  (gross - commission).toFixed(2),
);

return {
  vendorId: v.id,
  businessName: v.businessName,
  gross,
  commission,
  net,
};
    });
  }

  listBatches() {
    return this.prisma.payoutBatch.findMany({
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });
  }

  getBatch(id: number) {
    return this.prisma.payoutBatch.findUnique({
      where: { id },
      include: { items: true },
    });
  }

  async setStatus(id: number, status: PayoutStatus) {
    return this.prisma.payoutBatch.update({
      where: { id },
      data: { status },
    });
  }
}
