import { Inject, Injectable, Optional } from '@nestjs/common';

import { ChatActor } from '@/modules/chatbot/domain/chatTypes';
import {
  ChatUnauthenticatedError,
  ChatValidationError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  AudioFileInput,
  SPEECH_PROVIDER,
  SpeechProviderPort,
} from '@/modules/chatbot/domain/ports/speechProvider.port';
import { CREDIT_COSTS } from '@/modules/credits/domain/creditCosts';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import { GetUserCapabilitiesUseCase } from '@/modules/subscriptions/application/useCases/getUserCapabilities.useCase';

@Injectable()
export class TranscribeAudioUseCase {
  constructor(
    @Inject(SPEECH_PROVIDER)
    private readonly speech: SpeechProviderPort,
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Optional()
    private readonly capabilities?: GetUserCapabilitiesUseCase,
  ) {}

  async execute(
    actor: ChatActor | null,
    file: AudioFileInput,
  ): Promise<{
    transcript: string;
    creditsCharged?: number;
    remainingCredits?: number;
  }> {
    if (!actor?.id) throw new ChatUnauthenticatedError();

    if (this.capabilities) {
      const caps = await this.capabilities.execute(actor.id);
      if (!caps.canUseVoice) {
        throw new ChatValidationError('validation.voice_requires_weekly_plan');
      }
    }

    // 1 crédito por transcripción + 1 crédito por respuesta en SendChatMessageUseCase = 2 créditos por turno de voz
    const transcriptionCost = CREDIT_COSTS.CHAT_SIMPLE;

    const hasCredits = await this.credits.hasAvailableCredits(
      actor.id,
      transcriptionCost,
    );
    if (!hasCredits) {
      throw new ChatValidationError('validation.insufficient_credits_voice');
    }

    let transcript: string;
    try {
      transcript = await this.speech.transcribe(file);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'validation.audio_transcription_failed';
      throw new ChatValidationError(msg);
    }

    const cleanedTranscript = transcript.trim();
    if (!cleanedTranscript) {
      throw new ChatValidationError('validation.audio_no_speech');
    }

    await this.credits.consumeCreditDynamic(
      {
        _id: actor.id,
        names: actor.names,
        lastNames: actor.lastNames,
        picturePath: actor.picturePath ?? '',
      },
      transcriptionCost,
    );

    let remainingCredits: number | undefined;
    if (typeof this.credits.getUserBalance === 'function') {
      const balance = await this.credits.getUserBalance(actor.id);
      remainingCredits = balance.availableCredits;
    }

    return {
      transcript: cleanedTranscript,
      creditsCharged: transcriptionCost,
      ...(remainingCredits !== undefined && { remainingCredits }),
    };
  }
}
