import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource, TransactionStartEvent, EntitySubscriberInterface } from 'typeorm';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
export type Actor = { id: string; role: string; roles?: string[]; permissions: string[] };
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export function requirePermission(a: Actor, p: string) {
  if (!a.permissions.includes('*') && !a.permissions.includes(p)) throw new ForbiddenException(p);
}
const context = new AsyncLocalStorage<Actor>();
@Injectable()
export class Access implements CanActivate, EntitySubscriberInterface {
  constructor(
    private db: DataSource,
    private reflector: Reflector,
  ) {
    db.subscribers.push(this);
  }
  async afterTransactionStart(e: TransactionStartEvent) {
    const actor = context.getStore();
    if (actor)
      await e.queryRunner.query("select set_config('app.actor',$1,true)", [JSON.stringify(actor)]);
  }
  async canActivate(c: ExecutionContext) {
    const req = c.switchToHttp().getRequest();
    if (c.getClass().name === 'HealthController') return true;
    const permission = this.reflector.get<string>('permission', c.getHandler());
    const key = req.headers.authorization?.match(/^Bearer ([a-zA-Z0-9_-]{32,128})$/)?.[1];
    const admin = process.env.KUREBAN_ADMIN_TOKEN;
    let actor: Actor;
    if (!key) throw new UnauthorizedException();
    else if (admin && timingSafeEqual(Buffer.from(digest(admin)), Buffer.from(digest(key))))
      actor = { id: 'bootstrap', role: 'SYSTEM_ADMIN', permissions: ['*'] };
    else {
      [actor] = await this.db.query(
        `select u.id,u.role,array(select name from op_roles r where r.name=u.role or exists(select from additional_roles a where a.user_id=u.id and a.role=r.name)) roles,
 array(select distinct unnest(r.permissions) from op_roles r where r.name=u.role or exists(select from additional_roles a where a.user_id=u.id and a.role=r.name)) permissions from op_users u where active and digest=$1 and (expires_at is null or expires_at>now())`,
        [digest(key)],
      );
      if (!actor) throw new UnauthorizedException();
    }
    requirePermission(
      actor,
      permission ??
        (req.method === 'GET'
          ? 'catalog.read'
          : c.getClass().name === 'BatchInventoryController'
            ? 'inventory.manage'
            : 'catalog.manage'),
    );
    if (
      ['BatchesController', 'MaterialBatchesController'].includes(c.getClass().name) &&
      req.body?.status !== undefined
    )
      requirePermission(actor, 'batch.approve');
    req.actor = actor;
    context.enterWith(actor);
    return true;
  }
}
