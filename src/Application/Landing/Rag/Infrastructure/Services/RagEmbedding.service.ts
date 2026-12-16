import OpenAI from 'openai';
import { Injectable } from '@nestjs/common';

import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

@Injectable()
export class RagEmbeddingService {
  private readonly openai: OpenAI;

  constructor(config: AppConfigService) {
    this.openai = new OpenAI({ apiKey: config.openai.apiKey });
  }

  async embed(text: string): Promise<number[]> {
    const res = await this.openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });

    return res.data[0].embedding;
  }

  toBuffer(vec: number[]): Buffer {
    return Buffer.from(new Float32Array(vec).buffer);
  }
}
