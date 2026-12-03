import type { GoalSource } from './goals';

export type GoalPeriod = 'daily' | 'weekly';
export type GoalStatus = 'active' | 'paused' | 'archived';

/** A goal as stored for one dog. targetValue is the minimum to reach per period. */
export interface DogGoal {
  id: string;
  dogId: string;
  label: string;
  metric: string;
  unit: string | null;
  targetValue: number;
  /** One typical log, for the one-tap button. Null when the goal has no quick button. */
  quickAmount: number | null;
  period: GoalPeriod;
  source: GoalSource;
  prescribedBy: string | null;
  startDate: string;
  endDate: string | null;
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
}

/** What the goal form holds: raw text, nothing parsed yet. */
export interface GoalFormInput {
  label: string;
  metric: string;
  unit: string;
  target: string;
  /** Usual amount for the one-tap button. Empty means none. */
  quickAmount: string;
  period: GoalPeriod;
  source: GoalSource;
  prescribedBy: string;
  status: GoalStatus;
}

/** A goal's editable fields, cleaned and ready to save. */
export interface GoalValues {
  label: string;
  metric: string;
  unit: string | null;
  targetValue: number;
  quickAmount: number | null;
  period: GoalPeriod;
  source: GoalSource;
  prescribedBy: string | null;
  status: GoalStatus;
}

export interface GoalFormErrors {
  label?: string;
  unit?: string;
  target?: string;
  quickAmount?: string;
  prescribedBy?: string;
}

/** A ready-made activity to start a goal from. All of these are things a wearable could measure. */
export interface GoalTemplate {
  key: string;
  label: string;
  metric: string;
  unit: string;
  defaultTarget: number;
  /** Starting usual amount for the one-tap button. Left out when amounts vary too much. */
  defaultQuickAmount?: number;
  period: GoalPeriod;
}

export const GOAL_TEMPLATES: readonly GoalTemplate[] = [
  { key: 'walk', label: 'Daily walk', metric: 'walk_minutes', unit: 'minutes', defaultTarget: 60, defaultQuickAmount: 30, period: 'daily' },
  { key: 'steps', label: 'Daily steps', metric: 'steps', unit: 'steps', defaultTarget: 8000, period: 'daily' },
  { key: 'play', label: 'Active play', metric: 'play_minutes', unit: 'minutes', defaultTarget: 30, defaultQuickAmount: 15, period: 'daily' },
  { key: 'sleep', label: 'Sleep', metric: 'sleep_hours', unit: 'hours', defaultTarget: 12, period: 'daily' },
  { key: 'meals', label: 'Meals', metric: 'meals', unit: 'meals', defaultTarget: 2, defaultQuickAmount: 1, period: 'daily' },
  { key: 'medication', label: 'Medication doses', metric: 'medication_doses', unit: 'doses', defaultTarget: 1, defaultQuickAmount: 1, period: 'daily' },
] as const;

export const MAX_GOAL_LABEL_LENGTH = 80;
export const MAX_GOAL_UNIT_LENGTH = 20;
export const MAX_PRESCRIBER_LENGTH = 120;
export const MAX_METRIC_LENGTH = 40;
export const MAX_GOAL_TARGET = 1_000_000;

/** Turns a custom goal's name into a metric key such as "custom_swim_time". */
export function customMetricFor(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `custom_${slug || 'goal'}`.slice(0, MAX_METRIC_LENGTH).replace(/_+$/, '');
}

/** The form's starting values for a template, or for a blank custom goal when template is null. */
export function formInputFromTemplate(template: GoalTemplate | null): GoalFormInput {
  return {
    label: template?.label ?? '',
    metric: template?.metric ?? '',
    unit: template?.unit ?? '',
    target: template ? String(template.defaultTarget) : '',
    quickAmount: template?.defaultQuickAmount !== undefined ? String(template.defaultQuickAmount) : '',
    period: template?.period ?? 'daily',
    source: 'self',
    prescribedBy: '',
    status: 'active',
  };
}

/** The form's starting values for editing a saved goal. */
export function formInputFromGoal(goal: DogGoal): GoalFormInput {
  return {
    label: goal.label,
    metric: goal.metric,
    unit: goal.unit ?? '',
    target: String(goal.targetValue),
    quickAmount: goal.quickAmount === null ? '' : String(goal.quickAmount),
    period: goal.period,
    source: goal.source,
    prescribedBy: goal.prescribedBy ?? '',
    status: goal.status,
  };
}

/** The most decimal places a target may have. Matches how targets are displayed. */
export const MAX_TARGET_DECIMALS = 2;

/**
 * Reads a typed number such as "60", "8,000", "1.5" or "1,5".
 *
 * A comma followed by exactly three digits is a thousands separator ("1,500" is 1500).
 * Any other single comma is a decimal comma ("1,5" is 1.5), as typed on keyboards that
 * use one. Returns null for anything else, including more than two decimal places.
 */
export function parseTarget(text: string): number | null {
  const trimmed = text.trim();
  let normalized: string;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(trimmed)) {
    normalized = trimmed.replace(/,/g, '');
  } else if (/^\d+,\d+$/.test(trimmed)) {
    normalized = trimmed.replace(',', '.');
  } else {
    normalized = trimmed;
  }
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const decimals = normalized.split('.')[1]?.length ?? 0;
  if (decimals > MAX_TARGET_DECIMALS) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** True for text that is a number but has more decimal places than a target allows. */
