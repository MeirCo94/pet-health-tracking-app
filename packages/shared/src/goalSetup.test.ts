import { describe, expect, it } from 'vitest';
import {
  customMetricFor,
  describeGoalSource,
  formatGoalTarget,
  formatNumber,
  formInputFromGoal,
  formInputFromTemplate,
  adjustSteps,
  adjustValue,
  formatAmount,
  measureOfUnit,
  parseAmount,
  maskTimeInput,
  retargetMetric,
  templateDefaults,
  templateMeasures,
  unitForMeasure,
  formatQuickLabel,
  GOAL_TEMPLATES,
  parseGoalInput,
  parseTarget,
  validateGoal,
  type DogGoal,
  type GoalFormInput,
} from './goalSetup';

const walk = GOAL_TEMPLATES[0]!;
const valid: GoalFormInput = formInputFromTemplate(walk, 'times');

describe('GOAL_TEMPLATES', () => {
  it('has unique keys and metrics, all with positive defaults that pass validation', () => {
    expect(new Set(GOAL_TEMPLATES.map((t) => t.key)).size).toBe(GOAL_TEMPLATES.length);
    expect(new Set(GOAL_TEMPLATES.map((t) => t.metric)).size).toBe(GOAL_TEMPLATES.length);
    for (const t of GOAL_TEMPLATES) {
      expect(validateGoal(formInputFromTemplate(t))).toEqual({});
    }
  });
});

describe('formInputFromTemplate', () => {
  it('fills the form from a template, owner-set and active', () => {
    expect(formInputFromTemplate(walk)).toEqual({
      label: 'Daily walk',
      metric: 'walk_minutes',
      unit: 'minutes',
      target: '01:00',
      quickAmount: '00:30',
      period: 'daily',
      source: 'self',
      prescribedBy: '',
      status: 'active',
    });
  });

  it('starts a custom goal blank', () => {
    const blank = formInputFromTemplate(null);
    expect(blank.label).toBe('');
    expect(blank.metric).toBe('');
    expect(blank.target).toBe('');
  });
});

describe('customMetricFor', () => {
  it('makes a safe key from the name', () => {
    expect(customMetricFor('Swim time!')).toBe('custom_swim_time');
    expect(customMetricFor('  Fetch / frisbee  ')).toBe('custom_fetch_frisbee');
  });

  it('falls back when the name has no letters or digits', () => {
    expect(customMetricFor('!!!')).toBe('custom_goal');
  });

  it('stays within the database length limit', () => {
    const metric = customMetricFor('a'.repeat(100));
    expect(metric.length).toBeLessThanOrEqual(40);
    expect(metric.endsWith('_')).toBe(false);
  });
});

describe('parseTarget', () => {
  it.each([
    ['60', 60],
    [' 1.5 ', 1.5],
    ['8,000', 8000],
    ['0', 0],
    ['1,5', 1.5],
    ['0,25', 0.25],
    ['12,34', 12.34],
    ['1,500', 1500],
    ['1,234,567', 1234567],
    ['1,500.5', 1500.5],
  ])('reads %s', (text, expected) => {
    expect(parseTarget(text)).toBe(expected);
  });

  it.each(['', 'abc', '-5', '1e3', '1.', '.5', '5 minutes', '1.2.3', '0.004', '1,2345', '1,5,0', '12,34,5', ',5', '1,000,00'])('rejects %s', (text) => {
    expect(parseTarget(text)).toBeNull();
  });
});

