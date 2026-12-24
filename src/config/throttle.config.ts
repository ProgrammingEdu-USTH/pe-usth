import { registerAs } from '@nestjs/config';

export default registerAs('throttle', () => ({
  ipHourLimit: Number(process.env.THROTTLE_IP_HOUR_LIMIT ?? 1000),
  ipDayLimit: Number(process.env.THROTTLE_IP_DAY_LIMIT ?? 10000),

  loginLimit: Number(process.env.THROTTLE_LOGIN_LIMIT ?? 20),
  loginTtlSeconds: Number(process.env.THROTTLE_LOGIN_TTL_SECONDS ?? 60),
  registerLimit: Number(process.env.THROTTLE_REGISTER_LIMIT ?? 10),
  registerTtlSeconds: Number(process.env.THROTTLE_REGISTER_TTL_SECONDS ?? 60),

  disabled: process.env.THROTTLE_DISABLED === 'true',
}));
