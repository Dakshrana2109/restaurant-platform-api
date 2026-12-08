import { Body, Controller, Delete, Get } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { AccountService } from './account.service';
import { DeleteAccountDto } from './dto/account.dto';

// Any logged-in user can export or delete their own data.
@Controller('profile')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get('export')
  exportData(@CurrentUser() u: JwtPayload) {
    return this.account.exportData(u.sub);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Delete()
  deleteAccount(@CurrentUser() u: JwtPayload, @Body() dto: DeleteAccountDto) {
    return this.account.deleteAccount(u.sub, dto.password);
  }
}