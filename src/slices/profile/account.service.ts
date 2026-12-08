import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus, Role, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../shared/prisma/prisma.service';

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  // NFR-12: everything we hold about the user, as one JSON document.
  async exportData(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        avatarUrl: true,
        role: true,
        status: true,
        theme: true,
        createdAt: true,
        addresses: true,
        vendorProfile: {
          select: {
            id: true,
            businessName: true,
            approvalStatus: true,
            documents: true,
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const [orders, reviews, complaints, notifications] = await Promise.all([
      this.prisma.order.findMany({
        where: { customerId: userId },
        include: { items: true },
      }),
      this.prisma.review.findMany({ where: { customerId: userId } }),
      this.prisma.complaint.findMany({
        where: { customerId: userId },
        include: { messages: true },
      }),
      this.prisma.notification.findMany({ where: { userId } }),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      user,
      orders,
      reviews,
      complaints,
      notifications,
    };
  }

  // NFR-12: personal details are erased. Orders stay as anonymous records.
  async deleteAccount(userId: number, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === Role.ADMIN) {
      throw new ForbiddenException('Admin accounts cannot be deleted here');
    }
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new BadRequestException('Password is incorrect');
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          status: UserStatus.DELETED,
          email: 'deleted-' + userId + '@deleted.invalid',
          name: 'Deleted user',
          phone: null,
          avatarUrl: null,
        },
      }),
      this.prisma.address.deleteMany({ where: { userId } }),
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
      this.prisma.notification.deleteMany({ where: { userId } }),
      this.prisma.passwordResetToken.deleteMany({ where: { userId } }),
      this.prisma.vendorProfile.updateMany({
        where: { userId },
        data: { approvalStatus: ApprovalStatus.SUSPENDED },
      }),
    ]);
    return { message: 'Your account has been deleted' };
  }
}