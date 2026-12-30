export const SPEECH_PROVIDER = Symbol('SPEECH_PROVIDER');

export interface AudioFileInput {
  mimetype: string;
  size: number;
  originalname?: string;
  buffer: Buffer;
}

export interface SynthesizeSpeechInput {
  text: string;
  languageCode?: string;
  voiceName?: string;
  format?: 'mp3' | 'ogg';
  speakingRate?: number;
  pitch?: number;
}

export interface SpeechProviderPort {
  transcribe(file: AudioFileInput): Promise<string>;
  synthesize(
    input: SynthesizeSpeechInput,
  ): Promise<{ buffer: Buffer; mimeType: string }>;
}
