import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { NotificationEntity } from '@/modules/notifications/domain/entities/notification.entity';
import { NotificationsRepositoryPort } from '@/modules/notifications/domain/ports/notificationsRepository.port';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';

class InMemoryNotificationsRepository implements NotificationsRepositoryPort {
  readonly saved: NotificationEntity[] = [];

  saveMany(notifications: NotificationEntity[]): Promise<void> {
    this.saved.push(...notifications);
    return Promise.resolve();
  }
}

describe('notifications use cases', () => {
  it('crea notificaciones no leídas y visibles por defecto', async () => {
    const repo = new InMemoryNotificationsRepository();
    const useCase = new CreateNotificationsUseCase(repo);

    await useCase.execute([
      {
        type: NotificationTypesEnum.CONFIRMED_CREDIT_PURCHASE,
        userId: 'user-1',
        message: 'Se te han acreditado 50 créditos en tu cuenta.',
      },
    ]);

    expect(repo.saved).toHaveLength(1);
    const props = repo.saved[0].toProps();
    expect(props.read).toBe(false);
    expect(props.visible).toBe(true);
    expect(props.userId).toBe('user-1');
    expect(props.message).toContain('50 créditos');
  });

  it('no persiste nada si la lista está vacía', async () => {
    const repo = new InMemoryNotificationsRepository();
    const spy = jest.spyOn(repo, 'saveMany');

    await new CreateNotificationsUseCase(repo).execute([]);

    expect(spy).not.toHaveBeenCalled();
  });
});
