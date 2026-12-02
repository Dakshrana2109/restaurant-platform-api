import { Role } from '@prisma/client';

// What we store inside every access token and refresh token.
export interface JwtPayload {
  sub: number; // user id
  email: string;
  role: Role;
  jti?: string; // random id, makes every refresh token unique
}
