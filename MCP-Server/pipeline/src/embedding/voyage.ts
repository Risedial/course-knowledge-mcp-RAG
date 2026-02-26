import { Embedder } from './embedder';
import { config } from '../config';

interface VoyageResponse {
  data: Array<{ embedding: number[] }>;
  usage: { total_tokens: number };
}

export class VoyageEmbedder implements Embedder {
  private apiKey: string;
  private model: string;
  private batchSize: number;

  constructor() {
    this.apiKey = config.voyageApiKey;
    this.model = config.embeddingModel;
    this.batchSize = config.embeddingBatchSize;
  }

  async embed(texts: string[], inputType: 'document' | 'query'): Promise<number[][]> {
    const allEmbeddings: number[][] = [];

    for (let i = 0; i < texts.length; i += this.batchSize) {
      const batch = texts.slice(i, i + this.batchSize);
      const embeddings = await this.embedBatch(batch, inputType);
      allEmbeddings.push(...embeddings);
    }

    return allEmbeddings;
  }

  private async embedBatch(
    texts: string[],
    inputType: 'document' | 'query',
    retries = 3
  ): Promise<number[][]> {
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const response = await fetch('https://api.voyageai.com/v1/embeddings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            input: texts,
            input_type: inputType,
          }),
        });

        if (response.status === 429) {
          const waitMs = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 1000, 30000);
          console.error(`Rate limited by Voyage AI. Retrying in ${Math.round(waitMs)}ms...`);
          await this.sleep(waitMs);
          continue;
        }

        if (response.status >= 500) {
          console.error(`Voyage AI server error (${response.status}). Retrying in 2s...`);
          await this.sleep(2000);
          continue;
        }

        if (!response.ok) {
          const errorBody = await response.text();
          throw new Error(`Voyage AI API error (${response.status}): ${errorBody}`);
        }

        const data = (await response.json()) as VoyageResponse;
        return data.data.map((item) => item.embedding);
      } catch (error) {
        if (attempt === retries - 1) throw error;
        if ((error as Error).message?.includes('Voyage AI API error')) throw error;
        console.error(`Network error calling Voyage AI. Retrying in 5s...`);
        await this.sleep(5000);
      }
    }

    throw new Error('Voyage AI embedding failed after all retries');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