function hasTooManyDecimals(text: string): boolean {
  return /^\d+[.,]\d{3,}$/.test(text.trim()) && !/^\d{1,3}(,\d{3})+$/.test(text.trim());
}

export function validateGoal(input: GoalFormInput): GoalFormErrors {
  const errors: GoalFormErrors = {};
  const label = input.label.trim();
  const unit = input.unit.trim();
  const prescribedBy = input.prescribedBy.trim();

  if (label.length === 0) errors.label = 'Give the goal a name.';
  else if (label.length > MAX_GOAL_LABEL_LENGTH) errors.label = `Use ${MAX_GOAL_LABEL_LENGTH} characters or fewer.`;

  if (unit.length > MAX_GOAL_UNIT_LENGTH) errors.unit = `Use ${MAX_GOAL_UNIT_LENGTH} characters or fewer.`;

  const target = parseTarget(input.target);
  if (input.target.trim().length === 0) errors.target = 'Enter a target.';
  else if (target === null) {
    errors.target = hasTooManyDecimals(input.target)
      ? `Use at most ${MAX_TARGET_DECIMALS} decimal places.`
      : 'Enter a number, for example 60.';
  }
  else if (target <= 0) errors.target = 'The target must be more than zero.';
  else if (target > MAX_GOAL_TARGET) errors.target = 'That number is too large.';

  if (input.quickAmount.trim().length > 0) {
    const quick = parseTarget(input.quickAmount);
    if (quick === null) errors.quickAmount = 'Enter a number, for example 30, or leave it empty.';
    else if (quick <= 0) errors.quickAmount = 'The usual amount must be more than zero.';
    else if (quick > MAX_GOAL_TARGET) errors.quickAmount = 'That number is too large.';
  }

  if (input.source === 'vet' && prescribedBy.length > MAX_PRESCRIBER_LENGTH) {
    errors.prescribedBy = `Use ${MAX_PRESCRIBER_LENGTH} characters or fewer.`;
  }

  return errors;
}

/** Cleans form text for saving. Call only after validateGoal finds no errors. */
export function parseGoalInput(input: GoalFormInput): GoalValues {
  const label = input.label.trim();
  const unit = input.unit.trim();
  const prescribedBy = input.prescribedBy.trim();
  return {
    label,
    metric: input.metric.trim() || customMetricFor(label),
    unit: unit.length > 0 ? unit : null,
    targetValue: parseTarget(input.target) ?? 0,
    quickAmount: input.quickAmount.trim().length > 0 ? parseTarget(input.quickAmount) : null,
    period: input.period,
    source: input.source,
    // The database only allows a prescriber on vet-set goals.
    prescribedBy: input.source === 'vet' && prescribedBy.length > 0 ? prescribedBy : null,
    status: input.status,
  };
}

/** 8000 becomes "8,000" and 1.50 becomes "1.5". */
export function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const [whole = '0', fraction] = String(rounded).split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${withCommas}.${fraction}` : withCommas;
}

export function singular(unit: string): string {
  return unit.length > 1 && unit.endsWith('s') && !unit.endsWith('ss') ? unit.slice(0, -1) : unit;
}

/** Plain-language target, such as "60 minutes per day" or "1 dose per day". */
export function formatGoalTarget(goal: Pick<DogGoal, 'targetValue' | 'unit' | 'period'>): string {
  const amount = formatNumber(goal.targetValue);
  const unit = goal.unit ? ` ${goal.targetValue === 1 ? singular(goal.unit) : goal.unit}` : '';
  return `${amount}${unit} per ${goal.period === 'daily' ? 'day' : 'week'}`;
}

/** Who set the goal, for display: "Set by you" or "Set by your vet (Dr. Lee)". */
export function describeGoalSource(goal: Pick<DogGoal, 'source' | 'prescribedBy'>): string {
  if (goal.source === 'self') return 'Set by you';
  return goal.prescribedBy ? `Set by your vet (${goal.prescribedBy})` : 'Set by your vet';
}

const SHORT_UNITS: Record<string, string> = { minutes: 'min', minute: 'min', hours: 'hr', hour: 'hr' };

/** The one-tap button's label, such as "+30 min" or "+1 meal". Null when the goal has no usual amount. */
export function formatQuickLabel(goal: Pick<DogGoal, 'quickAmount' | 'unit'>): string | null {
  if (goal.quickAmount === null) return null;
  const amount = formatNumber(goal.quickAmount);
  if (!goal.unit) return `+${amount}`;
  const unit = SHORT_UNITS[goal.unit.toLowerCase()] ?? (goal.quickAmount === 1 ? singular(goal.unit) : goal.unit);
  return `+${amount} ${unit}`;
}

/**
 * Sizes for the edit screen's adjust buttons ("-30", "-15", "+15", "+30" for minutes). Chosen by unit so
 * the buttons suit the amount; the first size is also the stepper's step.
 */
export function adjustSteps(unit: string | null): number[] {
  switch ((unit ?? '').toLowerCase()) {
    case 'minutes':
    case 'minute':
      return [15, 30];
    case 'hours':
    case 'hour':
      return [0.5, 1];
    case 'steps':
    case 'step':
      return [500, 1000];
    default:
      return [1];
  }
}

/** A value moved by `delta`, kept to two decimals and never below zero or above the largest allowed number. */
export function adjustValue(value: number, delta: number): number {
  const next = Math.round((value + delta) * 100) / 100;
  return Math.min(MAX_GOAL_TARGET, Math.max(0, next));
}
