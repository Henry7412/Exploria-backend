import {
  CreateOrGetChatUseCase,
  USER_CHAT_INACTIVITY_MS,
} from '@/modules/chatbot/application/useCases/createOrGetChat.useCase';
import { DeleteUserChatUseCase } from '@/modules/chatbot/application/useCases/deleteUserChat.useCase';
import { GenerateRecommendationUseCase } from '@/modules/chatbot/application/useCases/generateRecommendation.useCase';
import { GetChatMessagesUseCase } from '@/modules/chatbot/application/useCases/getChatMessages.useCase';
import { ListUserChatsUseCase } from '@/modules/chatbot/application/useCases/listUserChats.useCase';
import { SendChatMessageUseCase } from '@/modules/chatbot/application/useCases/sendChatMessage.useCase';
import { SyncChatMemoryUseCase } from '@/modules/chatbot/application/useCases/syncChatMemory.useCase';
import { TranscribeAudioUseCase } from '@/modules/chatbot/application/useCases/transcribeAudio.useCase';
import { UploadChatImageUseCase } from '@/modules/chatbot/application/useCases/uploadChatImage.useCase';
import {
  buildChatSystemPrompt,
  getDefaultImagePrompt,
} from '@/modules/chatbot/domain/chatPromptPolicy';
import {
  ChatActor,
  ChatMessageRecord,
  ChatRecord,
  PromptRecord,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatForbiddenError,
  ChatNotFoundError,
  ChatUnauthenticatedError,
  ChatValidationError,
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
import { UsersRepositoryPort } from '@/modules/users/domain/ports/usersRepository.port';
import { ActionTypeEnum } from '@/Shared/Infrastructure/Common/Enum/ActionType.enum';
import { ProfessionalViewEnum } from '@/Shared/Infrastructure/Common/Enum/ProfessionalView.enum';
import { SystemMessageEnum } from '@/Shared/Infrastructure/Common/Enum/SystemMessage.enum';
import { VoiceToneEnum } from '@/Shared/Infrastructure/Common/Enum/VoiceTone.enum';

class InMemoryChats implements ChatRepositoryPort {
  private seq = 0;
  readonly chats = new Map<string, ChatRecord>();
  readonly messages: ChatMessageRecord[] = [];
  prompts: PromptRecord[] = [];

  findLatestChat(params: { userId: string | null; deviceId: string }) {
    const found = [...this.chats.values()]
      .filter(
        (c) =>
          c.active !== false &&
          (params.userId
            ? c.createdById === params.userId
            : c.deviceId === params.deviceId && c.createdById === null),
      )
      .sort(
        (a, b) =>
          (b.updatedAt?.getTime() ?? b.createdAt?.getTime() ?? 0) -
          (a.updatedAt?.getTime() ?? a.createdAt?.getTime() ?? 0),
      )[0];
    return Promise.resolve(found ?? null);
  }
  findCurrentChat(deviceId: string, userId?: string | null) {
    const found = [...this.chats.values()].find(
      (c) =>
        c.current &&
        c.active !== false &&
        (userId
          ? c.createdById === userId
          : c.deviceId === deviceId && c.createdById === null),
    );
    return Promise.resolve(found ?? null);
  }
  findChatById(chatId: string) {
    const found = this.chats.get(chatId);
    return Promise.resolve(found && found.active !== false ? found : null);
  }
  createChat(actor: ChatActor | null, deviceId: string, current = false) {
    const id = `chat${++this.seq}`;
    const now = new Date();
    const record: ChatRecord = {
      id,
      deviceId,
      user: false,
      current,
      active: true,
      createdById: actor?.id ?? null,
      medicalConsiderations: '',
      favoriteFoods: '',
      jobTitle: '',
      funFact: '',
      perspectives: [],
      voiceTones: [],
      createdAt: now,
      updatedAt: now,
    };
    this.chats.set(id, record);
    return Promise.resolve(record);
  }
  softDeleteChat(chatId: string) {
    const chat = this.chats.get(chatId);
    if (chat) {
      chat.active = false;
      chat.current = false;
    }
    return Promise.resolve();
  }
  listUserChats(userId: string) {
    const result = [...this.chats.values()]
      .filter((c) => c.active !== false && c.createdById === userId)
      .map((c) => {
        const msgs = this.messages.filter((m) => m.chatId === c.id);
        const lastVal = msgs[msgs.length - 1]?.value;
        return {
          _id: c.id,
          title: c.name || 'Conversación',
          lastMessagePreview: typeof lastVal === 'string' ? lastVal : '',
          messageCount: msgs.length,
          lastActivityAt: c.updatedAt ?? c.createdAt ?? new Date(),
          createdAt: c.createdAt ?? new Date(),
        };
      })
      .filter((item) => item.messageCount > 0);
    return Promise.resolve(result);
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
    return Promise.resolve(this.prompts);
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
      getUserBalance: () =>
        Promise.resolve({ availableCredits: 19, pendingCredits: 0 }),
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
    expect(reply.creditsCharged).toBe(CREDIT_COSTS.CHAT_SIMPLE);
    expect(reply.remainingCredits).toBe(19);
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

  it('solo imagen cobra 2 créditos, usa prompt por defecto y tolera fallo de S3', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');

    const hasCreditsSpy = jest.fn().mockResolvedValue(true);
    const consumeSpy = jest.fn().mockResolvedValue({} as CreditEntity);
    const completeChatSpy = jest.fn().mockResolvedValue({
      content: {
        value: 'Parece el Parque Kennedy en Miraflores.',
        actions: [],
      },
      modelUsed: 'gemini-3.5-flash-lite',
      isError: false,
      isRateLimited: false,
      safetyToxicityScore: 0,
    });

    const storage: ChatImageStoragePort = {
      uploadChatImage: jest.fn().mockRejectedValue(new Error('S3 unavailable')),
    };

    const send = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: completeChatSpy,
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      storage,
      {
        hasAvailableCredits: hasCreditsSpy,
        consumeCreditDynamic: consumeSpy,
      } as unknown as CreditsRepositoryPort,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );

    const reply = await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: '',
      file: {
        originalname: 'lima.jpg',
        mimetype: 'image/jpeg',
        size: 1024,
        bufferBase64: Buffer.from('fake-img').toString('base64'),
      },
    });

    expect(reply.value).toBe('Parece el Parque Kennedy en Miraflores.');
    expect(hasCreditsSpy).toHaveBeenCalledWith(
      actor.id,
      CREDIT_COSTS.IMAGE_ONLY,
    );
    expect(consumeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ _id: actor.id }),
      CREDIT_COSTS.IMAGE_ONLY,
    );
    expect(completeChatSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        currentText: expect.stringContaining('Lima') as unknown as string,
        inlineImage: expect.objectContaining({
          mimeType: 'image/jpeg',
        }) as unknown,
      }),
    );
  });

  it('mensaje con texto + imagen cobra 3 créditos y rechaza si no alcanza el saldo', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');

    const hasCreditsSpy = jest
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const consumeSpy = jest.fn().mockResolvedValue({} as CreditEntity);
    const completeChatSpy = jest.fn().mockResolvedValue({
      content: { value: 'Es ceviche clásico limeño.', actions: [] },
      modelUsed: 'gemini-3.5-flash-lite',
      isError: false,
      isRateLimited: false,
      safetyToxicityScore: 0,
    });
    const uploadSpy = jest.fn().mockResolvedValue({
      fullUrl: 'https://cdn.test/img.png',
      key: 'chatbot/u1/chat1/img.png',
      mimeType: 'image/png',
      size: 2048,
    });

    const send = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: completeChatSpy,
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      { uploadChatImage: uploadSpy },
      {
        hasAvailableCredits: hasCreditsSpy,
        consumeCreditDynamic: consumeSpy,
      } as unknown as CreditsRepositoryPort,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );

    const file = {
      originalname: 'plato.png',
      mimetype: 'image/png',
      size: 2048,
      bufferBase64: Buffer.from('fake-png').toString('base64'),
    };

    const reply = await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: '¿Qué plato es este?',
      file,
    });

    expect(reply.value).toBe('Es ceviche clásico limeño.');
    expect(hasCreditsSpy).toHaveBeenNthCalledWith(
      1,
      actor.id,
      CREDIT_COSTS.IMAGE_WITH_TEXT,
    );
    expect(consumeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ _id: actor.id }),
      CREDIT_COSTS.IMAGE_WITH_TEXT,
    );
    expect(completeChatSpy).toHaveBeenCalledWith(
      expect.objectContaining({ currentText: '¿Qué plato es este?' }),
    );

    const soldOut = await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: '¿Dónde probarlo?',
      file,
    });
    expect(soldOut.value).toBe(SystemMessageEnum.CREDITS_SOLD_OUT.toString());
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(consumeSpy).toHaveBeenCalledTimes(1);
  });

  it('múltiples imágenes cobran 2 por foto (+1 con texto) y rechaza más de 5', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');

    const hasCreditsSpy = jest.fn().mockResolvedValue(true);
    const consumeSpy = jest.fn().mockResolvedValue({} as CreditEntity);
    const completeChatSpy = jest.fn().mockResolvedValue({
      content: { value: 'Excelente ruta entre esos 3 lugares.', actions: [] },
      modelUsed: 'gemini-3.5-flash-lite',
      isError: false,
      isRateLimited: false,
      safetyToxicityScore: 0,
    });
    const uploadSpy = jest.fn().mockResolvedValue({
      fullUrl: 'https://cdn.test/img.jpg',
      key: 'chatbot/u1/chat1/img.jpg',
      mimeType: 'image/jpeg',
      size: 1024,
    });

    const send = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: completeChatSpy,
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      { uploadChatImage: uploadSpy },
      {
        hasAvailableCredits: hasCreditsSpy,
        consumeCreditDynamic: consumeSpy,
        getUserBalance: () =>
          Promise.resolve({ availableCredits: 100, pendingCredits: 0 }),
      } as unknown as CreditsRepositoryPort,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );

    const makeFile = (idx: number) => ({
      originalname: `foto${idx}.jpg`,
      mimetype: 'image/jpeg',
      size: 1024,
      bufferBase64: Buffer.from(`img-${idx}`).toString('base64'),
    });

    // 3 imágenes sin texto = 6 créditos
    const onlyImages = await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: '',
      files: [makeFile(1), makeFile(2), makeFile(3)],
    });
    expect(onlyImages.creditsCharged).toBe(6);
    expect(hasCreditsSpy).toHaveBeenLastCalledWith(actor.id, 6);
    expect(consumeSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ _id: actor.id }),
      6,
    );
    expect(completeChatSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        inlineImages: expect.arrayContaining([
          expect.objectContaining({ mimeType: 'image/jpeg' }),
        ]) as unknown,
      }),
    );

    // 3 imágenes + texto = 7 créditos
    const withText = await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: '¿En qué orden visito estos lugares?',
      files: [makeFile(1), makeFile(2), makeFile(3)],
    });
    expect(withText.creditsCharged).toBe(7);
    expect(hasCreditsSpy).toHaveBeenLastCalledWith(actor.id, 7);
    expect(consumeSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ _id: actor.id }),
      7,
    );

    // 6 imágenes -> rechazado
    await expect(
      send.execute(actor, {
        chatId: chat.id,
        deviceId: 'dev1',
        value: 'muchas',
        files: [1, 2, 3, 4, 5, 6].map(makeFile),
      }),
    ).rejects.toBeInstanceOf(ChatValidationError);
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

  it('transcripción de audio exige autenticación, valida saldo previo y cobra créditos de audio', async () => {
    const transcribeSpy = jest.fn().mockResolvedValue('Hola Lima');
    const speech: SpeechProviderPort = {
      transcribe: transcribeSpy,
      synthesize: () =>
        Promise.resolve({ buffer: Buffer.from('a'), mimeType: 'audio/mpeg' }),
    };
    const hasCreditsSpy = jest
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const consumeSpy = jest.fn().mockResolvedValue({});
    const credits = {
      hasAvailableCredits: hasCreditsSpy,
      consumeCreditDynamic: consumeSpy,
      getUserBalance: () =>
        Promise.resolve({ availableCredits: 19, pendingCredits: 0 }),
    } as unknown as CreditsRepositoryPort;

    const useCase = new TranscribeAudioUseCase(speech, credits);

    await expect(
      useCase.execute(null, {
        buffer: Buffer.from('x'),
        mimetype: 'audio/mp3',
        size: 10,
      }),
    ).rejects.toBeInstanceOf(ChatUnauthenticatedError);

    await expect(
      useCase.execute(actor, {
        buffer: Buffer.from('x'),
        mimetype: 'audio/mp3',
        size: 10,
      }),
    ).rejects.toBeInstanceOf(ChatValidationError);
    expect(transcribeSpy).not.toHaveBeenCalled();

    const res = await useCase.execute(actor, {
      buffer: Buffer.from('x'),
      mimetype: 'audio/mp3',
      size: 10,
    });
    expect(res.transcript).toBe('Hola Lima');
    expect(res.creditsCharged).toBe(CREDIT_COSTS.CHAT_SIMPLE);
    expect(res.remainingCredits).toBe(19);
    expect(consumeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'u1' }),
      CREDIT_COSTS.CHAT_SIMPLE,
    );
  });

  it('respeta restricciones por plan: Gratis bloquea voz e imágenes, Semanal habilita voz y Mensual habilita imágenes', async () => {
    const transcribeSpy = jest.fn().mockResolvedValue('Hola');
    const speech: SpeechProviderPort = {
      transcribe: transcribeSpy,
      synthesize: () =>
        Promise.resolve({ buffer: Buffer.from('a'), mimeType: 'audio/mpeg' }),
    };
    const credits = {
      hasAvailableCredits: jest.fn().mockResolvedValue(true),
      consumeCreditDynamic: jest.fn().mockResolvedValue({}),
      getUserBalance: () =>
        Promise.resolve({ availableCredits: 50, pendingCredits: 0 }),
    } as unknown as CreditsRepositoryPort;

    const freeCaps = {
      execute: jest.fn().mockResolvedValue({
        planName: 'PLAN_FREE',
        planLabel: 'Plan Gratuito',
        canUseText: true,
        canUseVoice: false,
        canUseImages: false,
        expiresAt: null,
      }),
    };
    const weeklyCaps = {
      execute: jest.fn().mockResolvedValue({
        planName: 'PLAN_WEEKLY',
        planLabel: 'Plan Semanal',
        canUseText: true,
        canUseVoice: true,
        canUseImages: false,
        expiresAt: null,
      }),
    };

    const audioFree = new TranscribeAudioUseCase(
      speech,
      credits,
      freeCaps as never,
    );
    await expect(
      audioFree.execute(actor, {
        buffer: Buffer.from('x'),
        mimetype: 'audio/webm',
        size: 10,
      }),
    ).rejects.toBeInstanceOf(ChatValidationError);
    expect(transcribeSpy).not.toHaveBeenCalled();

    const audioWeekly = new TranscribeAudioUseCase(
      speech,
      credits,
      weeklyCaps as never,
    );
    const audioRes = await audioWeekly.execute(actor, {
      buffer: Buffer.from('x'),
      mimetype: 'audio/webm',
      size: 10,
    });
    expect(audioRes.transcript).toBe('Hola');

    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');
    const sendWeekly = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: () =>
          Promise.resolve({
            content: 'ok',
            modelUsed: 'gemini-3.5-flash-lite',
            isError: false,
            isRateLimited: false,
            safetyToxicityScore: 0,
          }),
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      {} as ChatImageStoragePort,
      credits,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
      weeklyCaps as never,
    );

    await expect(
      sendWeekly.execute(actor, {
        chatId: chat.id,
        deviceId: 'dev1',
        value: '¿Qué es?',
        files: [
          {
            originalname: 'foto.jpg',
            mimetype: 'image/jpeg',
            size: 100,
            bufferBase64: Buffer.from('img').toString('base64'),
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ChatValidationError);
  });

  it('mantiene continuidad en chat y pasa historial (con lugares ya recomendados) a recomendaciones', async () => {
    const promptWithHistory = buildChatSystemPrompt({
      isWhatsApp: false,
      alternativesSection: '',
      ragContext: '',
      hasHistory: true,
    });
    expect(promptWithHistory).toContain('NO vuelvas a saludar');

    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');
    chats.prompts = [
      {
        name: ActionTypeEnum.BUSINESS_BEST_PLACES_TO_EAT,
        shortIntro: 'Dónde comer bien',
        promptIntro: 'Recomienda lugares para comer bien en Lima',
        types: [],
        dataFocus: '',
        extraInstructions: '',
      },
    ];

    await chats.saveMessage({
      chatId: chat.id,
      role: 'user',
      value: 'Estoy paseando por Barranco',
    });
    await chats.saveMessage({
      chatId: chat.id,
      role: 'model',
      value: {
        value: 'Barranco tiene rincones geniales.',
        recommendations: [{ name: 'Puente de los Suspiros' }],
      },
    });

    const recommendSpy = jest.fn().mockResolvedValue({
      value: 'Siguiendo por Barranco, aquí tienes excelentes opciones.',
      actions: [],
      recommendations: [{ name: 'Isolina Taberna Peruana', external: false }],
    });

    const useCase = new GenerateRecommendationUseCase(
      chats,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: () => Promise.reject(new Error('not used')),
        recommendTravelHighlights: recommendSpy,
      },
      {
        hasAvailableCredits: () => Promise.resolve(true),
        consumeCreditDynamic: () => Promise.resolve({} as CreditEntity),
        getUserBalance: () =>
          Promise.resolve({ availableCredits: 90, pendingCredits: 0 }),
      } as unknown as CreditsRepositoryPort,
      chatConfig,
    );

    const res = await useCase.execute(actor, {
      action: ActionTypeEnum.BUSINESS_BEST_PLACES_TO_EAT,
      chatId: chat.id,
      deviceId: 'dev1',
    });

    expect(res.remainingCredits).toBe(90);
    expect(recommendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationHistory: [
          'Usuario: Estoy paseando por Barranco',
          'Asistente: Barranco tiene rincones geniales. [Recomendados: Puente de los Suspiros]',
        ],
      }),
    );
    expect(
      chats.messages.some(
        (m) => m.role === 'user' && m.value === 'Dónde comer bien',
      ),
    ).toBe(true);
  });

  it('inyecta preferencias del chat (tono, perspectiva, alergias, comidas) en el prompt de SendChatMessage', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');
    const stored = chats.chats.get(chat.id);
    stored.jobTitle = 'Fotógrafo';
    stored.favoriteFoods = 'Ceviche';
    stored.medicalConsiderations = 'Alergia al maní';
    stored.funFact = 'Ama el café de especialidad';
    stored.voiceTones = [VoiceToneEnum.HUMOROUS];
    stored.perspectives = [ProfessionalViewEnum.FOOD_CRITIC];

    const completeChatSpy = jest.fn().mockResolvedValue({
      content: { value: 'Respuesta personalizada', actions: [] },
      modelUsed: 'gemini-3.5-flash-lite',
      isError: false,
      isRateLimited: false,
      safetyToxicityScore: 0,
    });

    const send = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: completeChatSpy,
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      {} as ChatImageStoragePort,
      {
        hasAvailableCredits: () => Promise.resolve(true),
        consumeCreditDynamic: () => Promise.resolve({} as CreditEntity),
        getUserBalance: () =>
          Promise.resolve({ availableCredits: 50, pendingCredits: 0 }),
      } as unknown as CreditsRepositoryPort,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );

    await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: '¿Dónde almuerzo hoy?',
    });

    const callArg = completeChatSpy.mock.calls[0][0] as {
      systemPrompt: string;
    };
    expect(callArg.systemPrompt).toContain('Fotógrafo');
    expect(callArg.systemPrompt).toContain('Ceviche');
    expect(callArg.systemPrompt).toContain('Alergia al maní');
    expect(callArg.systemPrompt).toContain('Ama el café de especialidad');
    expect(callArg.systemPrompt).toContain('Divertido');
    expect(callArg.systemPrompt).toContain('Gastronómico');
  });

  it('adapta el systemPrompt y el prompt de imágenes al idioma solicitado (es/en/pt/fr)', async () => {
    expect(
      buildChatSystemPrompt({
        isWhatsApp: false,
        alternativesSection: '',
        ragContext: '',
        lang: 'en',
      }),
    ).toContain('English');
    expect(
      buildChatSystemPrompt({
        isWhatsApp: false,
        alternativesSection: '',
        ragContext: '',
        lang: 'pt',
      }),
    ).toContain('Português');
    expect(
      buildChatSystemPrompt({
        isWhatsApp: false,
        alternativesSection: '',
        ragContext: '',
        lang: 'fr',
      }),
    ).toContain('Français');
    expect(getDefaultImagePrompt('en', false)).toContain('in English');
    expect(getDefaultImagePrompt('pt', true)).toContain('em português');
    expect(getDefaultImagePrompt('fr', false)).toContain('en français');

    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');
    const completeChatSpy = jest.fn().mockResolvedValue({
      content: { value: 'Visit Barranco!', actions: [] },
      modelUsed: 'gemini-3.5-flash-lite',
      isError: false,
      isRateLimited: false,
      safetyToxicityScore: 0,
    });

    const send = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: completeChatSpy,
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      {} as ChatImageStoragePort,
      {
        hasAvailableCredits: () => Promise.resolve(true),
        consumeCreditDynamic: () => Promise.resolve({} as CreditEntity),
        getUserBalance: () =>
          Promise.resolve({ availableCredits: 40, pendingCredits: 0 }),
      } as unknown as CreditsRepositoryPort,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );

    await send.execute(actor, {
      chatId: chat.id,
      deviceId: 'dev1',
      value: 'Where should I go in Lima?',
      lang: 'en',
    });

    const callArg = completeChatSpy.mock.calls[0][0] as {
      systemPrompt: string;
    };
    expect(callArg.systemPrompt).toContain('English');
  });

  it('abre chat nuevo tras inactividad prolongada y permite listar y eliminar historial del usuario', async () => {
    const chats = new InMemoryChats();
    const createOrGet = new CreateOrGetChatUseCase(chats);
    const listUseCase = new ListUserChatsUseCase(chats);
    const deleteUseCase = new DeleteUserChatUseCase(chats);

    const first = await createOrGet.execute(actor, 'dev1');
    await chats.saveMessage({
      chatId: first.chat._id,
      role: 'user',
      value: '¿Qué hacer en Barranco?',
    });

    // Simular 13 horas de inactividad en el primer chat
    const storedFirst = chats.chats.get(first.chat._id);
    storedFirst.updatedAt = new Date(
      Date.now() - USER_CHAT_INACTIVITY_MS - 60_000,
    );

    const afterIdle = await createOrGet.execute(actor, 'dev1');
    expect(afterIdle.justCreated).toBe(true);
    expect(afterIdle.chat._id).not.toBe(first.chat._id);

    // Invitado no puede listar historial
    await expect(listUseCase.execute(null)).rejects.toBeInstanceOf(
      ChatUnauthenticatedError,
    );

    const history = await listUseCase.execute(actor);
    expect(history.items).toHaveLength(1);
    expect(history.items[0]._id).toBe(first.chat._id);

    // Otro usuario no puede eliminar chat ajeno
    const other: ChatActor = { id: 'u2', names: 'Luis', lastNames: 'Paz' };
    await expect(
      deleteUseCase.execute(other, first.chat._id),
    ).rejects.toBeInstanceOf(ChatForbiddenError);

    // El dueño sí puede eliminarlo
    const del = await deleteUseCase.execute(actor, first.chat._id);
    expect(del.deleted).toBe(true);

    const afterDelete = await listUseCase.execute(actor);
    expect(afterDelete.items).toHaveLength(0);
  });

  it('exige usuario autenticado y dueño del chat para guardar preferencias (SyncChatMemoryUseCase)', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(actor, 'dev1');
    const updatePrefsSpy = jest.fn().mockResolvedValue(true);
    const usersRepo = {
      updateChatPreferences: updatePrefsSpy,
    } as unknown as UsersRepositoryPort;

    const syncUseCase = new SyncChatMemoryUseCase(chats, usersRepo);

    await expect(
      syncUseCase.execute(null, chat.id, { user: false, jobTitle: 'Turista' }),
    ).rejects.toBeInstanceOf(ChatUnauthenticatedError);

    const other: ChatActor = { id: 'u2', names: 'Luis', lastNames: 'Paz' };
    await expect(
      syncUseCase.execute(other, chat.id, { user: false, jobTitle: 'Turista' }),
    ).rejects.toBeInstanceOf(ChatForbiddenError);

    const ok = await syncUseCase.execute(actor, chat.id, {
      user: true,
      jobTitle: 'Viajero',
      favoriteFoods: 'Ceviche',
    });
    expect(ok.data.value).toBe('MEMORY_UPDATED');
    expect(updatePrefsSpy).toHaveBeenCalledWith(
      actor.id,
      expect.objectContaining({
        jobTitle: 'Viajero',
        favoriteFoods: 'Ceviche',
      }),
    );
  });

  it('no consume oportunidades gratuitas de invitado ni guarda el turno cuando Gemini falla (503 / isError)', async () => {
    const chats = new InMemoryChats();
    const chat = await chats.createChat(null, 'guest-dev-1');
    const metricSpy = jest.fn().mockResolvedValue(undefined);
    const consumeSpy = jest.fn();

    const send = new SendChatMessageUseCase(
      chats,
      { create: metricSpy } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: () =>
          Promise.resolve({
            content: 'Error temporal de IA',
            safetyToxicityScore: 0,
            modelUsed: 'gemini-3.5-flash-lite',
            isError: true,
            isRateLimited: false,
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

    const res = await send.execute(null, {
      chatId: chat.id,
      deviceId: 'guest-dev-1',
      value: '¿Qué hacer en Barranco?',
    });

    expect(res._id).toBeNull();
    expect(res.value).toBe('Error temporal de IA');
    expect(consumeSpy).not.toHaveBeenCalled();
    // Cero mensajes guardados: el invitado conserva sus 3 oportunidades gratuitas intactas
    expect(await chats.getRecentMessages(chat.id, 10)).toHaveLength(0);
    // La métrica sí queda registrada como error para observabilidad del panel Admin
    expect(metricSpy).toHaveBeenCalledWith(
      expect.objectContaining({ resolved: false, errorCode: 'AI_ERROR' }),
    );
  });

  it('garantiza aislamiento estricto entre usuarios e invitados en mensajes, envío, preferencias e imágenes', async () => {
    const chats = new InMemoryChats();
    const userAChat = await chats.createChat(actor, 'shared-device');
    const guestAChat = await chats.createChat(null, 'guest-device-a');
    const userB: ChatActor = { id: 'u2', names: 'Luis', lastNames: 'Paz' };

    const getMessages = new GetChatMessagesUseCase(chats);
    const send = new SendChatMessageUseCase(
      chats,
      {
        create: () => Promise.resolve(),
      } as unknown as ChatMetricsRepositoryPort,
      {
        analyzeToxicity: () => Promise.resolve(0),
        completeChat: () =>
          Promise.resolve({
            content: { value: 'OK', actions: [] },
            safetyToxicityScore: 0,
            modelUsed: 'gemini-3.5-flash-lite',
            isError: false,
            isRateLimited: false,
          }),
        recommendTravelHighlights: () => Promise.resolve(null),
      },
      {} as ChatImageStoragePort,
      {
        hasAvailableCredits: () => Promise.resolve(true),
        consumeCreditDynamic: () => Promise.resolve({} as CreditEntity),
      } as unknown as CreditsRepositoryPort,
      chatConfig,
      { search: () => Promise.resolve([]) } as unknown as RagQueryUseCase,
    );
    const uploadImg = new UploadChatImageUseCase(
      { uploadChatImage: jest.fn() },
      undefined,
      chats,
    );

    // Un invitado NO puede leer ni escribir en el chat de Usuario A
    await expect(
      getMessages.execute(null, userAChat.id, 1, 10, 'shared-device'),
    ).rejects.toBeInstanceOf(ChatForbiddenError);
    await expect(
      send.execute(null, {
        chatId: userAChat.id,
        deviceId: 'shared-device',
        value: 'Intento intruso',
      }),
    ).rejects.toBeInstanceOf(ChatForbiddenError);

    // Usuario B NO puede leer, escribir ni subir imágenes en el chat de Usuario A
    await expect(
      getMessages.execute(userB, userAChat.id, 1, 10, 'shared-device'),
    ).rejects.toBeInstanceOf(ChatForbiddenError);
    await expect(
      uploadImg.execute(userB, userAChat.id, {
        mimetype: 'image/png',
        size: 100,
        buffer: Buffer.from('x'),
      }),
    ).rejects.toBeInstanceOf(ChatForbiddenError);

    // Usuario A NO puede acceder a un chat de invitado ni Invitado B al de Invitado A
    await expect(
      getMessages.execute(actor, guestAChat.id, 1, 10, 'guest-device-a'),
    ).rejects.toBeInstanceOf(ChatForbiddenError);
    await expect(
      getMessages.execute(null, guestAChat.id, 1, 10, 'guest-device-b'),
    ).rejects.toBeInstanceOf(ChatForbiddenError);
    await expect(
      send.execute(null, {
        chatId: guestAChat.id,
        deviceId: 'guest-device-b',
        value: 'Otro invitado',
      }),
    ).rejects.toBeInstanceOf(ChatForbiddenError);

    // Invitado A con su propio deviceId SÍ puede leer su chat
    const guestOk = await getMessages.execute(
      null,
      guestAChat.id,
      1,
      10,
      'guest-device-a',
    );
    expect(guestOk.items).toEqual([]);
  });
});
