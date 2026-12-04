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
import { CreateCardDto } from './dto/card.dto';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateDishDto, UpdateDishDto } from './dto/dish.dto';
import { MenuService } from './menu.service';

// Vendor doors for managing the menu of one of their own outlets.
@Roles(Role.VENDOR)
@Controller('vendor/outlets/:outletId')
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Post('categories')
  createCategory(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.menu.createCategory(u.sub, outletId, dto);
  }

  @Get('categories')
  listCategories(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
  ) {
    return this.menu.listCategories(u.sub, outletId);
  }

  @Patch('categories/:id')
  updateCategory(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.menu.updateCategory(u.sub, outletId, id, dto);
  }

  @Delete('categories/:id')
  deleteCategory(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.menu.deleteCategory(u.sub, outletId, id);
  }

  @Post('dishes')
  createDish(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Body() dto: CreateDishDto,
  ) {
    return this.menu.createDish(u.sub, outletId, dto);
  }

  @Get('dishes')
  listDishes(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
  ) {
    return this.menu.listDishes(u.sub, outletId);
  }

  @Patch('dishes/:id')
  updateDish(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDishDto,
  ) {
    return this.menu.updateDish(u.sub, outletId, id, dto);
  }

  @Delete('dishes/:id')
  deleteDish(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.menu.deleteDish(u.sub, outletId, id);
  }

  @Post('menu-cards')
  createCard(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Body() dto: CreateCardDto,
  ) {
    return this.menu.createCard(u.sub, outletId, dto);
  }

  @Get('menu-cards')
  listCards(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
  ) {
    return this.menu.listCards(u.sub, outletId);
  }

  @Delete('menu-cards/:id')
  deleteCard(
    @CurrentUser() u: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.menu.deleteCard(u.sub, outletId, id);
  }
}