import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asAnon, asUser, createDatabase } from './harness';

const alice = '00000000-0000-4000-8000-00000000000a';
const bob = '00000000-0000-4000-8000-00000000000b';

let db: PGlite;
let dog: string;

beforeAll(async () => {
  db = await createDatabase();
  await db.exec(`insert into auth.users (id) values ('${alice}'), ('${bob}');`);
  dog = (
    await asUser(db, alice, async () => (await db.query<{ id: string }>(`insert into public.dogs (name) values ('Pickles') returning id`)).rows[0]!)
  ).id;
});

afterAll(async () => {
  await db.close();
});

async function makeGoal(unit: string | null, metric: string, target: number, quick: number | null) {
  return asUser(db, alice, async () => {
    const goal = await db.query<{ id: string }>(
      `insert into public.goals (dog_id, label, metric, unit, target_value, quick_amount, period)
       values ($1, 'Walk', $2, $3, $4, $5, 'daily') returning id`,
      [dog, metric, unit, target, quick],
    );
    const id = goal.rows[0]!.id;
    for (const value of [25, 45, 30]) {
      await db.query(`insert into public.entries (dog_id, goal_id, metric, value) values ($1, $2, $3, $4)`, [dog, id, metric, value]);
    }
    return id;
  });
}

const convert = (user: string, goal: string, to: string) =>
  asUser(db, user, () => db.query(`select public.convert_goal_time_unit($1, $2)`, [goal, to]));

async function snapshot(goal: string) {
  return asUser(db, alice, async () => {
    const g = await db.query<{ unit: string; metric: string; target_value: string; quick_amount: string | null }>(
      `select unit, metric, target_value, quick_amount from public.goals where id = $1`,
      [goal],
    );
    const e = await db.query<{ value: string; metric: string }>(`select value, metric from public.entries where goal_id = $1 order by value`, [goal]);
    return { goal: g.rows[0]!, entries: e.rows.map((r) => ({ value: Number(r.value), metric: r.metric })) };
  });
}

describe('convert_goal_time_unit', () => {
  it('converts target, usual amount, entries and metric from minutes to hours and back', async () => {
    const goal = await makeGoal('minutes', 'walk_minutes', 60, 30);

    await convert(alice, goal, 'hours');
    const hours = await snapshot(goal);
    expect(hours.goal.unit).toBe('hours');
    expect(hours.goal.metric).toBe('walk_hours');
    expect(Number(hours.goal.target_value)).toBe(1);
    expect(Number(hours.goal.quick_amount)).toBe(0.5);
    expect(hours.entries).toEqual([
      { value: 0.4167, metric: 'walk_hours' },
      { value: 0.5, metric: 'walk_hours' },
      { value: 0.75, metric: 'walk_hours' },
    ]);

    await convert(alice, goal, 'minutes');
    const back = await snapshot(goal);
    expect(back.goal.unit).toBe('minutes');
    expect(back.goal.metric).toBe('walk_minutes');
    expect(Number(back.goal.target_value)).toBe(60);
    expect(Number(back.goal.quick_amount)).toBe(30);
    expect(back.entries.map((e) => Math.round(e.value))).toEqual([25, 30, 45]);
  });

  it('keeps a missing usual amount missing and leaves custom metric keys alone', async () => {
    const goal = await makeGoal('Hours', 'custom_swim', 2, null);
    await convert(alice, goal, 'minutes');
    const result = await snapshot(goal);
    expect(result.goal.unit).toBe('minutes');
    expect(result.goal.metric).toBe('custom_swim');
    expect(Number(result.goal.target_value)).toBe(120);
    expect(result.goal.quick_amount).toBeNull();
  });

  it('does nothing when the goal is already in that unit', async () => {
    const goal = await makeGoal('minutes', 'walk_minutes', 60, 30);
    await convert(alice, goal, 'minutes');
    const result = await snapshot(goal);
    expect(Number(result.goal.target_value)).toBe(60);
    expect(result.entries.map((e) => e.value)).toEqual([25, 30, 45]);
  });

  it('refuses goals counted another way, and units other than minutes or hours', async () => {
    const times = await makeGoal('times', 'walk_times', 2, 1);
    await expect(convert(alice, times, 'hours')).rejects.toThrow(/minutes or hours/);
    const none = await makeGoal(null, 'custom_x', 2, null);
    await expect(convert(alice, none, 'minutes')).rejects.toThrow(/minutes or hours/);
    const minutes = await makeGoal('minutes', 'walk_minutes', 60, 30);
    await expect(convert(alice, minutes, 'days')).rejects.toThrow(/must be minutes or hours/);
    expect((await snapshot(times)).goal.unit).toBe('times');
  });

  it("cannot touch another owner's goal", async () => {
    const goal = await makeGoal('minutes', 'walk_minutes', 60, 30);
    await expect(convert(bob, goal, 'hours')).rejects.toThrow(/Goal not found/);
    expect((await snapshot(goal)).goal.unit).toBe('minutes');
  });

  it('is not available to anonymous visitors', async () => {
    const goal = await makeGoal('minutes', 'walk_minutes', 60, 30);
    await expect(asAnon(db, () => db.query(`select public.convert_goal_time_unit($1, 'hours')`, [goal]))).rejects.toThrow(/permission denied/);
  });
});
