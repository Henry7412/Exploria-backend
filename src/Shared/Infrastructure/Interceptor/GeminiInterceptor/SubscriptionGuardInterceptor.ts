import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Observable, of } from 'rxjs';

import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import { CreditsDocument } from '@/modules/credits/infrastructure/persistence/credits.schema';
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
    @InjectModel('Credits')
    private readonly creditsModel: Model<CreditsDocument>,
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
      const userMessageCount =
        await this.chatRepository.countUserMessages(chatId);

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

    const creditsAgg = await this.creditsModel.aggregate([
      { $match: { userId: new Types.ObjectId(user.id), active: true } },
      { $group: { _id: null, total: { $sum: '$quantity' } } },
    ]);

    const credits = creditsAgg[0]?.total ?? 0;

    if (credits <= 0) {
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
