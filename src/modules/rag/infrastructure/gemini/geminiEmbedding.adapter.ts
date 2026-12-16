import { GoogleGenAI } from '@google/genai';
import { Injectable } from '@nestjs/common';

import { EmbeddingProviderPort } from '@/modules/rag/domain/ports/embeddingProvider.port';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

/** Dimensión fija para coincidir con el índice vectorial `idx:rag` en Redis. */
const RAG_EMBEDDING_DIMENSIONS = 1536;

@Injectable()
export class GeminiEmbeddingAdapter implements EmbeddingProviderPort {
  private readonly client: GoogleGenAI | null;
  private readonly model: string;

  constructor(config: AppConfigService) {
    const { apiKey, embeddingModel } = config.gemini;
    this.model = embeddingModel;
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
  }

  async embed(text: string): Promise<number[]> {
    if (!this.client) {
      throw new Error('GEMINI_API_KEY no configurada para embeddings');
    }

    const res = await this.client.models.embedContent({
      model: this.model,
      contents: text,
      config: { outputDimensionality: RAG_EMBEDDING_DIMENSIONS },
    });

    const values = res.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new Error('Gemini no devolvió vector de embedding');
    }

    return values;
  }
}
