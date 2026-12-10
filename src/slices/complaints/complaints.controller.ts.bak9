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