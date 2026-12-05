import { Module } from '@nestjs/common';
import {
  CustomerReviewsController,
  VendorReviewsController,
} from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  controllers: [CustomerReviewsController, VendorReviewsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}