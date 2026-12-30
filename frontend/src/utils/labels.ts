import type { ChecklistItem } from '@/types';

/** Tags and mistakes are stored as comma-separated text. */
export function splitLabels(text: string | null | undefined): string[] {
  return [...new Set((text ?? '').split(',').map(label => label.trim()).filter(Boolean))];
}

export function parseChecklist(json: string | null | undefined): ChecklistItem[] {
  if (!json) return [];
  try {
    const items: unknown = JSON.parse(json);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}
