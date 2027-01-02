import { GetMyRouteUseCase } from '@/modules/users/application/useCases/getMyRoute.useCase';
import { ListUsersAdminUseCase } from '@/modules/users/application/useCases/listUsersAdmin.useCase';
import { SaveMyRouteUseCase } from '@/modules/users/application/useCases/saveMyRoute.useCase';
import { UpdateProfileUseCase } from '@/modules/users/application/useCases/updateProfile.useCase';
import { UpdateUserRoleUseCase } from '@/modules/users/application/useCases/updateUserRole.useCase';
import { UpdateUserStatusUseCase } from '@/modules/users/application/useCases/updateUserStatus.useCase';
import { UploadUserPictureUseCase } from '@/modules/users/application/useCases/uploadUserPicture.useCase';
import { SavedRouteItemRecord } from '@/modules/users/domain/entities/savedRoute.types';
import {
  AssignUserPlanInput,
  CreateUserInput,
  UpdateUserChatPreferencesInput,
  UpdateUserProfileInput,
  UserEntity,
} from '@/modules/users/domain/entities/user.entity';
import {
  UserAdminValidationError,
  UserNotFoundError,
} from '@/modules/users/domain/errors/users.errors';
import {
  UploadedPicture,
  UploadFileInput,
  UserPictureStoragePort,
} from '@/modules/users/domain/ports/userPictureStorage.port';
import {
  AdminUserRowView,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

class InMemoryUsersRepository implements UsersRepositoryPort {
  lastUpdate: { userId: string; data: UpdateUserProfileInput } | null = null;
  lastRoleUpdate: { userId: string; role: UserRoleEnum } | null = null;
  lastActiveUpdate: { userId: string; active: boolean } | null = null;
  rows: AdminUserRowView[] = [];
  routesByUser = new Map<string, SavedRouteItemRecord[]>();

  findActiveById(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  findByIdentifier(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  findByEmailOrPhone(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  existsByUsername(): Promise<boolean> {
    return Promise.resolve(false);
  }
  existsByEmail(): Promise<boolean> {
    return Promise.resolve(false);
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
  listPaginatedForAdmin(): Promise<{
    items: AdminUserRowView[];
    total: number;
  }> {
    return Promise.resolve({ items: this.rows, total: this.rows.length });
  }
  updateRole(userId: string, role: UserRoleEnum): Promise<boolean> {
    if (userId === 'missing') return Promise.resolve(false);
    this.lastRoleUpdate = { userId, role };
    return Promise.resolve(true);
  }
  updateActive(userId: string, active: boolean): Promise<boolean> {
    if (userId === 'missing') return Promise.resolve(false);
    this.lastActiveUpdate = { userId, active };
    return Promise.resolve(true);
  }
  getSavedRoute(userId: string): Promise<SavedRouteItemRecord[]> {
    return Promise.resolve(this.routesByUser.get(userId) ?? []);
  }
  replaceSavedRoute(
    userId: string,
    items: SavedRouteItemRecord[],
  ): Promise<SavedRouteItemRecord[] | null> {
    if (userId === 'missing') return Promise.resolve(null);
    this.routesByUser.set(userId, items);
    return Promise.resolve(items);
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

  it('lista usuarios para admin y protege contra auto-degradación o auto-desactivación', async () => {
    const repo = new InMemoryUsersRepository();
    repo.rows = [
      {
        _id: 'u1',
        username: 'henryvillegas2000',
        names: 'Henry',
        lastNames: 'Torres',
        email: 'henry@test.com',
        phoneNumber: null,
        role: UserRoleEnum.ADMIN,
        active: true,
        availableCredits: 0,
        pendingCredits: 0,
        createdAt: new Date(),
      },
    ];

    const listUseCase = new ListUsersAdminUseCase(repo);
    const listed = await listUseCase.execute({ page: 1, pageSize: 10 });
    expect(listed.items).toHaveLength(1);
    expect(listed.pagination.total).toBe(1);

    const roleUseCase = new UpdateUserRoleUseCase(repo);
    await expect(
      roleUseCase.execute('u1', UserRoleEnum.USER, 'u1'),
    ).rejects.toBeInstanceOf(UserAdminValidationError);
    await expect(
      roleUseCase.execute('missing', UserRoleEnum.ADMIN, 'u1'),
    ).rejects.toBeInstanceOf(UserNotFoundError);
    await roleUseCase.execute('u2', UserRoleEnum.ADMIN, 'u1');
    expect(repo.lastRoleUpdate).toEqual({
      userId: 'u2',
      role: UserRoleEnum.ADMIN,
    });

    const statusUseCase = new UpdateUserStatusUseCase(repo);
    await expect(
      statusUseCase.execute('u1', false, 'u1'),
    ).rejects.toBeInstanceOf(UserAdminValidationError);
    await statusUseCase.execute('u2', false, 'u1');
    expect(repo.lastActiveUpdate).toEqual({ userId: 'u2', active: false });
  });

  it('guarda y aísla Mi Ruta por usuario sin mezclar datos entre cuentas', async () => {
    const repo = new InMemoryUsersRepository();
    const getRoute = new GetMyRouteUseCase(repo);
    const saveRoute = new SaveMyRouteUseCase(repo);

    const stopA: SavedRouteItemRecord = {
      id: 'destination:huaca-pucllana',
      slug: 'huaca-pucllana',
      kind: 'destination',
      title: 'Huaca Pucllana',
      subtitle: 'Pirámide preinca',
      meta: 'Miraflores',
      image: '/assets/Destinos/Huaca.jpg',
      prompt: 'Cuéntame sobre Huaca Pucllana',
      addedAt: 1000,
    };

    // Guarda duplicado y verifica deduplicación
    const saved = await saveRoute.execute('user-a', [stopA, stopA]);
    expect(saved.items).toHaveLength(1);

    // Usuario A ve su ruta; Usuario B ve lista vacía
    expect((await getRoute.execute('user-a')).items).toHaveLength(1);
    expect((await getRoute.execute('user-b')).items).toHaveLength(0);

    // Usuario inexistente lanza UserNotFoundError
    await expect(saveRoute.execute('missing', [stopA])).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
  });
});
