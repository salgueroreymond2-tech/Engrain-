type MileagePoint = { id: string; mileageKm: number; recordedAt: Date; source: string };
type SourceObservation = { sourceName: string; sourceEntityId?: string; result?: unknown };

const objectValue = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export const detectMileageRegressions = <T extends MileagePoint>(input: T[]) => {
  const points = [...input].sort((left, right) => left.recordedAt.getTime() - right.recordedAt.getTime());
  const detected: Array<{ type: "MILEAGE_DECREASE"; earlier: T; later: T; message: string }> = [];
  for (let index = 1; index < points.length; index += 1) {
    if (points[index].mileageKm < points[index - 1].mileageKm) {
      detected.push({
        type: "MILEAGE_DECREASE",
        earlier: points[index - 1],
        later: points[index],
        message: "Una lectura posterior es menor; podría deberse a diferencias de fuente, captura o contexto y requiere revisión."
      });
    }
  }
  return { points, detected };
};

export const findSourceConflicts = (observations: SourceObservation[], fields: string[]) => {
  const conflicts: Array<{ field: string; values: Array<{ source: string; sourceEntityId?: string; value: unknown }> }> = [];
  for (const field of fields) {
    const values = observations.flatMap((observation) => {
      const value = objectValue(observation.result)[field];
      return value === undefined || value === null || value === "" ? [] : [{ source: observation.sourceName, sourceEntityId: observation.sourceEntityId, value }];
    });
    if (new Set(values.map((item) => JSON.stringify(item.value))).size > 1) conflicts.push({ field, values });
  }
  return conflicts;
};
