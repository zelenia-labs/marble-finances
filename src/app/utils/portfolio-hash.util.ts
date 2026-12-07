import { MonthRecord } from '../store/finance.store';

function fnv1aUpdate(hash: number, str: string): number {
  let h = hash >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Computes a fast, deterministic FNV-1a 32-bit hash over sanitized portfolio state
 * without keeping duplicate deep clones in memory.
 */
export function computePortfolioHash(
  months: readonly MonthRecord[],
  marbleMultiplier: number,
  customColors: readonly string[],
): string {
  let hash = 0x811c9dc5;
  hash = fnv1aUpdate(hash, `m:${marbleMultiplier}|c:${customColors.join(',')}|n:${months.length}`);

  for (const month of months) {
    hash = fnv1aUpdate(
      hash,
      `|M:${month.id}:${month.date}:${month.grossAnnual}:${month.netAnnual}:${month.netMonthly}`,
    );

    for (const cat of month.assetCategories) {
      hash = fnv1aUpdate(hash, `|C:${cat.id}:${cat.label}:${cat.color}`);
      for (const asset of cat.assets) {
        const note = asset.note ? asset.note : '';
        hash = fnv1aUpdate(hash, `|A:${asset.id}:${asset.label}:${asset.val}:${note}`);
      }
    }

    for (const item of month.flow) {
      hash = fnv1aUpdate(
        hash,
        `|F:${item.id}:${item.label}:${item.val}:${item.color}:${item.type}:${item.parentCategory}`,
      );
    }

    for (const todo of month.actionItems) {
      hash = fnv1aUpdate(hash, `|T:${todo.id}:${todo.label.trim()}:${todo.completed ? 1 : 0}`);
    }
  }

  return hash.toString(16).padStart(8, '0');
}
