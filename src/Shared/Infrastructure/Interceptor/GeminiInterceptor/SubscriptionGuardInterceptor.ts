import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';

import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { SystemMessageEnum } from '@/Shared/Infrastructure/Common/Enum/SystemMessage.enum';

@Injectable()
export class SubscriptionGuardInterceptor implements NestInterceptor {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chatRepository: ChatRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: UsersRepositoryPort,
    @Inject(CREDITS_REPOSITORY)
    private readonly creditsRepository: CreditsRepositoryPort,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const req: any = context.switchToHttp().getRequest();

    const chatIdRaw = req?.params?.chatId ?? req?.body?.chatId ?? null;
    if (!chatIdRaw) return next.handle();

    const chatId = String(chatIdRaw);
    const authDto = req.user || null;

    if (!authDto) {
      const deviceIdRaw = req?.body?.deviceId;
      const deviceId =
        typeof deviceIdRaw === 'string' && deviceIdRaw.trim()
          ? deviceIdRaw.trim()
          : null;

      const userMessageCount =
        deviceId && this.chatRepository.countGuestUserMessagesByDevice
          ? await this.chatRepository.countGuestUserMessagesByDevice(deviceId)
          : await this.chatRepository.countUserMessages(chatId);

      if (userMessageCount >= 3) {
        const message = await this.chatRepository.saveMessage({
          chatId,
          role: 'system',
          value: SystemMessageEnum.FREE_QUESTIONS_EXCEEDED.toString(),
          createdAt: new Date(),
        });

        return of({
          _id: message.id,
          role: message.role,
          value: message.value,
          createdAt: message.createdAt,
        });
      }

      return next.handle();
    }

    const user = await this.usersRepository.findActiveById(String(authDto._id));

    if (!user) {
      const message = await this.chatRepository.saveMessage({
        chatId,
        role: 'system',
        value: SystemMessageEnum.USER_NOT_REGISTERED.toString(),
        createdAt: new Date(),
      });

      return of({
        _id: message.id,
        role: message.role,
        value: message.value,
        createdAt: message.createdAt,
      });
    }

    const { availableCredits } = await this.creditsRepository.getUserBalance(
      user.id,
    );

    if (availableCredits <= 0) {
      const message = await this.chatRepository.saveMessage({
        chatId,
        role: 'system',
        value: SystemMessageEnum.CREDITS_SOLD_OUT.toString(),
        createdAt: new Date(),
      });

      return of({
        _id: message.id,
        role: message.role,
        value: message.value,
        createdAt: message.createdAt,
      });
    }

    return next.handle();
  }
}
