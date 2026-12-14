import { ExecutionContext } from '@nestjs/common';
import { GoogleCallbackGuard, OAuthErrorRequest } from './oauth-callback.guard';

describe('GoogleCallbackGuard khi máy chủ chưa có khoá OAuth', () => {
  // Không đăng ký GoogleStrategy: đúng trạng thái production ở issue #56.
  it('cho qua kèm lời báo để controller redirect, không ném thành 500', async () => {
    const req = {} as OAuthErrorRequest;
    const context = {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({}),
      }),
    } as unknown as ExecutionContext;

    await expect(new GoogleCallbackGuard().canActivate(context)).resolves.toBe(
      true,
    );
    expect(req.oauthError).toBeDefined();
  });
});
