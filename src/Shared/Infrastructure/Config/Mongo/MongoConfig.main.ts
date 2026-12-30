import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        uri: config.mongo.uri,
        dbName: config.mongo.dbName,
      }),
    }),
  ],
})
export class MongoConfigMain {}
