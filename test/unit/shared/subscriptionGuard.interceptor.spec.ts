import { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';

import { ChatRepositoryPort } from '@/modules/chatbot/domain/ports/chatRepository.port';
import { CreditsRepositoryPort } from '@/modules/credits/domain/ports/creditsRepository.port';
import { UsersRepositoryPort } from '@/modules/users/domain/ports/usersRepository.port';
import { SystemMessageEnum } from '@/Shared/Infrastructure/Common/Enum/SystemMessage.enum';
import { SubscriptionGuardInterceptor } from '@/Shared/Infrastructure/Interceptor/GeminiInterceptor/SubscriptionGuardInterceptor';

function makeContext(req: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('SubscriptionGuardInterceptor', () => {
  it('bloquea invitados que alcanzaron 3 preguntas gratis usando el contador por deviceId', async () => {
    const saveMessage = jest.fn().mockResolvedValue({
      id: 'm_sys',
      role: 'system',
      value: SystemMessageEnum.FREE_QUESTIONS_EXCEEDED.toString(),
      createdAt: new Date(),
    });
    const countGuestUserMessagesByDevice = jest.fn().mockResolvedValue(3);

    const interceptor = new SubscriptionGuardInterceptor(
      {
        countUserMessages: jest.fn().mockResolvedValue(0),
        countGuestUserMessagesByDevice,
        saveMessage,
      } as unknown as ChatRepositoryPort,
      {} as UsersRepositoryPort,
      {} as CreditsRepositoryPort,
    );

    const nextHandle = jest.fn().mockReturnValue(of({ ok: true }));
    const next: CallHandler = { handle: nextHandle };

    const obs = await interceptor.intercept(
      makeContext({
        params: { chatId: 'chat1' },
        body: { deviceId: 'dev_guest_1' },
        user: null,
      }),
      next,
    );
    const result = await lastValueFrom(obs);

    expect(countGuestUserMessagesByDevice).toHaveBeenCalledWith('dev_guest_1');
    expect(nextHandle).not.toHaveBeenCalled();
    expect(result.value).toBe(
      SystemMessageEnum.FREE_QUESTIONS_EXCEEDED.toString(),
    );
  });

  it('bloquea usuarios autenticados sin créditos disponibles', async () => {
    const saveMessage = jest.fn().mockResolvedValue({
      id: 'm_sold',
      role: 'system',
      value: SystemMessageEnum.CREDITS_SOLD_OUT.toString(),
      createdAt: new Date(),
    });

    const interceptor = new SubscriptionGuardInterceptor(
      { saveMessage } as unknown as ChatRepositoryPort,
      {
        findActiveById: jest.fn().mockResolvedValue({ id: 'u1' }),
      } as unknown as UsersRepositoryPort,
      {
        getUserBalance: jest
          .fn()
          .mockResolvedValue({ availableCredits: 0, pendingCredits: 0 }),
      } as unknown as CreditsRepositoryPort,
    );

    const nextHandle = jest.fn().mockReturnValue(of({ ok: true }));
    const obs = await interceptor.intercept(
      makeContext({
        params: { chatId: 'chat1' },
        body: { deviceId: 'dev1' },
        user: { _id: 'u1' },
      }),
      { handle: nextHandle },
    );
    const result = await lastValueFrom(obs);

    expect(nextHandle).not.toHaveBeenCalled();
    expect(result.value).toBe(SystemMessageEnum.CREDITS_SOLD_OUT.toString());
  });

  it('permite pasar cuando el usuario autenticado está activo y tiene saldo', async () => {
    const interceptor = new SubscriptionGuardInterceptor(
      {} as ChatRepositoryPort,
      {
        findActiveById: jest.fn().mockResolvedValue({ id: 'u1' }),
      } as unknown as UsersRepositoryPort,
      {
        getUserBalance: jest
          .fn()
          .mockResolvedValue({ availableCredits: 15, pendingCredits: 0 }),
      } as unknown as CreditsRepositoryPort,
    );

    const nextHandle = jest.fn().mockReturnValue(of({ ok: true }));
    const obs = await interceptor.intercept(
      makeContext({
        params: { chatId: 'chat1' },
        body: { deviceId: 'dev1' },
        user: { _id: 'u1' },
      }),
      { handle: nextHandle },
    );
    const result = await lastValueFrom(obs);

    expect(nextHandle).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });
});
