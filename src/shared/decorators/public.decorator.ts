import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Put @Public() on a route that does NOT need login (e.g. login, register).
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
