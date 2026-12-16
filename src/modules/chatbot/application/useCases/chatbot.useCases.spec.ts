import { CreateOrGetChatUseCase } from '@/modules/chatbot/application/useCases/createOrGetChat.useCase';
import { GetChatMessagesUseCase } from '@/modules/chatbot/application/useCases/getChatMessages.useCase';
import { SendChatMessageUseCase } from '@/modules/chatbot/application/useCases/sendChatMessage.useCase';
import { TranscribeAudioUseCase } from '@/modules/chatbot/application/useCases/transcribeAudio.useCase';
import {
  ChatActor,
  ChatMessageRecord,
  ChatRecord,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatForbiddenError,
  ChatNotFoundError,
  ChatUnauthenticatedError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import { AiCompletionProviderPort } from '@/modules/chatbot/domain/ports/aiCompletionProvider.port';
import { ChatConfigPort } from '@/modules/chatbot/domain/ports/chatConfig.port';
import { ChatImageStoragePort } from '@/modules/chatbot/domain/ports/chatImageStorage.port';
import {
  ChatMetricsRepositoryPort,
  CreateChatMetricInput,
} from '@/modules/chatbot/domain/ports/chatMetricsRepository.port';
import {
  ChatRepositoryPort,
  SaveChatMessageInput,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import { SpeechProviderPort } from '@/modules/chatbot/domain/ports/speechProvider.port';
import { CREDIT_COSTS } from '@/modules/credits/domain/creditCosts';
import { CreditEntity } from '@/modules/credits/domain/entities/credit.entity';
import { CreditsRepositoryPort } from '@/modules/credits/domain/ports/creditsRepository.port';
import { RagQueryUseCase } from '@/modules/rag/application/useCases/ragQuery.useCase';
import { SystemMessageEnum } from '@/Shared/Infrastructure/Common/Enum/SystemMessage.enum';

class InMemoryChats implements ChatRepositoryPort {
  private seq = 0;
  readonly chats = new Map<string, ChatRecord>();
  readonly messages: ChatMessageRecord[] = [];

  findLatestChat(params: { userId: string | null; deviceId: string }) {
    const found = [...this.chats.values()].find(
      (c) => c.deviceId === params.deviceId && c.createdById === params.userId,
    );
    return Promise.resolve(found ?? null);
  }
  findCurrentChat(deviceId: string) {
    const found = [...this.chats.values()].find(
      (c) => c.deviceId === deviceId && c.current,
    );
    return Promise.resolve(found ?? null);
  }
  findChatById(chatId: string) {
    return Promise.resolve(this.chats.get(chatId) ?? null);
  }
  createChat(actor: ChatActor | null, deviceId: string, current = false) {
    const id = `chat${++this.seq}`;
    const record: ChatRecord = {
      id,
      deviceId,
      user: false,
      current,
      createdById: actor?.id ?? null,
      medicalConsiderations: '',
      favoriteFoods: '',
      jobTitle: '',
      funFact: '',
      perspectives: [],
      voiceTones: [],
    };
    this.chats.set(id, record);
    return Promise.resolve(record);
  }
  setCurrentFalse() {
    return Promise.resolve();
  }
  updateChatMemory() {
    return Promise.resolve();
  }
  updateChatNameIfEmpty() {
    return Promise.resolve();
  }
  saveMessage(input: SaveChatMessageInput) {
    const msg: ChatMessageRecord = {
      id: `m${this.messages.length + 1}`,
      chatId: input.chatId,
      role: input.role,
      value: input.value,
      model: input.model,
      deviceId: input.deviceId,
      createdAt: input.createdAt ?? new Date(),
    };
    this.messages.push(msg);
    return Promise.resolve(msg);
  }
  countUserMessages(chatId: string) {
    return Promise.resolve(
      this.messages.filter((m) => m.chatId === chatId && m.role === 'user')
        .length,
    );
  }
  getRecentMessages(chatId: string, limit: number) {
    return Promise.resolve(
      this.messages.filter((m) => m.chatId === chatId).slice(-limit),
    );
  }
  findMessagesPaginated(chatId: string, page: number, pageSize: number) {
    const all = this.messages.filter((m) => m.chatId === chatId);
    return Promise.resolve({
      messages: all.slice((page - 1) * pageSize, page * pageSize),
      total: all.length,
    });
  }
  getAllActivePrompts() {
    return Promise.resolve([]);
  }
  findUserProfileById() {
    return Promise.resolve(null);
  }
}

const actor: ChatActor = { id: 'u1', names: 'Ana', lastNames: 'Lopez' };
const chatConfig: ChatConfigPort = {
  geminiModel: 'gemini-3.5-flash-lite',
  historyLimit: 6,
};

describe('chatbot use cases', () => {
  it('crea chat la primera vez y lo reutiliza en la segunda', async () => {
    const chats = new InMemoryChats();
    const useCase = new CreateOrGetChatUseCase(chats);

    const first = await useCase.execute(actor, 'dev1');
    expect(first.justCreated).toBe(true);

    const second = await useCase.execute(actor, 'dev1');
    expect(second.justCreated).toBe(false);
    expect(second.chat._id).toBe(first.chat._id);
  });

  it('envía mensaje, consume 1 crédito, consulta RAG y registra métrica', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');

    const metricsSaved: CreateChatMetricInput[] = [];
    const metrics = {
      create: (m: CreateChatMetricInput) => {
        metricsSaved.push(m);
        return Promise.resolve();
      },
    } as unknown as ChatMetricsRepositoryPort;

    const ai: AiCompletionProviderPort = {
      analyzeToxicity: () => Promise.resolve(0.05),
      completeChat: () =>
        Promise.resolve({
          content: { value: 'Visita Miraflores', actions: ['FOOD'] },
          modelUsed: 'gemini-3.5-flash-lite',
          isError: false,
          isRateLimited: false,
          safetyToxicityScore: 0,
        }),
      recommendTravelHighlights: () => Promise.resolve(null),
    };

    const consumed: number[] = [];
    const credits = {
      hasAvailableCredits: () => Promise.resolve(true),
      consumeCreditDynamic: (_a: unknown, qty: number) => {
        consumed.push(qty);
        return Promise.resolve({} as CreditEntity);
      },
    } as unknown as CreditsRepositoryPort;

    const rag = {
      search: () => Promise.resolve(['Malecón de Miraflores']),
    } as unknown as RagQueryUseCase;

    const storage = {} as ChatImageStoragePort;

    const send = new SendChatMessageUseCase(
      chats,
      metrics,
      ai,
      storage,
      credits,
      chatConfig,
      rag,
    );

    const reply = await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: '¿Qué visitar en Lima?',
    });

    expect(reply.value).toBe('Visita Miraflores');
    expect(reply.actions).toEqual(['FOOD']);
    expect(consumed).toEqual([CREDIT_COSTS.CHAT_SIMPLE]);
    expect(metricsSaved).toHaveLength(1);
    expect(metricsSaved[0].resolved).toBe(true);
  });

  it('no descuenta créditos si la IA devuelve error', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');
    const consumeSpy = jest.fn();

    const send = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: () =>
          Promise.resolve({
            content: 'Error temporal',
            modelUsed: 'gemini-3.5-flash-lite',
            isError: true,
            isRateLimited: false,
            safetyToxicityScore: 0,
          }),
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      {} as ChatImageStoragePort,
      {
        hasAvailableCredits: () => Promise.resolve(true),
        consumeCreditDynamic: consumeSpy,
      } as unknown as CreditsRepositoryPort,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );

    await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: 'Hola',
    });

    expect(consumeSpy).not.toHaveBeenCalled();
  });

  it('bloquea mensajes tóxicos sin consumir créditos y rechaza chat ajeno', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');

    const ai = {
      analyzeToxicity: () => Promise.resolve(0.95),
    } as unknown as AiCompletionProviderPort;
    const consumeSpy = jest.fn();
    const credits = {
      consumeCreditDynamic: consumeSpy,
    } as unknown as CreditsRepositoryPort;
    const metrics = {
      create: () => Promise.resolve(),
    } as unknown as ChatMetricsRepositoryPort;

    const send = new SendChatMessageUseCase(
      chats,
      metrics,
      ai,
      {} as ChatImageStoragePort,
      credits,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );

    const blocked = await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: 'mensaje ofensivo',
    });
    expect(blocked.value).toBe(
      SystemMessageEnum.MESSAGE_BLOCKED_FOR_TOXICITY.toString(),
    );
    expect(consumeSpy).not.toHaveBeenCalled();

    const other: ChatActor = { id: 'u2', names: 'Luis', lastNames: 'Paz' };
    await expect(
      new GetChatMessagesUseCase(chats).execute(other, chat.id, 1, 10),
    ).rejects.toBeInstanceOf(ChatForbiddenError);

    await expect(
      send.execute(actor, { chatId: 'missing', deviceId: 'dev1', value: 'hi' }),
    ).rejects.toBeInstanceOf(ChatNotFoundError);
  });

  it('transcripción de audio exige autenticación y cobra créditos de audio', async () => {
    const chats = new InMemoryChats();
    const speech: SpeechProviderPort = {
      transcribe: () => Promise.resolve('Hola Lima'),
      synthesize: () =>
        Promise.resolve({ buffer: Buffer.from('a'), mimeType: 'audio/mpeg' }),
    };
    const consumeSpy = jest.fn().mockResolvedValue({});
    const credits = {
      consumeCreditDynamic: consumeSpy,
    } as unknown as CreditsRepositoryPort;

    const useCase = new TranscribeAudioUseCase(speech, credits, chats);

    await expect(
      useCase.execute(null, {
        buffer: Buffer.from('x'),
        mimetype: 'audio/mp3',
        size: 10,
      }),
    ).rejects.toBeInstanceOf(ChatUnauthenticatedError);

    const res = await useCase.execute(actor, {
      buffer: Buffer.from('x'),
      mimetype: 'audio/mp3',
      size: 10,
    });
    expect(res.transcript).toBe('Hola Lima');
    expect(consumeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'u1' }),
      CREDIT_COSTS.AUDIO,
    );
  });
});
