import {
  Body,
  Controller,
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
import { CreateReviewDto, ReplyDto } from './dto/review.dto';
import { ReviewsService } from './reviews.service';

@Roles(Role.CUSTOMER)
@Controller('customer')
export class CustomerReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post('orders/:orderId/reviews')
  create(
    @CurrentUser() u: JwtPayload,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.create(u.sub, orderId, dto);
  }

  @Get('outlets/:outletId/reviews')
  list(@Param('outletId', ParseIntPipe) outletId: number) {
    return this.reviews.listForOutlet(outletId);
  }
}

@Roles(Role.VENDOR)
@Controller('vendor/reviews')
export class VendorReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@CurrentUser() u: JwtPayload) {
    return this.reviews.listForVendor(u.sub);
  }

  @Patch(':id/reply')
  reply(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplyDto,
  ) {
    return this.reviews.reply(u.sub, id, dto.reply);
  }
}