describe('validateGoal', () => {
  it('saves a decimal comma as a decimal, not as a larger whole number', () => {
    expect(validateGoal({ ...valid, target: '1,5' })).toEqual({});
    expect(parseGoalInput({ ...valid, target: '1,5' }).targetValue).toBe(1.5);
  });

  it('rejects targets with more decimal places than can be shown', () => {
    expect(validateGoal({ ...valid, target: '0.004' }).target).toMatch(/decimal places/);
    expect(validateGoal({ ...valid, target: '1,2345' }).target).toMatch(/decimal places/);
    expect(validateGoal({ ...valid, target: 'abc' }).target).toMatch(/number/);
  });

  it('accepts a template goal', () => {
    expect(validateGoal(valid)).toEqual({});
  });

  it('requires a name', () => {
    expect(validateGoal({ ...valid, label: '  ' }).label).toMatch(/name/);
  });

  it('limits name, unit and prescriber length', () => {
    expect(validateGoal({ ...valid, label: 'x'.repeat(81) }).label).toMatch(/80/);
    expect(validateGoal({ ...valid, unit: 'x'.repeat(21) }).unit).toMatch(/20/);
    expect(validateGoal({ ...valid, source: 'vet', prescribedBy: 'x'.repeat(121) }).prescribedBy).toMatch(/120/);
  });

  it('ignores a long prescriber on a self-set goal because it will not be saved', () => {
    expect(validateGoal({ ...valid, source: 'self', prescribedBy: 'x'.repeat(500) })).toEqual({});
  });

  it('checks the target', () => {
    expect(validateGoal({ ...valid, target: '' }).target).toMatch(/Enter a target/);
    expect(validateGoal({ ...valid, target: 'lots' }).target).toMatch(/number/);
    expect(validateGoal({ ...valid, target: '0' }).target).toMatch(/more than zero/);
    expect(validateGoal({ ...valid, target: '1000001' }).target).toMatch(/too large/);
    expect(validateGoal({ ...valid, target: '1000000' })).toEqual({});
  });
});

describe('parseGoalInput', () => {
  it('cleans a template goal', () => {
    expect(parseGoalInput(formInputFromTemplate(walk))).toEqual({
      label: 'Daily walk',
      metric: 'walk_minutes',
      unit: 'minutes',
      targetValue: 60,
      quickAmount: 30,
      period: 'daily',
      source: 'self',
      prescribedBy: null,
      status: 'active',
    });
  });

  it('derives a metric for a custom goal and turns a blank unit into null', () => {
    const values = parseGoalInput({ ...formInputFromTemplate(null), label: ' Swim time ', target: '15', unit: ' ' });
    expect(values.metric).toBe('custom_swim_time');
    expect(values.unit).toBeNull();
    expect(values.label).toBe('Swim time');
  });

  it('keeps the prescriber on vet goals and drops it on self goals', () => {
    expect(parseGoalInput({ ...valid, source: 'vet', prescribedBy: ' Dr. Lee ' }).prescribedBy).toBe('Dr. Lee');
    expect(parseGoalInput({ ...valid, source: 'vet', prescribedBy: '  ' }).prescribedBy).toBeNull();
    expect(parseGoalInput({ ...valid, source: 'self', prescribedBy: 'Dr. Lee' }).prescribedBy).toBeNull();
  });

  it('reads comma-separated targets', () => {
    expect(parseGoalInput({ ...valid, target: '8,000' }).targetValue).toBe(8000);
  });
});

describe('formatNumber', () => {
  it.each([
    [60, '60'],
    [8000, '8,000'],
    [1234567, '1,234,567'],
    [1.5, '1.5'],
    [2.456, '2.46'],
    [0.5, '0.5'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatNumber(value)).toBe(expected);
  });
});

