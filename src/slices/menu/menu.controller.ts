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
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { MenuService } from './menu.service';

@Roles(Role.VENDOR)
@Controller('vendor/outlets/:outletId')
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Post('categories')
  createCategory(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.menu.createCategory(user.sub, outletId, dto);
  }

  @Get('categories')
  listCategories(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
  ) {
    return this.menu.listCategories(user.sub, outletId);
  }

  @Patch('categories/:categoryId')
  updateCategory(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.menu.updateCategory(user.sub, outletId, categoryId, dto);
  }

  @Delete('categories/:categoryId')
  removeCategory(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('categoryId', ParseIntPipe) categoryId: number,
  ) {
    return this.menu.removeCategory(user.sub, outletId, categoryId);
  }

  @Post('dishes')
  createDish(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Body() dto: CreateDishDto,
  ) {
    return this.menu.createDish(user.sub, outletId, dto);
  }

  @Get('dishes')
  listDishes(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
  ) {
    return this.menu.listDishes(user.sub, outletId);
  }

  @Patch('dishes/:dishId')
  updateDish(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('dishId', ParseIntPipe) dishId: number,
    @Body() dto: UpdateDishDto,
  ) {
    return this.menu.updateDish(user.sub, outletId, dishId, dto);
  }

  @Delete('dishes/:dishId')
  removeDish(
    @CurrentUser() user: JwtPayload,
    @Param('outletId', ParseIntPipe) outletId: number,
    @Param('dishId', ParseIntPipe) dishId: number,
  ) {
    return this.menu.removeDish(user.sub, outletId, dishId);
  }
}