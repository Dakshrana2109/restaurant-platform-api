import { Injectable } from '@nestjs/common';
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
}