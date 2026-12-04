import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../shared/decorators/roles.decorator';
import { CatalogService } from './catalog.service';
import { BrowseOutletsDto } from './dto/browse.dto';

@Roles(Role.CUSTOMER)
@Controller('customer/outlets')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  browse(@Query() q: BrowseOutletsDto) {
    return this.catalog.browse(q);
  }

  @Get(':id/menu')
  menu(@Param('id', ParseIntPipe) id: number) {
    return this.catalog.menu(id);
  }
}