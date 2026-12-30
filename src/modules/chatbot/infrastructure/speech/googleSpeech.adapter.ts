import { Injectable } from '@nestjs/common';

import {
  AudioFileInput,
  SpeechProviderPort,
  SynthesizeSpeechInput,
} from '@/modules/chatbot/domain/ports/speechProvider.port';
import {
  getGoogleSpeechClient,
  getGoogleTtsClient,
} from '@/Shared/Infrastructure/Utils/Speech';

interface AudioConfig {
  encoding: 'OGG_OPUS' | 'WEBM_OPUS' | 'LINEAR16' | 'MP3';
  sampleRateHertz?: number;
}

function getAudioConfig(mimetype: string): AudioConfig {
  const mime = (mimetype || '').split(';')[0].trim().toLowerCase();

  if (
    mime === 'audio/ogg' ||
    mime === 'audio/opus' ||
    mime === 'application/ogg'
  ) {
    return { encoding: 'OGG_OPUS', sampleRateHertz: 48000 };
  }
  if (mime === 'audio/webm' || mime === 'video/webm') {
    return { encoding: 'WEBM_OPUS', sampleRateHertz: 48000 };
  }
  if (mime === 'audio/wav' || mime === 'audio/x-wav') {
    return { encoding: 'LINEAR16' };
  }
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') {
    return { encoding: 'MP3' };
  }

  throw new Error(`Unsupported audio mimetype: ${mimetype}`);
}

@Injectable()
export class GoogleSpeechAdapter implements SpeechProviderPort {
  async transcribe(file: AudioFileInput): Promise<string> {
    const client = getGoogleSpeechClient();
    if (!file?.buffer?.length) throw new Error('Empty audio buffer');

    const audioConfig = getAudioConfig(file.mimetype);
    const [res] = await client.recognize({
      audio: { content: file.buffer.toString('base64') },
      config: {
        ...audioConfig,
        languageCode: 'es-PE',
        enableAutomaticPunctuation: true,
      },
    });

    const transcript =
      res?.results
        ?.map((r) => r?.alternatives?.[0]?.transcript)
        .filter(Boolean)
        .join('\n')
        .trim() ?? '';

    if (!transcript) {
      throw new Error(
        'Speech-to-Text no devolvió resultados (audio sin voz, codec/config incorrecta, sample rate mismatch o audio largo).',
      );
    }

    return transcript;
  }

  async synthesize(
    input: SynthesizeSpeechInput,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const client = getGoogleTtsClient();
    const {
      text,
      languageCode = 'es-PE',
      voiceName,
      speakingRate = 1.0,
      pitch = 0.0,
      format = 'mp3',
    } = input;

    if (!text?.trim()) throw new Error('Text is required');

    const [response] = await client.synthesizeSpeech({
      input: { text },
      voice: {
        languageCode,
        ...(voiceName ? { name: voiceName } : {}),
      },
      audioConfig: {
        audioEncoding: format === 'ogg' ? 'OGG_OPUS' : 'MP3',
        speakingRate,
        pitch,
      },
    });

    if (!response.audioContent) {
      throw new Error('TTS did not return audio');
    }

    const buffer = Buffer.isBuffer(response.audioContent)
      ? response.audioContent
      : Buffer.from(response.audioContent);

    return {
      buffer,
      mimeType: format === 'ogg' ? 'audio/ogg' : 'audio/mpeg',
    };
  }
}
