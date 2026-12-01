import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Gửi thư qua API HTTP của Resend — không thêm thư viện. Chỉ bật khi có đủ RESEND_API_KEY và MAIL_FROM; thiếu thì
 * "Quên mật khẩu" ẩn ở frontend (GET /api/auth/providers) và route trả 503. Không ghi địa chỉ người nhận ra log.
 */
@Injectable()
export class MailService {
  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return Boolean(
      this.config.get<string>('RESEND_API_KEY') &&
      this.config.get<string>('MAIL_FROM'),
    );
  }

  async send(to: string, subject: string, text: string): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.get<string>('RESEND_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.config.get<string>('MAIL_FROM'),
        to: [to],
        subject,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend trả mã ${res.status}`);
  }
}
