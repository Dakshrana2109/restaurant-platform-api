import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { UpdateDishDto } from './dto/update-dish.dto';

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  private async ownedOutlet(userId: number, outletId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor || vendor.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException('Your vendor account is not approved yet');
    }
    const outlet = await this.prisma.outlet.findFirst({
      where: { id: outletId, vendorId: vendor.id },
    });
    if (!outlet) {
      throw new NotFoundException('Outlet not found');
    }
    return outlet;
  }

  // ---------- categories ----------
  async createCategory(userId: number, outletId: number, dto: CreateCategoryDto) {
    await this.ownedOutlet(userId, outletId);
    return this.prisma.menuCategory.create({
      data: {
        outletId,
        name: dto.name,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async listCategories(userId: number, outletId: number) {
    await this.ownedOutlet(userId, outletId);
    return this.prisma.menuCategory.findMany({
      where: { outletId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  async updateCategory(
    userId: number,
    outletId: number,
    categoryId: number,
    dto: UpdateCategoryDto,
  ) {
    await this.ownedOutlet(userId, outletId);
    const cat = await this.prisma.menuCategory.findFirst({
      where: { id: categoryId, outletId },
    });
    if (!cat) throw new NotFoundException('Category not found');
    return this.prisma.menuCategory.update({
      where: { id: categoryId },
      data: { ...dto },
    });
  }

  async removeCategory(userId: number, outletId: number, categoryId: number) {
    await this.ownedOutlet(userId, outletId);
    const cat = await this.prisma.menuCategory.findFirst({
      where: { id: categoryId, outletId },
    });
    if (!cat) throw new NotFoundException('Category not found');
    await this.prisma.menuCategory.delete({ where: { id: categoryId } });
    return { message: 'Category deleted' };
  }

  // ---------- dishes ----------
  private async assertCategoryInOutlet(categoryId: number, outletId: number) {
    const cat = await this.prisma.menuCategory.findFirst({
      where: { id: categoryId, outletId },
    });
    if (!cat) {
      throw new BadRequestException('Category does not belong to this outlet');
    }
  }

  async createDish(userId: number, outletId: number, dto: CreateDishDto) {
    await this.ownedOutlet(userId, outletId);
    await this.assertCategoryInOutlet(dto.categoryId, outletId);

    const data: Prisma.DishUncheckedCreateInput = {
      outletId,
      categoryId: dto.categoryId,
      name: dto.name,
      price: new Prisma.Decimal(dto.price.toFixed(2)),
    };
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.imageUrl !== undefined) data.imageUrl = dto.imageUrl;
    if (dto.isAvailable !== undefined) data.isAvailable = dto.isAvailable;
    if (dto.variants !== undefined) data.variants = dto.variants as Prisma.InputJsonValue;
    if (dto.addOns !== undefined) data.addOns = dto.addOns as Prisma.InputJsonValue;

    return this.prisma.dish.create({ data });
  }

  async listDishes(userId: number, outletId: number) {
    await this.ownedOutlet(userId, outletId);
    return this.prisma.dish.findMany({
      where: { outletId },
      orderBy: { id: 'asc' },
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async updateDish(
    userId: number,
    outletId: number,
    dishId: number,
    dto: UpdateDishDto,
  ) {
    await this.ownedOutlet(userId, outletId);
    const dish = await this.prisma.dish.findFirst({
      where: { id: dishId, outletId },
    });
    if (!dish) throw new NotFoundException('Dish not found');
    if (dto.categoryId !== undefined) {
      await this.assertCategoryInOutlet(dto.categoryId, outletId);
    }

    const data: Prisma.DishUncheckedUpdateInput = {};
    if (dto.categoryId !== undefined) data.categoryId = dto.categoryId;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.price !== undefined) data.price = new Prisma.Decimal(dto.price.toFixed(2));
    if (dto.imageUrl !== undefined) data.imageUrl = dto.imageUrl;
    if (dto.isAvailable !== undefined) data.isAvailable = dto.isAvailable;
    if (dto.variants !== undefined) data.variants = dto.variants as Prisma.InputJsonValue;
    if (dto.addOns !== undefined) data.addOns = dto.addOns as Prisma.InputJsonValue;

    return this.prisma.dish.update({
      where: { id: dishId },
      data,
    });
  }

  async removeDish(userId: number, outletId: number, dishId: number) {
    await this.ownedOutlet(userId, outletId);
    const dish = await this.prisma.dish.findFirst({
      where: { id: dishId, outletId },
    });
    if (!dish) throw new NotFoundException('Dish not found');
    await this.prisma.dish.delete({ where: { id: dishId } });
    return { message: 'Dish deleted' };
  }
}