describe('formatGoalTarget', () => {
  it('reads naturally for daily and weekly goals', () => {
    expect(formatGoalTarget({ targetValue: 60, unit: 'minutes', period: 'daily' })).toBe('01:00 hours per day');
    expect(formatGoalTarget({ targetValue: 7.5, unit: 'hours', period: 'daily' })).toBe('07:30 hours per day');
    expect(formatGoalTarget({ targetValue: 5, unit: 'walks', period: 'weekly' })).toBe('5 walks per week');
    expect(formatGoalTarget({ targetValue: 8000, unit: 'steps', period: 'daily' })).toBe('8,000 steps per day');
  });

  it('uses the singular unit for exactly one', () => {
    expect(formatGoalTarget({ targetValue: 1, unit: 'doses', period: 'daily' })).toBe('1 dose per day');
    expect(formatGoalTarget({ targetValue: 1, unit: 'glass', period: 'daily' })).toBe('1 glass per day');
    expect(formatGoalTarget({ targetValue: 1, unit: 'ss', period: 'daily' })).toBe('1 ss per day');
  });

  it('works without a unit', () => {
    expect(formatGoalTarget({ targetValue: 3, unit: null, period: 'weekly' })).toBe('3 per week');
  });
});

describe('describeGoalSource', () => {
  it('says who set the goal', () => {
    expect(describeGoalSource({ source: 'self', prescribedBy: null })).toBe('Set by you');
    expect(describeGoalSource({ source: 'vet', prescribedBy: null })).toBe('Set by your vet');
    expect(describeGoalSource({ source: 'vet', prescribedBy: 'Dr. Lee' })).toBe('Set by your vet (Dr. Lee)');
  });
});

describe('formInputFromGoal', () => {
  const saved: DogGoal = {
    id: 'g1',
    dogId: 'd1',
    label: 'Medication',
    metric: 'medication_doses',
    unit: null,
    targetValue: 2.5,
    quickAmount: null,
    period: 'weekly',
    source: 'vet',
    prescribedBy: 'Dr. Lee',
    startDate: '2026-11-18',
    endDate: null,
    status: 'paused',
    createdAt: '2026-11-18T10:00:00Z',
    updatedAt: '2026-11-18T10:00:00Z',
  };

  it('turns a saved goal back into form text', () => {
    expect(formInputFromGoal(saved)).toEqual({
      label: 'Medication',
      metric: 'medication_doses',
      unit: '',
      target: '2.5',
      quickAmount: '',
      period: 'weekly',
      source: 'vet',
      prescribedBy: 'Dr. Lee',
      status: 'paused',
    });
  });

  it('round-trips through validation and parsing', () => {
    const input = formInputFromGoal(saved);
    expect(validateGoal(input)).toEqual({});
    expect(parseGoalInput(input)).toMatchObject({ metric: 'medication_doses', targetValue: 2.5, prescribedBy: 'Dr. Lee', status: 'paused' });
  });
});

describe('usual amount', () => {
  it('is optional and empty means no quick button', () => {
    expect(validateGoal({ ...valid, quickAmount: '' })).toEqual({});
    expect(parseGoalInput({ ...valid, quickAmount: '  ' }).quickAmount).toBeNull();
  });

  it('reads a number, including a decimal comma', () => {
    expect(parseGoalInput({ ...valid, quickAmount: '25' }).quickAmount).toBe(25);
    expect(parseGoalInput({ ...valid, quickAmount: '0,5' }).quickAmount).toBe(0.5);
  });

  it('rejects text, zero and huge numbers', () => {
    expect(validateGoal({ ...valid, quickAmount: 'abc' }).quickAmount).toMatch(/number/);
    expect(validateGoal({ ...valid, quickAmount: '0' }).quickAmount).toMatch(/more than zero/);
    expect(validateGoal({ ...valid, quickAmount: '1000001' }).quickAmount).toMatch(/too large/);
  });

  it('starts from the template and round-trips a saved goal', () => {
    expect(formInputFromTemplate(walk).quickAmount).toBe('00:30');
    expect(formInputFromTemplate(GOAL_TEMPLATES.find((t) => t.key === 'steps')!).quickAmount).toBe('');
    expect(formInputFromTemplate(null).quickAmount).toBe('');
  });
});

