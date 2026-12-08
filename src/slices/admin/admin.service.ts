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
}