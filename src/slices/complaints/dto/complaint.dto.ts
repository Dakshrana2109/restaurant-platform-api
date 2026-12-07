import { ComplaintStatus } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const TOPICS = [
  'LATE_ORDER',
  'WRONG_ITEM',
  'PAYMENT_REFUND',
  'FOOD_QUALITY',
  'OTHER',
];

export class BotMessageDto {
  @IsOptional()
  @IsIn(TOPICS)
  topic?: string;

  @IsOptional()
  @IsInt()
  orderId?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  details?: string;
}

export class CreateComplaintDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  subject!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;

  @IsOptional()
  @IsInt()
  orderId?: number;
}

export class MessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  message!: string;
}

export class AssignDto {
  @IsOptional()
  @IsInt()
  assigneeId?: number;
}

export class ListComplaintsDto {
  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus;
}