describe('formatQuickLabel', () => {
  it('shows time as hh:mm, whether it is saved in minutes or hours', () => {
    expect(formatQuickLabel({ quickAmount: 30, unit: 'minutes' })).toBe('+00:30');
    expect(formatQuickLabel({ quickAmount: 0.5, unit: 'hours' })).toBe('+00:30');
  });

  it('uses the singular for one and the plain unit otherwise', () => {
    expect(formatQuickLabel({ quickAmount: 1, unit: 'meals' })).toBe('+1 meal');
    expect(formatQuickLabel({ quickAmount: 2, unit: 'meals' })).toBe('+2 meals');
    expect(formatQuickLabel({ quickAmount: 1500, unit: 'steps' })).toBe('+1,500 steps');
  });

  it('works without a unit and gives null without an amount', () => {
    expect(formatQuickLabel({ quickAmount: 3, unit: null })).toBe('+3');
    expect(formatQuickLabel({ quickAmount: null, unit: 'minutes' })).toBeNull();
  });
});

describe('adjustSteps and adjustValue', () => {
  it('suits the step sizes to the unit', () => {
    expect(adjustSteps('minutes')).toEqual([15, 30]);
    expect(adjustSteps('Hours')).toEqual([0.5, 1]);
    expect(adjustSteps('steps')).toEqual([500, 1000]);
    expect(adjustSteps('doses')).toEqual([1]);
    expect(adjustSteps(null)).toEqual([1]);
  });

  it('adds and subtracts without float noise, never below zero or above the maximum', () => {
    expect(adjustValue(30, 15)).toBe(45);
    expect(adjustValue(0.1, 0.2)).toBe(0.3);
    expect(adjustValue(10, -30)).toBe(0);
    expect(adjustValue(999_999, 30)).toBe(1_000_000);
  });
});

describe('measureOfUnit', () => {
  it('tells time, counts and everything else apart', () => {
    expect(measureOfUnit('minutes')).toBe('time');
    expect(measureOfUnit(' Minute ')).toBe('time');
    expect(measureOfUnit('hours')).toBe('time');
    expect(measureOfUnit('HOUR')).toBe('time');
    expect(measureOfUnit('times')).toBe('times');
    expect(measureOfUnit('doses')).toBe('other');
    expect(measureOfUnit('')).toBe('other');
    expect(measureOfUnit(null)).toBe('other');
  });

  it('has a stored unit for each measure and none for other', () => {
    expect(unitForMeasure('time')).toBe('minutes');
    expect(unitForMeasure('time', 'hours')).toBe('hours');
    expect(unitForMeasure('time', 'steps')).toBe('minutes');
    expect(unitForMeasure('times')).toBe('times');
    expect(unitForMeasure('other')).toBe('');
  });
});

