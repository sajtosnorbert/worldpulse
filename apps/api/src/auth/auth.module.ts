import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { OptionalAuthGuard, StrictAuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, OptionalAuthGuard, StrictAuthGuard],
  exports: [AuthService, OptionalAuthGuard, StrictAuthGuard],
})
export class AuthModule {}
