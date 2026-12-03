-- Optional "usual amount" for a goal: how much one typical log is (for example 30 minutes for a walk).
-- The app shows it as a one-tap "+30 min" button. Null means the goal has no quick button.
alter table public.goals
  add column quick_amount numeric check (quick_amount is null or quick_amount > 0);
