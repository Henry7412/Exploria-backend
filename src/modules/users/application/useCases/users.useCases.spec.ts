import { UpdateProfileUseCase } from '@/modules/users/application/useCases/updateProfile.useCase';
import { UploadUserPictureUseCase } from '@/modules/users/application/useCases/uploadUserPicture.useCase';
import {
  AssignUserPlanInput,
  CreateUserInput,
  UpdateUserChatPreferencesInput,
  UpdateUserProfileInput,
  UserEntity,
} from '@/modules/users/domain/entities/user.entity';
import {
  UploadedPicture,
  UploadFileInput,
  UserPictureStoragePort,
} from '@/modules/users/domain/ports/userPictureStorage.port';
import { UsersRepositoryPort } from '@/modules/users/domain/ports/usersRepository.port';

class InMemoryUsersRepository implements UsersRepositoryPort {
  lastUpdate: { userId: string; data: UpdateUserProfileInput } | null = null;

  findActiveById(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  findByEmailOrPhone(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  existsByEmailOrPhone(): Promise<boolean> {
    return Promise.resolve(false);
  }
  create(input: CreateUserInput): Promise<UserEntity> {
    return Promise.resolve(
      UserEntity.restore({
        id: 'u1',
        names: input.names,
        lastNames: input.lastNames,
        zipCode: '+51',
        phoneNumber: input.phoneNumber ?? null,
        email: input.email ?? null,
        password: input.password,
        picture: null,
        dateOfBirth: null,
        nationalityId: null,
        planId: null,
        subscriptionId: null,
        interest: [],
        jobTitle: null,
        hobbies: null,
        languages: [],
        aboutMe: null,
        funFact: null,
        favoriteFoods: null,
        medicalConsiderations: null,
        voiceTones: [],
        perspectives: [],
        active: true,
        createdAt: new Date(),
        updatedAt: null,
      }),
    );
  }
  updateProfile(userId: string, data: UpdateUserProfileInput): Promise<void> {
    this.lastUpdate = { userId, data };
    return Promise.resolve();
  }
  updatePassword(): Promise<void> {
    return Promise.resolve();
  }
  assignPlan(_userId: string, _input: AssignUserPlanInput): Promise<void> {
    void _userId;
    void _input;
    return Promise.resolve();
  }
  updateChatPreferences(
    _userId: string,
    _prefs: UpdateUserChatPreferencesInput,
  ): Promise<boolean> {
    void _userId;
    void _prefs;
    return Promise.resolve(true);
  }
}

class FakePictureStorage implements UserPictureStoragePort {
  uploadUserPicture(
    userId: string,
    file: UploadFileInput,
  ): Promise<UploadedPicture | null> {
    if (!file.mimetype.startsWith('image/')) return Promise.resolve(null);
    const key = `user/${userId}/picture/test.png`;
    return Promise.resolve({
      fullPathPicture: `https://cdn.example/${key}`,
      pathPicture: key,
    });
  }
}

describe('users use cases', () => {
  it('actualiza el perfil del usuario mediante el puerto', async () => {
    const repo = new InMemoryUsersRepository();
    const useCase = new UpdateProfileUseCase(repo);

    await useCase.execute('u1', { names: 'Carlos', jobTitle: 'Dev' });

    expect(repo.lastUpdate).toEqual({
      userId: 'u1',
      data: { names: 'Carlos', jobTitle: 'Dev' },
    });
  });

  it('sube la foto de perfil usando el puerto de storage', async () => {
    const useCase = new UploadUserPictureUseCase(new FakePictureStorage());
    const result = await useCase.execute('u1', {
      buffer: Buffer.from('img'),
      mimetype: 'image/png',
      size: 100,
    });

    expect(result).toEqual({
      fullPathPicture: 'https://cdn.example/user/u1/picture/test.png',
      pathPicture: 'user/u1/picture/test.png',
    });
  });
});
