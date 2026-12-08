import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { RiderService } from './rider.service';

@Roles(Role.CUSTOMER)
@Controller('customer/orders')
export class RiderController {
  constructor(private readonly rider: RiderService) {}

  @Get(':id/tracking')
  track(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number): Promise<any> {
    return this.rider.track(u.sub, id);
  }
}
