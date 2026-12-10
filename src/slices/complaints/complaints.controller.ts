import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { UseInterceptors } from '@nestjs/common';
import { AuditInterceptor } from '../../shared/interceptors/audit.interceptor';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { BotService } from './bot.service';
import { ComplaintsService } from './complaints.service';
import {
  AssignDto,
  BotMessageDto,
  CreateComplaintDto,
  ListComplaintsDto,
  MessageDto,
} from './dto/complaint.dto';

@Roles(Role.CUSTOMER)
@Controller('customer/complaints')
export class CustomerComplaintsController {
  constructor(
    private readonly complaints: ComplaintsService,
    private readonly bot: BotService,
  ) {}

  @Post('bot')
  chat(@CurrentUser() u: JwtPayload, @Body() dto: BotMessageDto) {
    return this.bot.respond(u.sub, dto);
  }

  @Post()
  create(@CurrentUser() u: JwtPayload, @Body() dto: CreateComplaintDto) {
    return this.complaints.create(u.sub, dto);
  }

  @Get()
  list(@CurrentUser() u: JwtPayload) {
    return this.complaints.listMine(u.sub);
  }

  @Get(':id')
  get(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.complaints.getMine(u.sub, id);
  }

  @Post(':id/messages')
  reply(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MessageDto,
  ) {
    return this.complaints.customerReply(u.sub, id, dto.message);
  }
}

@Roles(Role.ADMIN)
@UseInterceptors(AuditInterceptor)
@Controller('admin/complaints')
export class AdminComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}

  @Get()
  list(@Query() q: ListComplaintsDto) {
    return this.complaints.adminList(q.status);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.complaints.adminGet(id);
  }

  @Patch(':id/assign')
  assign(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignDto,
  ) {
    return this.complaints.assign(u.sub, id, dto.assigneeId);
  }

  @Patch(':id/escalate')
  escalate(@Param('id', ParseIntPipe) id: number) {
    return this.complaints.escalate(id);
  }

  @Patch(':id/resolve')
  resolve(@Param('id', ParseIntPipe) id: number) {
    return this.complaints.resolve(id);
  }

  @Post(':id/messages')
  reply(@Param('id', ParseIntPipe) id: number, @Body() dto: MessageDto) {
    return this.complaints.adminReply(id, dto.message);
  }
}

@Roles(Role.VENDOR)
@Controller('vendor/support')
export class VendorSupportController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  create(@CurrentUser() u: JwtPayload, @Body() dto: CreateComplaintDto) {
    return this.prisma.complaint.create({
      data: {
        customerId: u.sub,
        channel: 'vendor',
        subject: dto.subject,
        description: dto.description,
        messages: { create: { sender: 'vendor', message: dto.description } },
      },
      include: { messages: true },
    });
  }

  @Get()
  list(@CurrentUser() u: JwtPayload) {
    return this.prisma.complaint.findMany({
      where: { customerId: u.sub, channel: 'vendor' },
      orderBy: { id: 'desc' },
    });
  }

  @Get(':id')
  async one(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    const t = await this.prisma.complaint.findFirst({
      where: { id, customerId: u.sub, channel: 'vendor' },
      include: { messages: { orderBy: { id: 'asc' } } },
    });
    if (!t) throw new NotFoundException('Ticket not found');
    return t;
  }

  @Post(':id/messages')
  async reply(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MessageDto,
  ) {
    const t = await this.prisma.complaint.findFirst({
      where: { id, customerId: u.sub, channel: 'vendor' },
    });
    if (!t) throw new NotFoundException('Ticket not found');
    if (t.status === 'RESOLVED') throw new BadRequestException('This ticket is already resolved');
    await this.prisma.complaintMessage.create({
      data: { complaintId: id, sender: 'vendor', message: dto.message },
    });
    return this.prisma.complaint.findFirst({
      where: { id },
      include: { messages: { orderBy: { id: 'asc' } } },
    });
  }
}