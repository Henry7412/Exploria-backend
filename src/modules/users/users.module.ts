import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { GetMyRouteUseCase } from '@/modules/users/application/useCases/getMyRoute.useCase';
import { ListUsersAdminUseCase } from '@/modules/users/application/useCases/listUsersAdmin.useCase';
import { SaveMyRouteUseCase } from '@/modules/users/application/useCases/saveMyRoute.useCase';
import { UpdateProfileUseCase } from '@/modules/users/application/useCases/updateProfile.useCase';
import { UpdateUserRoleUseCase } from '@/modules/users/application/useCases/updateUserRole.useCase';
import { UpdateUserStatusUseCase } from '@/modules/users/application/useCases/updateUserStatus.useCase';
import { UploadUserPictureUseCase } from '@/modules/users/application/useCases/uploadUserPicture.useCase';
import { USER_PICTURE_STORAGE } from '@/modules/users/domain/ports/userPictureStorage.port';
import { USERS_REPOSITORY } from '@/modules/users/domain/ports/usersRepository.port';
import { BackOfficeUsersController } from '@/modules/users/infrastructure/http/backOfficeUsers.controller';
import { UsersController } from '@/modules/users/infrastructure/http/users.controller';
import { MongoUsersRepository } from '@/modules/users/infrastructure/persistence/mongoUsers.repository';
import { UserSchema } from '@/modules/users/infrastructure/persistence/user.schema';
import { S3UserPictureStorage } from '@/modules/users/infrastructure/storage/s3UserPicture.storage';

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Users', schema: UserSchema }])],
  controllers: [UsersController, BackOfficeUsersController],
  providers: [
    GetMyRouteUseCase,
    SaveMyRouteUseCase,
    UpdateProfileUseCase,
    UploadUserPictureUseCase,
    ListUsersAdminUseCase,
    UpdateUserRoleUseCase,
    UpdateUserStatusUseCase,
    { provide: USERS_REPOSITORY, useClass: MongoUsersRepository },
    { provide: USER_PICTURE_STORAGE, useClass: S3UserPictureStorage },
  ],
  exports: [USERS_REPOSITORY],
})
export class UsersModule {}
