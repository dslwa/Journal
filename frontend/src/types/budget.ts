import type { UUID } from './index';

export type BudgetSection = 'INCOME' | 'BUSINESS' | 'PERSONAL' | 'SAVING';

export interface BudgetEntry { section: BudgetSection; name: string; amount: number }

/** `month` is always "yyyy-MM" */
export interface BudgetMonth { month: string; entries: BudgetEntry[] }

export interface MonthAmount { month: string; amount: number }

/** Extra details of a savings pot; its deposits are the SAVING entries with the same name. */
export interface SavingsPot {
  id: UUID;
  name: string;
  /** Put in before the first budget month */
  opening: number;
  target: number | null;
  /** Worth at the end of a month, oldest first */
  values: MonthAmount[];
}

export interface Budget { months: BudgetMonth[]; goals: MonthAmount[]; pots: SavingsPot[] }
