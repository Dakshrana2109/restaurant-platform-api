import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';

const brief = {
  id: true,
  businessName: true,
  approvalStatus: true,
  rejectionReason: true,
};

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  listVendors(status?: ApprovalStatus) {
    return this.prisma.vendorProfile.findMany({
      where: status ? { approvalStatus: status } : {},
      orderBy: { createdAt: 'asc' },
      select: {
        ...brief,
        documents: true,
        createdAt: true,
        user: {
          select: { id: true, name: true, email: true, phone: true, status: true },
        },
      },
    });
  }

  private async mustExist(id: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({ where: { id } });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor;
  }

  async approveVendor(id: number) {
    await this.mustExist(id);
    return this.prisma.vendorProfile.update({
      where: { id },
      data: { approvalStatus: ApprovalStatus.APPROVED, rejectionReason: null },
      select: brief,
    });
  }

  async rejectVendor(id: number, reason: string) {
    await this.mustExist(id);
    return this.prisma.vendorProfile.update({
      where: { id },
      data: { approvalStatus: ApprovalStatus.REJECTED, rejectionReason: reason },
      select: brief,
    });
  }

  // ADM-01: an approved vendor can be suspended, with a reason.
  async suspendVendor(id: number, reason: string) {
    const vendor = await this.mustExist(id);
    if (vendor.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new BadRequestException('Only an approved vendor can be suspended');
    }
    return this.prisma.vendorProfile.update({
      where: { id },
      data: { approvalStatus: ApprovalStatus.SUSPENDED, rejectionReason: reason },
      select: brief,
    });
  }

  async unsuspendVendor(id: number) {
    const vendor = await this.mustExist(id);
    if (vendor.approvalStatus !== ApprovalStatus.SUSPENDED) {
      throw new BadRequestException('This vendor is not suspended');
    }
    return this.prisma.vendorProfile.update({
      where: { id },
      data: { approvalStatus: ApprovalStatus.APPROVED, rejectionReason: null },
      select: brief,
    });
  }

  async listCustomers() {
    const users = await this.prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true },
      orderBy: { id: 'desc' },
    });
    const g = await this.prisma.order.groupBy({
      by: ['customerId'],
      _count: { _all: true },
      _sum: { total: true },
    });
    const m = new Map(g.map((x) => [x.customerId, x]));
    return users.map((u) => ({
      ...u,
      orders: m.get(u.id)?._count._all ?? 0,
      spent: Number(m.get(u.id)?._sum.total ?? 0),
    }));
  }

  async customerOrders(id: number) {
    return this.prisma.order.findMany({
      where: { customerId: id },
      select: { id: true, status: true, total: true, placedAt: true, outlet: { select: { name: true } } },
      orderBy: { id: 'desc' },
    });
  }

  async stats() {
    const [orders, customers, byStatus] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.user.count({ where: { role: 'CUSTOMER' } }),
      this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    return { orders, customers, byStatus: byStatus.map((x) => ({ status: x.status, count: x._count._all })) };
  }
  async listAudit() {
    return this.prisma.auditLog.findMany({
      orderBy: { id: 'desc' },
      take: 200,
      include: { actor: { select: { name: true, email: true } } },
    });
  }

  async sendNotice(title: string, body: string) {
    const users = await this.prisma.user.findMany({ where: { role: 'CUSTOMER' }, select: { id: true } });
    await this.prisma.notification.createMany({ data: users.map((u) => ({ userId: u.id, title, body })) });
    return { sent: users.length };
  }

  async setManager(id: number, isManager: boolean, permissions: string[]) {
    return this.prisma.user.update({
      where: { id },
      data: { isManager, permissions },
      select: { id: true, name: true, isManager: true, permissions: true },
    });
  }}
