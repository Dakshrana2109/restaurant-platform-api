import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  CartStatus,
  Offer,
  OfferType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { AddItemDto, UpdateItemDto } from './dto/cart.dto';

const r2 = (n: number) => Math.round(n * 100) / 100;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

type CartFull = Prisma.CartGetPayload<{
  include: {
    items: { include: { dish: true } };
    appliedOffer: true;
    outlet: { select: { id: true; name: true } };
  };
}>;

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  private async ownCart(customerId: number, id: number) {
    const cart = await this.prisma.cart.findFirst({
      where: { id, customerId, status: CartStatus.ACTIVE },
    });
    if (!cart) throw new NotFoundException('Cart not found');
    return cart;
  }

  // BR-06: returns a reason if the offer cannot be used, otherwise null.
  private offerProblem(o: Offer, outletId: number, subtotal: number) {
    const now = new Date();
    if (o.approvalStatus !== ApprovalStatus.APPROVED || !o.isActive) {
      return 'This offer is not active';
    }
    if (o.validFrom > now || o.validTo < now) {
      return 'This offer has expired or has not started';
    }
    if (o.outletId !== null && o.outletId !== outletId) {
      return 'This offer is for another outlet';
    }
    if (subtotal < Number(o.minOrder)) {
      return 'Cart total is below the minimum order of ' + Number(o.minOrder);
    }
    return null;
  }

  private price(cart: CartFull, deliveryFee: number) {
    const lines = cart.items.map((it) => {
      const chosen = list(it.addOns) as string[];
      const offered = list(it.dish.addOns) as { name: string; price: number }[];
      const extra = offered
        .filter((a) => chosen.includes(a.name))
        .reduce((s, a) => s + Number(a.price), 0);
      const variants = list(it.dish.variants) as { name: string; price: number }[];
      const chosenVariant = variants.find(v => v.name === (it as any).variant);
      const basePrice = chosenVariant ? Number(chosenVariant.price) : Number(it.dish.price);
      const unitPrice = r2(basePrice + extra);
      return {
        itemId: it.id,
        dishId: it.dishId,
        name: it.dish.name,
        variant: (it as any).variant,
        quantity: it.quantity,
        addOns: chosen,
        unitPrice,
        lineTotal: r2(unitPrice * it.quantity),
        available: it.dish.isAvailable,
      };
    });
    const subtotal = r2(lines.reduce((s, l) => s + l.lineTotal, 0));

    let discount = 0;
    let offerMessage: string | null = null;
    const o = cart.appliedOffer;
    if (o) {
      const problem = this.offerProblem(o, cart.outletId, subtotal);
      if (problem) {
        offerMessage = problem;
      } else if (o.type === OfferType.PERCENTAGE) {
        discount = (subtotal * Number(o.value)) / 100;
      } else if (o.type === OfferType.FLAT) {
        discount = Number(o.value);
      } else {
        // Buy one get one: every second unit is free.
        discount = lines.reduce(
          (s, l) => s + Math.floor(l.quantity / 2) * l.unitPrice,
          0,
        );
      }
      discount = r2(Math.min(discount, subtotal));
    }
    // The delivery fee comes from the platform settings (ADM-06).
    return {
      id: cart.id,
      outletId: cart.outletId,
      outlet: cart.outlet,
      offerCode: o ? o.code : null,
      offerMessage,
      items: lines,
      subtotal,
      discount,
      deliveryFee,
      total: r2(subtotal - discount + deliveryFee),
    };
  }

  async view(customerId: number, id: number) {
    const cart = await this.prisma.cart.findFirst({
      where: { id, customerId, status: CartStatus.ACTIVE },
      include: {
        items: { include: { dish: true }, orderBy: { id: 'asc' } },
        appliedOffer: true,
        outlet: { select: { id: true, name: true } },
      },
    });
    if (!cart) throw new NotFoundException('Cart not found');
    return this.price(cart, (await this.settings.all()).deliveryFee);
  }

  // BR-02: one active cart per outlet; opening again returns the same cart.
  async open(customerId: number, outletId: number) {
    const outlet = await this.prisma.outlet.findFirst({
      where: {
        id: outletId,
        isActive: true,
        approvalStatus: ApprovalStatus.APPROVED,
      },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
    const existing = await this.prisma.cart.findFirst({
      where: { customerId, outletId, status: CartStatus.ACTIVE },
    });
    const cart =
      existing ??
      (await this.prisma.cart.create({ data: { customerId, outletId } }));
    return this.view(customerId, cart.id);
  }

  // CUS-05: all active carts of this customer.
  async listAll(customerId: number) {
    const carts = await this.prisma.cart.findMany({
      where: { customerId, status: CartStatus.ACTIVE },
      select: { id: true },
      orderBy: { updatedAt: 'desc' },
    });
    return Promise.all(carts.map((c) => this.view(customerId, c.id)));
  }

  async addItem(customerId: number, cartId: number, dto: AddItemDto) {
    const cart = await this.ownCart(customerId, cartId);
    const dish = await this.prisma.dish.findFirst({
      where: { id: dto.dishId, outletId: cart.outletId, isAvailable: true },
    });
    if (!dish) throw new NotFoundException('Dish not available at this outlet');
    const selectedVariant = dto.variant || null;
    const variants = list(dish.variants) as { name: string }[];

    if (
      selectedVariant &&
      !variants.some((v) => v.name === selectedVariant)
    ) {
      throw new BadRequestException('Unknown variant for this dish');
    }

    const wanted = [...(dto.addOns ?? [])].sort();
    const known = (list(dish.addOns) as { name: string }[]).map(
      (a) => a.name,
    );

    if (wanted.some((n) => !known.includes(n))) {
      throw new BadRequestException('Unknown add-on for this dish');
    }

    const same = await this.prisma.cartItem.findMany({
      where: { cartId, dishId: dish.id },
    });

    const match = same.find(
      (i) =>
        (i.variant ?? null) === selectedVariant &&
        JSON.stringify((list(i.addOns) as string[]).slice().sort()) ===
          JSON.stringify(wanted),
    );

    if (match) {
      await this.prisma.cartItem.update({
        where: { id: match.id },
        data: { quantity: { increment: dto.quantity } },
      });
    } else {
      await this.prisma.cartItem.create({
        data: { cartId, dishId: dish.id, quantity: dto.quantity, variant: selectedVariant, addOns: wanted },
      });
    }
    return this.view(customerId, cartId);
  }

  async updateItem(
    customerId: number,
    cartId: number,
    itemId: number,
    dto: UpdateItemDto,
  ) {
    await this.ownCart(customerId, cartId);

    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
    });

    if (!item) throw new NotFoundException('Cart item not found');

    const dish = await this.prisma.dish.findUnique({
      where: { id: item.dishId },
    });

    if (!dish) throw new NotFoundException('Dish not found');

    const data: Prisma.CartItemUpdateInput = {};

    if (dto.quantity !== undefined) {
      data.quantity = dto.quantity;
    }

    if (Object.prototype.hasOwnProperty.call(dto, 'variant')) {
      const selectedVariant = dto.variant || null;
      const variants = list(dish.variants) as { name: string }[];

      if (
        selectedVariant &&
        !variants.some((v) => v.name === selectedVariant)
      ) {
        throw new BadRequestException('Unknown variant for this dish');
      }

      data.variant = selectedVariant;
    }

    if (Object.prototype.hasOwnProperty.call(dto, 'addOns')) {
      const wanted = [...(dto.addOns ?? [])].sort();
      const known = (list(dish.addOns) as { name: string }[]).map(
        (a) => a.name,
      );

      if (wanted.some((name) => !known.includes(name))) {
        throw new BadRequestException('Unknown add-on for this dish');
      }

      data.addOns = wanted as Prisma.InputJsonValue;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No item updates provided');
    }

    await this.prisma.cartItem.update({
      where: { id: itemId },
      data,
    });

    return this.view(customerId, cartId);
  }

  async removeItem(customerId: number, cartId: number, itemId: number) {
    await this.ownCart(customerId, cartId);
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
    });
    if (!item) throw new NotFoundException('Cart item not found');
    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.view(customerId, cartId);
  }

  async clear(customerId: number, cartId: number) {
    await this.ownCart(customerId, cartId);
    await this.prisma.cartItem.deleteMany({ where: { cartId } });
    await this.prisma.cart.update({
      where: { id: cartId },
      data: { appliedOfferId: null },
    });
    return this.view(customerId, cartId);
  }

  // CUS-07: apply an offer code and show the discount before checkout.
  async applyOffer(customerId: number, cartId: number, code: string) {
    const current = await this.view(customerId, cartId);
    const offer = await this.prisma.offer.findUnique({
      where: { code: code.toUpperCase() },
    });
    if (!offer) throw new BadRequestException('Offer code not found');
    const problem = this.offerProblem(offer, current.outletId, current.subtotal);
    if (problem) throw new BadRequestException(problem);
    await this.prisma.cart.update({
      where: { id: cartId },
      data: { appliedOfferId: offer.id },
    });
    return this.view(customerId, cartId);
  }

  async removeOffer(customerId: number, cartId: number) {
    await this.ownCart(customerId, cartId);
    await this.prisma.cart.update({
      where: { id: cartId },
      data: { appliedOfferId: null },
    });
    return this.view(customerId, cartId);
  }
}





