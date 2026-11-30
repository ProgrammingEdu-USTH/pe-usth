import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { ChatbotService } from './chatbot.service';

const config = {
  apiKey: 'test-key',
  model: 'm',
  baseUrl: 'http://localhost/models',
  systemPrompt: 's',
  timeoutMs: 1000,
  maxChars: 100,
  hourLimit: 60,
  dailyLimit: 2,
};

describe('ChatbotService: trần chi phí mỗi ngày', () => {
  let calls: jest.SpyInstance;

  beforeEach(() => {
    calls = jest.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'ok' }] } }],
          }),
        ),
      ),
    );
  });
  afterEach(() => {
    calls.mockRestore();
    jest.useRealTimers();
  });

  it('hết lượt trong ngày thì từ chối và KHÔNG gọi Google nữa', async () => {
    const service = new ChatbotService(config);
    await service.chat({ message: 'a' });
    await service.chat({ message: 'b' });
    await expect(service.chat({ message: 'c' })).rejects.toThrow(HttpException);
    expect(calls).toHaveBeenCalledTimes(2);
  });

  it('sang ngày mới thì đếm lại', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-26T23:00:00Z') });
    const service = new ChatbotService(config);
    await service.chat({ message: 'a' });
    await service.chat({ message: 'b' });
    jest.setSystemTime(new Date('2026-11-27T00:01:00Z'));
    await service.chat({ message: 'c' });
    expect(calls).toHaveBeenCalledTimes(3);
  });

  it('chưa cấu hình khoá thì không tính lượt', async () => {
    const service = new ChatbotService({ ...config, apiKey: '' });
    await expect(service.chat({ message: 'a' })).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(calls).not.toHaveBeenCalled();
  });
});
