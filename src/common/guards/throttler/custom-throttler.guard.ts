import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import { THROTTLE_MESSAGE_KEY } from 'src/common/decorators/throttle-message.decorator';

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected generateKey(
    context: ExecutionContext,
    suffix: string,
    name: string,
  ): string {
    const controller = context.getClass().name;
    const route = context.getHandler().name;
    return `${controller}.${route}:${suffix}:${name}`;
  }

  protected getTracker(req: Record<string, any>): Promise<string> {
    const userId = (req.user as { sub?: number } | undefined)?.sub;
    return Promise.resolve(userId ? `user:${userId}` : `ip:${String(req.ip)}`);
  }

  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (
      process.env.THROTTLE_DISABLED === 'true' &&
      process.env.NODE_ENV !== 'production'
    ) {
      return true;
    }
    return super.shouldSkip(context);
  }

  protected async getErrorMessage(
    context: ExecutionContext,
    throttlerLimitDetail: ThrottlerLimitDetail,
  ): Promise<string> {
    const custom = this.reflector.getAllAndOverride<string | undefined>(
      THROTTLE_MESSAGE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (custom) return custom;
    return super.getErrorMessage(context, throttlerLimitDetail);
  }
}
