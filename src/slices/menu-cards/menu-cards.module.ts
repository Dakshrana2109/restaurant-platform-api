import { Module } from '@nestjs/common';
import { MenuCardsController } from './menu-cards.controller';
import { MenuCardsService } from './menu-cards.service';

@Module({
  controllers: [MenuCardsController],
  providers: [MenuCardsService],
})
export class MenuCardsModule {}