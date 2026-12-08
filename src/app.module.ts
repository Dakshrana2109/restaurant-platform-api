import { Module } from '@nestjs/common';
import * as Joi from 'joi';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './shared/prisma/prisma.module';
import { AuthModule } from './slices/auth/auth.module';
import { AdminModule } from './slices/admin/admin.module';
import { OutletModule } from './slices/outlet/outlet.module';
import { MenuModule } from './slices/menu/menu.module';
import { OffersModule } from './slices/offers/offers.module';
import { CatalogModule } from './slices/catalog/catalog.module';
import { CartModule } from './slices/cart/cart.module';
import { OrdersModule } from './slices/orders/orders.module';
import { ReviewsModule } from './slices/reviews/reviews.module';
import { MenuCardsModule } from './slices/menu-cards/menu-cards.module';
import { ProfileModule } from './slices/profile/profile.module';
import { SettingsModule } from './slices/settings/settings.module';
import { ComplaintsModule } from './slices/complaints/complaints.module';
import { PayrollModule } from './slices/payroll/payroll.module';
import { RealtimeModule } from './realtime/realtime.module';

import { HealthModule } from './slices/health/health.module';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    HealthModule,
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        DATABASE_URL: Joi.string().required(),
        JWT_ACCESS_SECRET: Joi.string().required(),
        JWT_REFRESH_SECRET: Joi.string().required(),
        PORT: Joi.number().optional(),
      }),
    }),
    // Default limit for the whole API: 100 requests per minute per person.
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    PrismaModule,
    AuthModule,
    AdminModule,
    OutletModule,
    MenuModule,
    OffersModule,
    CatalogModule,
    CartModule,
    OrdersModule,
    ReviewsModule,
    MenuCardsModule,
    ProfileModule,
    SettingsModule,
    ComplaintsModule,
    PayrollModule,
    RealtimeModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Rate limiting guard, active on every route.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule { }



