import { Module } from '@nestjs/common';
import { FixedWindowThrottlerStorage } from './fixed-window-throttler.storage';

@Module({
  providers: [FixedWindowThrottlerStorage],
  exports: [FixedWindowThrottlerStorage],
})
export class ThrottlerStorageModule {}
