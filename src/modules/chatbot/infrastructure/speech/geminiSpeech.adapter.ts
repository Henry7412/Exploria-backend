import { Injectable } from '@nestjs/common';

import {
  AudioFileInput,
  SpeechProviderPort,
} from '@/modules/chatbot/domain/ports/speechProvider.port';
import { GeminiService } from '@/Shared/Infrastructure/Common/Gemini/Service/Gemini.service';

const NO_SPEECH_SENTINEL = '__NO_SPEECH__';

const TRANSCRIPTION_SYSTEM_PROMPT = [
  'You are an accurate multilingual audio transcriber.',
  'Transcribe faithfully what the speaker says in the EXACT language they speak (Spanish, English, Portuguese, or French), preserving proper nouns of places, districts, and Peruvian dishes in Lima.',
  'Return ONLY the transcribed text with natural punctuation, without surrounding quotes, labels, or extra commentary.',
  `If the audio is silent, inaudible, or contains no recognizable human speech, reply with exactly: ${NO_SPEECH_SENTINEL}`,
].join(' ');

function normalizeAudioMimeType(mimetype: string): string {
  const base = (mimetype || '').split(';')[0].trim().toLowerCase();

  switch (base) {
    case 'audio/webm':
    case 'video/webm':
      return 'audio/webm';
    case 'audio/ogg':
    case 'audio/opus':
    case 'application/ogg':
      return 'audio/ogg';
    case 'audio/mp3':
    case 'audio/mpeg':
      return 'audio/mp3';
    case 'audio/wav':
    case 'audio/x-wav':
      return 'audio/wav';
    case 'audio/mp4':
    case 'audio/x-m4a':
    case 'audio/m4a':
      return 'audio/mp4';
    case 'audio/aac':
      return 'audio/aac';
    default:
      throw new Error(`Formato de audio no soportado (${mimetype}).`);
  }
}

function cleanTranscript(raw: unknown): string {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return '';
  const unquoted = text.replace(/^["'«“]+|["'»”]+$/g, '').trim();
  if (!unquoted || unquoted.includes(NO_SPEECH_SENTINEL)) return '';
  return unquoted;
}

@Injectable()
export class GeminiSpeechAdapter implements SpeechProviderPort {
  constructor(private readonly gemini: GeminiService) {}

  async transcribe(file: AudioFileInput): Promise<string> {
    if (!file?.buffer?.length) {
      throw new Error('El archivo de audio está vacío.');
    }

    const mimeType = normalizeAudioMimeType(file.mimetype);
    const meta = await this.gemini.chatWithHistoryMeta(
      [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: file.buffer.toString('base64'),
              },
            },
            { text: 'Transcribe este audio.' },
          ],
        },
      ],
      TRANSCRIPTION_SYSTEM_PROMPT,
      { expectJson: false, maxOutputTokens: 512 },
    );

    if (meta.isRateLimited) {
      throw new Error(
        'El servicio de voz está temporalmente ocupado. Intenta en unos segundos.',
      );
    }

    if (meta.isError) {
      throw new Error(
        'No se pudo transcribir el audio en este momento. Intenta nuevamente.',
      );
    }

    const transcript = cleanTranscript(meta.content);
    if (!transcript) {
      throw new Error('No se detectó voz clara en el audio.');
    }

    return transcript;
  }

  synthesize(): Promise<{ buffer: Buffer; mimeType: string }> {
    return Promise.reject(
      new Error(
        'La síntesis de voz se reproduce directamente en el navegador.',
      ),
    );
  }
}