describe('hours and minutes', () => {
  it('reads hh:mm and plain hours for an hours goal', () => {
    expect(parseAmount('01:30', 'hours')).toBe(1.5);
    expect(parseAmount('00:45', 'hours')).toBe(0.75);
    expect(parseAmount('12:00', 'hours')).toBe(12);
    expect(parseAmount('00:25', 'hours')).toBeCloseTo(0.4167, 4);
    expect(parseAmount('1.5', 'hours')).toBe(1.5);
    expect(parseAmount('2', 'hours')).toBe(2);
  });

  it('rejects minutes of 60 or more and a missing two-digit minute', () => {
    expect(parseAmount('01:60', 'hours')).toBeNull();
    expect(parseAmount('1:5', 'hours')).toBeNull();
    expect(parseAmount(':30', 'hours')).toBeNull();
    expect(parseAmount('abc', 'hours')).toBeNull();
  });

  it('reads time as hh:mm for minutes too, and returns it in the goal unit', () => {
    expect(parseAmount('00:45', 'minutes')).toBe(45);
    expect(parseAmount('01:30', 'minutes')).toBe(90);
    expect(parseAmount('1.5', 'minutes')).toBe(90);
    expect(parseAmount('01:60', 'minutes')).toBeNull();
  });

  it('reads only plain numbers for other units', () => {
    expect(parseAmount('45', 'steps')).toBe(45);
    expect(parseAmount('01:30', 'times')).toBeNull();
    expect(parseAmount('1,5', 'times')).toBe(1.5);
  });

  it('shows hours as hh:mm to the nearest minute and everything else as a number', () => {
    expect(formatAmount(1.5, 'hours')).toBe('01:30');
    expect(formatAmount(12, 'hours')).toBe('12:00');
    expect(formatAmount(0.4167, 'hours')).toBe('00:25');
    expect(formatAmount(0.9167, 'hours')).toBe('00:55');
    expect(formatAmount(59.99 / 60, 'hours')).toBe('01:00');
    expect(formatAmount(45, 'minutes')).toBe('00:45');
    expect(formatAmount(90, 'minutes')).toBe('01:30');
    expect(formatAmount(8000, 'steps')).toBe('8,000');
  });

  it('round-trips every whole minute, saved as minutes or as hours', () => {
    for (let minutes = 0; minutes <= 1440; minutes += 1) {
      expect(parseAmount(formatAmount(minutes, 'minutes'), 'minutes')).toBe(minutes);
      const hours = Math.round((minutes / 60) * 10_000) / 10_000;
      expect(parseAmount(formatAmount(hours, 'hours'), 'hours')).toBe(hours);
    }
  });

  it('validates an hours goal in hh:mm', () => {
    const sleep = formInputFromTemplate(GOAL_TEMPLATES.find((t) => t.key === 'sleep')!);
    expect(sleep.target).toBe('12:00');
    expect(validateGoal(sleep)).toEqual({});
    expect(validateGoal({ ...sleep, target: '01:99' }).target).toMatch(/hours and minutes/);
    expect(validateGoal({ ...sleep, quickAmount: 'x' }).quickAmount).toMatch(/hours and minutes/);
    expect(parseGoalInput({ ...sleep, target: '07:30', quickAmount: '00:30' })).toMatchObject({ targetValue: 7.5, quickAmount: 0.5 });
  });

  it('formats an hours goal for reading', () => {
    expect(formatGoalTarget({ targetValue: 1.5, unit: 'hours', period: 'daily' })).toBe('01:30 hours per day');
    expect(formatGoalTarget({ targetValue: 1, unit: 'hours', period: 'daily' })).toBe('01:00 hours per day');
    expect(formatGoalTarget({ targetValue: 1, unit: 'times', period: 'daily' })).toBe('1 time per day');
    expect(formatGoalTarget({ targetValue: 2, unit: 'times', period: 'weekly' })).toBe('2 times per week');
  });
});

describe('retargetMetric', () => {
  it('moves the unit suffix and leaves other keys alone', () => {
    expect(retargetMetric('walk_minutes', 'times')).toBe('walk_times');
    expect(retargetMetric('walk_times', 'minutes')).toBe('walk_minutes');
    expect(retargetMetric('sleep_hours', 'minutes')).toBe('sleep_minutes');
    expect(retargetMetric('steps', 'minutes')).toBe('steps');
    expect(retargetMetric('custom_swim', 'times')).toBe('custom_swim');
    expect(retargetMetric('walk_minutes', '')).toBe('walk_minutes');
  });
});

