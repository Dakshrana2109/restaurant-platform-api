import { IsArray, IsBoolean, IsNotEmpty, IsString } from 'class-validator';

export class NoticeDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  body!: string;
}

export class ManagerDto {
  @IsBoolean()
  isManager!: boolean;

  @IsArray()
  @IsString({ each: true })
  permissions!: string[];
}