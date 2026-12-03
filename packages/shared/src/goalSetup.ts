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
  /** Other ways to count this activity, with starting values for each. The template's own unit is the default. */
  alternatives?: Partial<Record<GoalMeasure, { target: number; quickAmount?: number }>>;
}

/** How a goal is counted: a number of times, or time spent in minutes or in hours. */
export type GoalMeasure = 'times' | 'minutes' | 'hours' | 'other';

export const GOAL_TEMPLATES: readonly GoalTemplate[] = [
  {
    key: 'walk', label: 'Daily walk', metric: 'walk_minutes', unit: 'minutes', defaultTarget: 60, defaultQuickAmount: 30, period: 'daily',
    alternatives: { hours: { target: 1, quickAmount: 0.5 }, times: { target: 2, quickAmount: 1 } },
  },
  { key: 'steps', label: 'Daily steps', metric: 'steps', unit: 'steps', defaultTarget: 8000, period: 'daily' },
  {
    key: 'play', label: 'Active play', metric: 'play_minutes', unit: 'minutes', defaultTarget: 30, defaultQuickAmount: 15, period: 'daily',
    alternatives: { hours: { target: 0.5, quickAmount: 0.25 }, times: { target: 2, quickAmount: 1 } },
  },
  {
    key: 'sleep', label: 'Sleep', metric: 'sleep_hours', unit: 'hours', defaultTarget: 12, period: 'daily',
    alternatives: { minutes: { target: 720 } },
  },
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

/** The measures a template can be counted in, in the order times, minutes, hours. Empty when its unit is fixed. */
export function templateMeasures(template: GoalTemplate): GoalMeasure[] {
  if (!template.alternatives) return [];
  const own = measureOfUnit(template.unit);
  return MEASURE_ORDER.filter((m) => m === own || template.alternatives?.[m] !== undefined);
}

/** A template's starting target and usual amount when counted the given way, or null if it cannot be. */
export function templateDefaults(template: GoalTemplate, measure: GoalMeasure): { target: number; quickAmount?: number } | null {
  if (measure === measureOfUnit(template.unit)) {
    return template.defaultQuickAmount !== undefined
      ? { target: template.defaultTarget, quickAmount: template.defaultQuickAmount }
      : { target: template.defaultTarget };
  }
  return template.alternatives?.[measure] ?? null;
}

/**
 * The form's starting values for a template, or for a blank custom goal when template is null.
 * `measure` picks another way to count the template (hours instead of minutes); it falls back to the template's own.
 */
export function formInputFromTemplate(template: GoalTemplate | null, measure?: GoalMeasure): GoalFormInput {
  const chosen = template && measure ? templateDefaults(template, measure) : null;
  const usedMeasure = template && chosen && measure ? measure : template ? measureOfUnit(template.unit) : 'other';
  const defaults = template ? (chosen ?? templateDefaults(template, usedMeasure)) : null;
  const unit = template ? (usedMeasure === 'other' ? template.unit : unitForMeasure(usedMeasure)) : '';
  return {
    label: template?.label ?? '',
    metric: template ? retargetMetric(template.metric, usedMeasure) : '',
    unit,
    target: defaults ? formatAmount(defaults.target, unit) : '',
    quickAmount: defaults?.quickAmount !== undefined ? formatAmount(defaults.quickAmount, unit) : '',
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
    target: formatAmount(goal.targetValue, goal.unit),
    quickAmount: goal.quickAmount === null ? '' : formatAmount(goal.quickAmount, goal.unit),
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

  const target = parseAmount(input.target, input.unit);
  if (input.target.trim().length === 0) errors.target = 'Enter a target.';
  else if (target === null) {
    errors.target = isHours(input.unit)
      ? 'Enter hours and minutes, like 1:30.'
      : hasTooManyDecimals(input.target)
        ? `Use at most ${MAX_TARGET_DECIMALS} decimal places.`
        : 'Enter a number, for example 60.';
  }
  else if (target <= 0) errors.target = 'The target must be more than zero.';
  else if (target > MAX_GOAL_TARGET) errors.target = 'That number is too large.';

  if (input.quickAmount.trim().length > 0) {
    const quick = parseAmount(input.quickAmount, input.unit);
    if (quick === null) {
      errors.quickAmount = isHours(input.unit)
        ? 'Enter hours and minutes, like 0:30, or leave it empty.'
        : 'Enter a number, for example 30, or leave it empty.';
    }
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
    targetValue: parseAmount(input.target, input.unit) ?? 0,
    quickAmount: input.quickAmount.trim().length > 0 ? parseAmount(input.quickAmount, input.unit) : null,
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
  const amount = formatAmount(goal.targetValue, goal.unit);
  const unit = goal.unit ? ` ${goal.targetValue === 1 && !isHours(goal.unit) ? singular(goal.unit) : goal.unit}` : '';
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
  const amount = formatAmount(goal.quickAmount, goal.unit);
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
    case 'times':
    case 'time':
      return [1];
    default:
      return [1];
  }
}

/**
 * A value moved by `delta`, kept to four decimals (so quarter-hours and minutes held as hours stay exact)
 * and never below zero or above the largest allowed number.
 */
export function adjustValue(value: number, delta: number): number {
  const next = Math.round((value + delta) * 10_000) / 10_000;
  return Math.min(MAX_GOAL_TARGET, Math.max(0, next));
}

const MEASURE_ORDER: readonly GoalMeasure[] = ['times', 'minutes', 'hours'];

/** How a unit is counted: "minutes" and "hours" are time; "times" is a count; anything else is "other". */
export function measureOfUnit(unit: string | null | undefined): GoalMeasure {
  switch ((unit ?? '').trim().toLowerCase()) {
    case 'minutes':
    case 'minute':
      return 'minutes';
    case 'hours':
    case 'hour':
      return 'hours';
    case 'times':
    case 'time':
      return 'times';
    default:
      return 'other';
  }
}

/** The unit text a measure is stored as. "other" has no fixed unit, so it is empty for the owner to fill in. */
export function unitForMeasure(measure: GoalMeasure): string {
  return measure === 'other' ? '' : measure;
}

/** True for the two time measures, which can be converted into each other without losing meaning. */
export function isTimeMeasure(measure: GoalMeasure): measure is 'minutes' | 'hours' {
  return measure === 'minutes' || measure === 'hours';
}

function isHours(unit: string | null | undefined): boolean {
  return measureOfUnit(unit) === 'hours';
}

/**
 * Moves a metric key to another measure: "walk_minutes" becomes "walk_hours". Keys that do not end in
 * a measure, such as "steps" or "custom_swim", are left alone.
 */
export function retargetMetric(metric: string, measure: GoalMeasure): string {
  if (measure === 'other') return metric;
  return metric.replace(/_(minutes|hours|times)$/, `_${measure}`);
}

/** Converts a time between minutes and hours. Hours keep four decimals, so whole minutes survive a round trip. */
export function convertTimeValue(value: number, from: 'minutes' | 'hours', to: 'minutes' | 'hours'): number {
  if (from === to) return value;
  return to === 'hours' ? Math.round((value / 60) * 10_000) / 10_000 : Math.round(value * 60 * 100) / 100;
}

const HOURS_AND_MINUTES = /^(\d{1,4}):([0-5]\d)$/;

/**
 * Reads an amount typed for a unit. For hours it accepts hours and minutes ("1:30", "0:45") as well as a
 * plain number of hours ("1.5"); for anything else it reads a plain number ("30", "1,5"). Null if unreadable.
 */
export function parseAmount(text: string, unit: string | null | undefined): number | null {
  if (!isHours(unit)) return parseTarget(text);
  const match = HOURS_AND_MINUTES.exec(text.trim());
  if (match) return Math.round((Number(match[1]) + Number(match[2]) / 60) * 10_000) / 10_000;
  return parseTarget(text);
}

/** An amount as people read it for a unit: hours as "1:30" (to the nearest minute), anything else as a number. */
export function formatAmount(value: number, unit: string | null | undefined): string {
  if (!isHours(unit)) return formatNumber(value);
  const minutes = Math.round(value * 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}
