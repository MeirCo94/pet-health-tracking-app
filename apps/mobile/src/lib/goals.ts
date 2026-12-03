import type { DogGoal, GoalPeriod, GoalSource, GoalStatus, GoalValues } from '@watchdog/shared';
import { countGoalEntries } from './entries';
import { supabase } from './supabase';

interface GoalRow {
  id: string;
  dog_id: string;
  label: string;
  metric: string;
  unit: string | null;
  target_value: number | string;
  quick_amount: number | string | null;
  period: GoalPeriod;
  source: GoalSource;
  prescribed_by: string | null;
  start_date: string;
  end_date: string | null;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

const COLUMNS =
  'id, dog_id, label, metric, unit, target_value, quick_amount, period, source, prescribed_by, start_date, end_date, status, created_at, updated_at';

function toGoal(row: GoalRow): DogGoal {
  return {
    id: row.id,
    dogId: row.dog_id,
    label: row.label,
    metric: row.metric,
    unit: row.unit,
    // numeric columns can arrive as strings, so convert explicitly
    targetValue: Number(row.target_value),
    quickAmount: row.quick_amount === null ? null : Number(row.quick_amount),
    period: row.period,
    source: row.source,
    prescribedBy: row.prescribed_by,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(values: GoalValues) {
  return {
    label: values.label,
    metric: values.metric,
    unit: values.unit,
    target_value: values.targetValue,
    quick_amount: values.quickAmount,
    period: values.period,
    source: values.source,
    prescribed_by: values.prescribedBy,
    status: values.status,
  };
}

function normalizeUnit(unit: string | null): string {
  return (unit ?? '').trim().toLowerCase();
}

/**
 * Switches a time goal between minutes and hours. Its target, usual amount and every logged entry are
 * converted together, so nothing is lost. Run it before saving other changes to the goal.
 */
export async function convertGoalTimeUnit(id: string, to: 'minutes' | 'hours'): Promise<void> {
  const { error } = await supabase.rpc('convert_goal_time_unit', { p_goal: id, p_to: to });
  if (error) throw new Error(error.message);
}

/** Active and paused goals for one dog, oldest first. Archived goals are left out. */
export async function listGoals(dogId: string): Promise<DogGoal[]> {
  const { data, error } = await supabase
    .from('goals')
    .select(COLUMNS)
    .eq('dog_id', dogId)
    .neq('status', 'archived')
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as GoalRow[]).map(toGoal);
}

/** Returns null when the goal does not exist or belongs to someone else. */
export async function getGoal(id: string): Promise<DogGoal | null> {
  const { data, error } = await supabase.from('goals').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toGoal(data as GoalRow) : null;
}

export async function createGoal(dogId: string, values: GoalValues): Promise<DogGoal> {
  const { data, error } = await supabase
    .from('goals')
    .insert({ dog_id: dogId, ...toRow(values) })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return toGoal(data as GoalRow);
}

/**
 * Saves changes to a goal. The unit cannot change once activity is logged, because saved amounts
 * are not converted: 30 minutes would turn into 30 hours.
 */
export async function updateGoal(id: string, values: GoalValues): Promise<DogGoal> {
  const current = await getGoal(id);
  if (current && normalizeUnit(current.unit) !== normalizeUnit(values.unit) && (await countGoalEntries(id)) > 0) {
    throw new Error('The unit cannot change once activity is logged. Add a new goal with the unit you want instead.');
  }
  const { data, error } = await supabase.from('goals').update(toRow(values)).eq('id', id).select(COLUMNS).single();
  if (error) throw new Error(error.message);
  return toGoal(data as GoalRow);
}

/** Entries logged against the goal are kept, with their goal link cleared. */
export async function deleteGoal(id: string): Promise<void> {
  const { error } = await supabase.from('goals').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
