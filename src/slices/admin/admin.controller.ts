import { Controller, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../shared/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { ListVendorsDto } from './dto/list-vendors.dto';

// Every door in this file is for admins only.
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
    constructor(private readonly admin: AdminService) { }

    @Get('vendors')
    listVendors(@Query() query: ListVendorsDto) {
        return this.admin.listVendors(query.status);
    }

    @Patch('vendors/:id/approve')
    approveVendor(@Param('id', ParseIntPipe) id: number) {
        return this.admin.approveVendor(id);
    }
}