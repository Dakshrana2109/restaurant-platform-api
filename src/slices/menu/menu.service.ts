import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateCardDto } from './dto/card.dto';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateDishDto, OptionDto, UpdateDishDto } from './dto/dish.dto';

const options = (list?: OptionDto[]) =>
  list?.map((o) => ({ name: o.name, price: o.price }));

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  // The outlet must belong to the logged-in vendor.
  private async ownOutlet(userId: number, outletId: number) {
    const outlet = await this.prisma.outlet.findFirst({
      where: { id: outletId, vendor: { userId } },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
  }

  private async ownCategory(outletId: number, categoryId: number) {
    const category = await this.prisma.menuCategory.findFirst({
      where: { id: categoryId, outletId },
    });
    if (!category) throw new NotFoundException('Category not found');
  }

  private async ownDish(outletId: number, id: number) {
    const dish = await this.prisma.dish.findFirst({ where: { id, outletId } });
    if (!dish) throw new NotFoundException('Dish not found');
  }

  // ---------- categories ----------
  async createCategory(userId: number, outletId: number, dto: CreateCategoryDto) {
    await this.ownOutlet(userId, outletId);
    return this.prisma.menuCategory.create({ data: { ...dto, outletId } });
  }

  async listCategories(userId: number, outletId: number) {
    await this.ownOutlet(userId, outletId);
    return this.prisma.menuCategory.findMany({
      where: { outletId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async updateCategory(
    userId: number,
    outletId: number,
    id: number,
    dto: UpdateCategoryDto,
  ) {
    await this.ownOutlet(userId, outletId);
    await this.ownCategory(outletId, id);
    return this.prisma.menuCategory.update({ where: { id }, data: { ...dto } });
  }

  async deleteCategory(userId: number, outletId: number, id: number) {
    await this.ownOutlet(userId, outletId);
    await this.ownCategory(outletId, id);
    await this.prisma.menuCategory.delete({ where: { id } });
    return { message: 'Category deleted' };
  }

  // ---------- dishes ----------
  async createDish(userId: number, outletId: number, dto: CreateDishDto) {
    await this.ownOutlet(userId, outletId);
    await this.ownCategory(outletId, dto.categoryId);
    return this.prisma.dish.create({
      data: {
        outletId,
        categoryId: dto.categoryId,
        name: dto.name,
        description: dto.description,
        price: dto.price,
        imageUrl: dto.imageUrl,
        isAvailable: dto.isAvailable,
        variants: options(dto.variants),
        addOns: options(dto.addOns),
      },
    });
  }

  async listDishes(userId: number, outletId: number) {
    await this.ownOutlet(userId, outletId);
    return this.prisma.dish.findMany({
      where: { outletId },
      orderBy: { id: 'asc' },
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async updateDish(
    userId: number,
    outletId: number,
    id: number,
    dto: UpdateDishDto,
  ) {
    await this.ownOutlet(userId, outletId);
    await this.ownDish(outletId, id);
    if (dto.categoryId !== undefined) {
      await this.ownCategory(outletId, dto.categoryId);
    }
    return this.prisma.dish.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        price: dto.price,
        categoryId: dto.categoryId,
        imageUrl: dto.imageUrl,
        isAvailable: dto.isAvailable,
        variants: options(dto.variants),
        addOns: options(dto.addOns),
      },
    });
  }

  async deleteDish(userId: number, outletId: number, id: number) {
    await this.ownOutlet(userId, outletId);
    await this.ownDish(outletId, id);
    await this.prisma.dish.delete({ where: { id } });
    return { message: 'Dish deleted' };
  }

  // ---------- menu cards ----------
  async createCard(userId: number, outletId: number, dto: CreateCardDto) {
    await this.ownOutlet(userId, outletId);
    const cats = dto.categoryIds?.length
      ? await this.prisma.menuCategory.findMany({
          where: { id: { in: dto.categoryIds }, outletId },
          select: { id: true },
        })
      : [];
    return this.prisma.menuCard.create({
      data: {
        outletId,
        name: dto.name,
        activeFrom: dto.activeFrom ? new Date(dto.activeFrom) : undefined,
        activeTo: dto.activeTo ? new Date(dto.activeTo) : undefined,
        categories: { connect: cats },
      },
      include: { categories: { select: { id: true, name: true } } },
    });
  }

  async listCards(userId: number, outletId: number) {
    await this.ownOutlet(userId, outletId);
    return this.prisma.menuCard.findMany({
      where: { outletId },
      include: { categories: { select: { id: true, name: true } } },
    });
  }

  async deleteCard(userId: number, outletId: number, id: number) {
    await this.ownOutlet(userId, outletId);
    const card = await this.prisma.menuCard.findFirst({
      where: { id, outletId },
    });
    if (!card) throw new NotFoundException('Menu card not found');
    await this.prisma.menuCard.delete({ where: { id } });
    return { message: 'Menu card deleted' };
  }
}