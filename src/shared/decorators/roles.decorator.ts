import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';

// Put @Roles(Role.ADMIN) on a route that only certain roles may use.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
