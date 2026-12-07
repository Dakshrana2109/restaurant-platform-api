import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ComplaintStatus, Prisma, Role, UserStatus } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateComplaintDto } from './dto/complaint.dto';

const detail = {
  messages: { orderBy: { id: 'asc' } },
  customer: { select: { id: true, name: true, email: true } },
  assignee: { select: { id: true, name: true } },
} satisfies Prisma.ComplaintInclude;

const summary = {
  customer: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true } },
} satisfies Prisma.ComplaintInclude;

@Injectable()
export class ComplaintsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ownOrder(customerId: number, id: number) {
    const order = await this.prisma.order.findFirst({
      where: { id, customerId },
    });
    if (!order) throw new NotFoundException('Order not found');
  }

  // ---------- customer ----------
  async create(customerId: number, dto: CreateComplaintDto, channel = 'form') {
    if (dto.orderId !== undefined) await this.ownOrder(customerId, dto.orderId);
    return this.prisma.complaint.create({
      data: {
        customerId,
        orderId: dto.orderId,
        channel,
        subject: dto.subject,
        description: dto.description,
        messages: { create: { sender: 'customer', message: dto.description } },
      },
      include: detail,
    });
  }

  async botSay(complaintId: number, message: string) {
    await this.prisma.complaintMessage.create({
      data: { complaintId, sender: 'bot', message },
    });
  }

  listMine(customerId: number) {
    return this.prisma.complaint.findMany({
      where: { customerId },
      orderBy: { id: 'desc' },
      include: summary,
    });
  }

  async getMine(customerId: number, id: number) {
    const ticket = await this.prisma.complaint.findFirst({
      where: { id, customerId },
      include: detail,
    });
    if (!ticket) throw new NotFoundException('Ticket not found');
    return ticket;
  }

  async customerReply(customerId: number, id: number, message: string) {
    const ticket = await this.getMine(customerId, id);
    if (ticket.status === ComplaintStatus.RESOLVED) {
      throw new BadRequestException('This ticket is already resolved');
    }
    await this.prisma.complaintMessage.create({
      data: { complaintId: id, sender: 'customer', message },
    });
    return this.getMine(customerId, id);
  }

  // ---------- admin ----------
  adminList(status?: ComplaintStatus) {
    return this.prisma.complaint.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'asc' },
      include: summary,
    });
  }

  async adminGet(id: number) {
    const ticket = await this.prisma.complaint.findUnique({
      where: { id },
      include: detail,
    });
    if (!ticket) throw new NotFoundException('Ticket not found');
    return ticket;
  }

  // Status can only move forward, and only from the listed states.
  private async move(
    id: number,
    from: ComplaintStatus[],
    data: { status: ComplaintStatus; resolvedAt?: Date },
  ) {
    const ticket = await this.adminGet(id);
    const res = await this.prisma.complaint.updateMany({
      where: { id, status: { in: from } },
      data,
    });
    if (res.count === 0) {
      throw new BadRequestException(
        'Cannot move a ticket from ' + ticket.status + ' to ' + data.status,
      );
    }
    return this.adminGet(id);
  }

  async assign(adminId: number, id: number, assigneeId?: number) {
    const target = assigneeId ?? adminId;
    const user = await this.prisma.user.findFirst({
      where: { id: target, role: Role.ADMIN, status: UserStatus.ACTIVE },
    });
    if (!user) {
      throw new BadRequestException('The assignee must be an active admin');
    }
    const ticket = await this.adminGet(id);
    if (ticket.status === ComplaintStatus.RESOLVED) {
      throw new BadRequestException('This ticket is already resolved');
    }
    await this.prisma.complaint.update({
      where: { id },
      data: {
        assigneeId: target,
        status:
          ticket.status === ComplaintStatus.OPEN
            ? ComplaintStatus.ASSIGNED
            : ticket.status,
      },
    });
    return this.adminGet(id);
  }

  escalate(id: number) {
    return this.move(
      id,
      [ComplaintStatus.OPEN, ComplaintStatus.ASSIGNED],
      { status: ComplaintStatus.ESCALATED },
    );
  }

  resolve(id: number) {
    return this.move(
      id,
      [
        ComplaintStatus.OPEN,
        ComplaintStatus.ASSIGNED,
        ComplaintStatus.ESCALATED,
      ],
      { status: ComplaintStatus.RESOLVED, resolvedAt: new Date() },
    );
  }

  async adminReply(id: number, message: string) {
    const ticket = await this.adminGet(id);
    if (ticket.status === ComplaintStatus.RESOLVED) {
      throw new BadRequestException('This ticket is already resolved');
    }
    await this.prisma.complaintMessage.create({
      data: { complaintId: id, sender: 'admin', message },
    });
    return this.adminGet(id);
  }
}