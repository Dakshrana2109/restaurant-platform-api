import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context
      .switchToHttp()
      .getRequest<{ method: string; user?: { sub: number }; originalUrl?: string; url?: string }>();
    if (req.method === 'GET') return next.handle();
    const actorId = req.user?.sub;
    const path = (req.originalUrl ?? req.url ?? '').split('?')[0];
    return next.handle().pipe(
      tap(() => {
        if (!actorId) return;
        const parts = path.split('/').filter(Boolean);
        const i = parts.indexOf('admin');
        const entity = parts[i + 1] ?? 'admin';
        const idPart = parts[i + 2];
        const entityId = idPart && /^\d+$/.test(idPart) ? Number(idPart) : null;
        const action = (entityId !== null ? parts[i + 3] : parts[i + 2]) ?? req.method.toLowerCase();
        this.prisma.auditLog
          .create({ data: { actorId, action: `${req.method} ${action}`, entity, entityId } })
          .catch(() => undefined);
      }),
    );
  }
}