describe('sample defaults per measure', () => {
  const walkT = GOAL_TEMPLATES.find((t) => t.key === 'walk')!;
  const playT = GOAL_TEMPLATES.find((t) => t.key === 'play')!;
  const sleepT = GOAL_TEMPLATES.find((t) => t.key === 'sleep')!;
  const stepsT = GOAL_TEMPLATES.find((t) => t.key === 'steps')!;

  it('offers walk and play as a number of times or as time, and sleep only as time', () => {
    expect(templateMeasures(walkT)).toEqual(['times', 'time']);
    expect(templateMeasures(playT)).toEqual(['times', 'time']);
    expect(templateMeasures(sleepT)).toEqual([]);
  });

  it('has a fixed unit for steps, meals and medication', () => {
    expect(templateMeasures(stepsT)).toEqual([]);
    expect(templateMeasures(GOAL_TEMPLATES.find((t) => t.key === 'meals')!)).toEqual([]);
    expect(templateMeasures(GOAL_TEMPLATES.find((t) => t.key === 'medication')!)).toEqual([]);
  });

  it('starts each measure with a sensible target and usual amount', () => {
    expect(templateDefaults(walkT, 'time')).toEqual({ target: 60, quickAmount: 30 });
    expect(templateDefaults(walkT, 'times')).toEqual({ target: 2, quickAmount: 1 });
    expect(templateDefaults(sleepT, 'time')).toEqual({ target: 12 });
    expect(templateDefaults(sleepT, 'times')).toBeNull();
  });

  it('builds the form for a chosen measure, with the metric and unit following', () => {
    expect(formInputFromTemplate(walkT, 'time')).toMatchObject({ unit: 'minutes', metric: 'walk_minutes', target: '01:00', quickAmount: '00:30' });
    expect(formInputFromTemplate(walkT, 'times')).toMatchObject({ unit: 'times', metric: 'walk_times', target: '2', quickAmount: '1' });
    expect(formInputFromTemplate(sleepT, 'time')).toMatchObject({ unit: 'hours', metric: 'sleep_hours', target: '12:00', quickAmount: '' });
  });

  it('falls back to the template own measure when it cannot be counted that way', () => {
    expect(formInputFromTemplate(sleepT, 'times')).toMatchObject({ unit: 'hours', metric: 'sleep_hours', target: '12:00' });
    expect(formInputFromTemplate(stepsT, 'time')).toMatchObject({ unit: 'steps', target: '8,000' });
  });

  it('gives every measure of every template a valid form', () => {
    for (const t of GOAL_TEMPLATES) {
      const measures = templateMeasures(t);
      for (const m of measures.length > 0 ? measures : [undefined]) {
        expect(validateGoal(formInputFromTemplate(t, m))).toEqual({});
      }
    }
  });

  it('shows a saved hours goal as hh:mm and reads it back', () => {
    const saved = { ...formInputFromTemplate(sleepT) };
    expect(saved.target).toBe('12:00');
    expect(parseGoalInput(saved).targetValue).toBe(12);
  });
});

describe('maskTimeInput', () => {
  it('fills digits in from the minutes', () => {
    expect(maskTimeInput('1')).toBe('00:01');
    expect(maskTimeInput('00:01' + '3')).toBe('00:13');
    expect(maskTimeInput('00:13' + '0')).toBe('01:30');
    expect(maskTimeInput('01:30' + '0')).toBe('13:00');
  });

  it('shifts back when a digit is deleted and clears when nothing is left', () => {
    expect(maskTimeInput('01:3')).toBe('00:13');
    expect(maskTimeInput('00:0')).toBe('');
    expect(maskTimeInput('')).toBe('');
    expect(maskTimeInput('abc')).toBe('');
  });

  it('stops at four digits', () => {
    expect(maskTimeInput('12:34' + '5')).toBe('12:34');
  });

  it('lets a decimal point switch to a plain number of hours', () => {
    expect(maskTimeInput('00:01.')).toBe('1.');
    expect(maskTimeInput('1.5')).toBe('1.5');
    expect(maskTimeInput('.')).toBe('0.');
    expect(maskTimeInput('00:01,')).toBe('1,');
    expect(parseAmount(maskTimeInput('1.5'), 'minutes')).toBe(90);
    expect(formatAmount(parseAmount('1.5', 'minutes')!, 'minutes')).toBe('01:30');
  });

  it('gives text that reads back as the same time', () => {
    expect(parseAmount(maskTimeInput('0130'), 'minutes')).toBe(90);
    expect(parseAmount(maskTimeInput('0130'), 'hours')).toBe(1.5);
  });
});
