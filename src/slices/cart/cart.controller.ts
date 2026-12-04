import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { CartService } from './cart.service';
import {
  AddItemDto,
  ApplyOfferDto,
  OpenCartDto,
  UpdateItemDto,
} from './dto/cart.dto';

@Roles(Role.CUSTOMER)
@Controller('customer/carts')
export class CartController {
  constructor(private readonly carts: CartService) {}

  @Post()
  open(@CurrentUser() u: JwtPayload, @Body() dto: OpenCartDto) {
    return this.carts.open(u.sub, dto.outletId);
  }

  @Get()
  listAll(@CurrentUser() u: JwtPayload) {
    return this.carts.listAll(u.sub);
  }

  @Get(':id')
  view(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.carts.view(u.sub, id);
  }

  @Post(':id/items')
  addItem(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddItemDto,
  ) {
    return this.carts.addItem(u.sub, id, dto);
  }

  @Patch(':id/items/:itemId')
  updateItem(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: UpdateItemDto,
  ) {
    return this.carts.updateItem(u.sub, id, itemId, dto.quantity);
  }

  @Delete(':id/items/:itemId')
  removeItem(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.carts.removeItem(u.sub, id, itemId);
  }

  @Delete(':id/items')
  clear(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.carts.clear(u.sub, id);
  }

  @Post(':id/offer')
  applyOffer(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApplyOfferDto,
  ) {
    return this.carts.applyOffer(u.sub, id, dto.code);
  }

  @Delete(':id/offer')
  removeOffer(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.carts.removeOffer(u.sub, id);
  }
}