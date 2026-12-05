import { IsDateString } from 'class-validator';

export class CreateBatchDto {
  @IsDateString()
  periodStart!: string;

  @IsDateString()
  periodEnd!: string;
}
