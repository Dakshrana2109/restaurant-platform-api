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
import {
  ListOrdersDto,
  PlaceOrderDto,
  VendorStatusDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';
import { VendorOrdersService } from './vendor-orders.service';

@Roles(Role.CUSTOMER)
@Controller('customer/orders')
export class CustomerOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  place(@CurrentUser() u: JwtPayload, @Body() dto: PlaceOrderDto) {
    return this.orders.place(u.sub, dto);
  }

  @Get()
  list(@CurrentUser() u: JwtPayload) {
    return this.orders.listMine(u.sub);
  }

  @Get(':id')
  get(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.orders.getMine(u.sub, id);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.orders.cancel(u.sub, id);
  }

  @Post(':id/reorder')
  reorder(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.orders.reorder(u.sub, id);
  }
}

@Roles(Role.VENDOR)
@Controller('vendor/orders')
export class VendorOrdersController {
  constructor(private readonly orders: VendorOrdersService) {}

  @Get()
  list(@CurrentUser() u: JwtPayload, @Query() q: ListOrdersDto) {
    return this.orders.list(u.sub, q.status);
  }

  @Patch(':id/status')
  setStatus(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VendorStatusDto,
  ) {
    return this.orders.setStatus(u.sub, id, dto.status);
  }
}