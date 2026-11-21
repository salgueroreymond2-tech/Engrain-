/**
 * Optional semantic-retrieval boundary. It stays disabled unless a local multilingual
 * embedding adapter is installed by the deployment; no vector leaves PostgreSQL here.
 */
export class EmbeddingService {
  readonly enabled = false;

  async embed(_text: string): Promise<{ model: string; vector: number[] } | undefined> {
    return undefined;
  }

  cosineSimilarity(left: number[], right: number[]): number {
    if (!left.length || left.length !== right.length) return 0;
    let dot = 0;
    let leftNorm = 0;
    let rightNorm = 0;
    for (let index = 0; index < left.length; index += 1) {
      dot += left[index] * right[index];
      leftNorm += left[index] ** 2;
      rightNorm += right[index] ** 2;
    }
    return leftNorm && rightNorm ? dot / Math.sqrt(leftNorm * rightNorm) : 0;
  }
}

export const embeddingService = new EmbeddingService();
