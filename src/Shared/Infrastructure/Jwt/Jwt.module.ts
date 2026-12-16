import { Module } from '@nestjs/common';
import { JwtModule as jwtModule } from '@nestjs/jwt';

import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

const jwtRegister = jwtModule.registerAsync({
  imports: [],
  inject: [AppConfigService],
  useFactory: (config: AppConfigService) => ({
    secret: config.jwt.secret,
    signOptions: { expiresIn: config.jwt.expiresIn },
  }),
});

@Module({
  imports: [jwtRegister],
  exports: [jwtRegister],
})
export class JwtModule {}
