import { Inject, Injectable } from '@nestjs/common';

import { ChatActor } from '@/modules/chatbot/domain/chatTypes';
import {
  ChatUnauthenticatedError,
  ChatValidationError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import {
  SPEECH_PROVIDER,
  SpeechProviderPort,
  SynthesizeSpeechInput,
} from '@/modules/chatbot/domain/ports/speechProvider.port';
import { CREDIT_COSTS } from '@/modules/credits/domain/creditCosts';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';

@Injectable()
export class SynthesizeSpeechUseCase {
  constructor(
    @Inject(SPEECH_PROVIDER)
    private readonly speech: SpeechProviderPort,
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    input: SynthesizeSpeechInput,
  ): Promise<{ audioBuffer: Buffer; mimeType: string }> {
    if (!actor?.id) throw new ChatUnauthenticatedError();

    let result: { buffer: Buffer; mimeType: string };
    try {
      result = await this.speech.synthesize({
        text: input.text,
        languageCode: input.languageCode ?? 'es-PE',
        voiceName: input.voiceName,
        format: input.format ?? 'mp3',
        speakingRate: input.speakingRate ?? 1.0,
        pitch: input.pitch ?? 0,
      });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Text to speech failed';
      throw new ChatValidationError(msg);
    }

    await this.credits.consumeCreditDynamic(
      {
        _id: actor.id,
        names: actor.names,
        lastNames: actor.lastNames,
        picturePath: actor.picturePath ?? '',
      },
      CREDIT_COSTS.AUDIO,
    );

    await this.chats.saveMessage({
      chatId: actor.id,
      role: 'system',
      value: input.text,
      createdBy: {
        id: actor.id,
        names: actor.names,
        lastNames: actor.lastNames,
        picture: actor.picturePath ?? null,
      },
    });

    return { audioBuffer: result.buffer, mimeType: result.mimeType };
  }
}
