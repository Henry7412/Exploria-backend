import OpenAI from 'openai';
import { Injectable } from '@nestjs/common';

@Injectable()
export class RagEmbeddingService {
  private openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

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
