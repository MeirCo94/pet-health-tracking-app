-- Switch a time goal between minutes and hours without losing its history.
--
-- Converts the goal's target, its usual amount and every entry logged against it, renames the
-- measure at the end of the metric keys ("walk_minutes" becomes "walk_hours"), and changes the unit,
-- all in one transaction. Hours keep four decimals, so a whole number of minutes survives the trip
-- there and back; minutes keep two.
--
-- It runs as the caller (security invoker), so row-level security applies: it only ever touches the
-- caller's own goal and entries. Goals counted any other way (times, steps, doses) are refused.

create or replace function public.convert_goal_time_unit(p_goal uuid, p_to text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  g public.goals;
  from_unit text;
begin
  if p_to not in ('minutes', 'hours') then
    raise exception 'The unit must be minutes or hours' using errcode = '22023';
  end if;

  select * into g from public.goals where id = p_goal for update;
  if not found then
    raise exception 'Goal not found' using errcode = 'P0002';
  end if;

  from_unit := case lower(btrim(coalesce(g.unit, '')))
    when 'minutes' then 'minutes'
    when 'minute' then 'minutes'
    when 'hours' then 'hours'
    when 'hour' then 'hours'
    else null
  end;
  if from_unit is null then
    raise exception 'Only goals counted in minutes or hours can be converted' using errcode = '22023';
  end if;
  if from_unit = p_to then
    return;
  end if;

  if p_to = 'hours' then
    update public.entries
      set value = round(value / 60.0, 4),
          metric = regexp_replace(metric, '_(minutes|hours)$', '_hours')
      where goal_id = p_goal;
    update public.goals
      set unit = 'hours',
          target_value = greatest(round(target_value / 60.0, 4), 0.0001),
          quick_amount = case when quick_amount is null then null else greatest(round(quick_amount / 60.0, 4), 0.0001) end,
          metric = regexp_replace(metric, '_(minutes|hours)$', '_hours')
      where id = p_goal;
  else
    update public.entries
      set value = round(value * 60.0, 2),
          metric = regexp_replace(metric, '_(minutes|hours)$', '_minutes')
      where goal_id = p_goal;
    update public.goals
      set unit = 'minutes',
          target_value = greatest(round(target_value * 60.0, 2), 0.01),
          quick_amount = case when quick_amount is null then null else greatest(round(quick_amount * 60.0, 2), 0.01) end,
          metric = regexp_replace(metric, '_(minutes|hours)$', '_minutes')
      where id = p_goal;
  end if;
end;
$$;

revoke all on function public.convert_goal_time_unit(uuid, text) from public, anon;
grant execute on function public.convert_goal_time_unit(uuid, text) to authenticated;
