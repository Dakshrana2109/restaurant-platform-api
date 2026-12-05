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
import { CreateCardDto, UpdateCardDto } from './dto/card.dto';
import { MenuCardsService } from './menu-cards.service';

@Roles(Role.VENDOR)
@Controller('vendor/outlets/:outletId/menu-cards')
export class MenuCardsController {
  constructor(private readonly cards: MenuCardsService) {}

  @Post()
  create(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Body() dto: CreateCardDto,
  ) {
    return this.cards.create(u.sub, outletId, dto);
  }

  @Get()
  list(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
  ) {
    return this.cards.list(u.sub, outletId);
  }

  @Patch(':id')
  update(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCardDto,
  ) {
    return this.cards.update(u.sub, outletId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.cards.remove(u.sub, outletId, id);
  }
}