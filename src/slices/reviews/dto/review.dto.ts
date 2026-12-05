import { ReviewTarget } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReviewDto {
  @IsEnum(ReviewTarget)
  targetType!: ReviewTarget;

  @IsOptional()
  @IsInt()
  dishId?: number;

  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  text?: string;
}

export class ReplyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reply!: string;
}