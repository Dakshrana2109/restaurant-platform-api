import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateOutletDto } from './dto/create-outlet.dto';
import { UpdateOutletDto } from './dto/update-outlet.dto';

@Injectable()
export class OutletService {
  constructor(private readonly prisma: PrismaService) {}

  // Only an approved vendor may work with outlets.
  private async approvedVendor(userId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor || vendor.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException('Your vendor account is not approved yet');
    }
    return vendor;
  }

  // ---------- vendor side ----------
  async create(userId: number, dto: CreateOutletDto) {
    const vendor = await this.approvedVendor(userId);
    // A new outlet is inactive and PENDING until an admin approves it.
    return this.prisma.outlet.create({
      data: { ...dto, vendorId: vendor.id },
    });
  }

  async listMine(userId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor) return [];
    return this.prisma.outlet.findMany({
      where: { vendorId: vendor.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateMine(userId: number, id: number, dto: UpdateOutletDto) {
    const vendor = await this.approvedVendor(userId);
    const outlet = await this.prisma.outlet.findFirst({
      where: { id, vendorId: vendor.id },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
    return this.prisma.outlet.update({ where: { id }, data: { ...dto } });
  }

  // ---------- admin side ----------
  listAll(status?: ApprovalStatus) {
    return this.prisma.outlet.findMany({
      where: status ? { approvalStatus: status } : {},
      orderBy: { createdAt: 'asc' },
      include: {
        vendor: { select: { id: true, businessName: true } },
      },
    });
  }

  async setStatus(id: number, status: ApprovalStatus, isActive: boolean) {
    const outlet = await this.prisma.outlet.findUnique({ where: { id } });
    if (!outlet) throw new NotFoundException('Outlet not found');
    return this.prisma.outlet.update({
      where: { id },
      data: { approvalStatus: status, isActive },
    });
  }

  async remove(id: number) {
    const outlet = await this.prisma.outlet.findUnique({ where: { id } });
    if (!outlet) throw new NotFoundException('Outlet not found');
    await this.prisma.outlet.delete({ where: { id } });
    return { message: 'Outlet deleted' };
  }
}