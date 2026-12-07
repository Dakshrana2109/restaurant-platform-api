import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { BotService } from './bot.service';
import {
  AdminComplaintsController,
  CustomerComplaintsController,
} from './complaints.controller';
import { ComplaintsService } from './complaints.service';

@Module({
  imports: [SettingsModule],
  controllers: [CustomerComplaintsController, AdminComplaintsController],
  providers: [ComplaintsService, BotService],
})
export class ComplaintsModule {}