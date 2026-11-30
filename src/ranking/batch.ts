export const BATCH_SIZE = 150

export function batchesOf<T>(items: readonly T[], size: number = BATCH_SIZE): T[][] {
  if (size < 1) throw new Error(`batch size must be at least 1, got ${size}`)
  const batches: T[][] = []
  for (let start = 0; start < items.length; start += size) {
    batches.push(items.slice(start, start + size))
  }
  return batches
}
