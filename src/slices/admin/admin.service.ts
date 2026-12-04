import { Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  // Lists vendors, oldest first. Optionally only those with one status.
  listVendors(status?: ApprovalStatus) {
    return this.prisma.vendorProfile.findMany({
      where: status ? { approvalStatus: status } : {},
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        businessName: true,
        approvalStatus: true,
        rejectionReason: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
          },
        },
      },
    });
  }

  // Approves a vendor so they can start working on the platform.
  async approveVendor(id: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({ where: { id } });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }
    return this.prisma.vendorProfile.update({
      where: { id },
      data: { approvalStatus: ApprovalStatus.APPROVED, rejectionReason: null },
      select: { id: true, businessName: true, approvalStatus: true },
    });
  }

  // Rejects a vendor and saves the reason so the vendor can see why.
  async rejectVendor(id: number, reason: string) {
    const vendor = await this.prisma.vendorProfile.findUnique({ where: { id } });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }
    return this.prisma.vendorProfile.update({
      where: { id },
      data: { approvalStatus: ApprovalStatus.REJECTED, rejectionReason: reason },
      select: {
        id: true,
        businessName: true,
        approvalStatus: true,
        rejectionReason: true,
      },
    });
  }
}