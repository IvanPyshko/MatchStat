create or replace view season_presentation.metrics
with (security_invoker = true) as
select code, name, column_name, direction, applies_to, fmt, weight, 2 as priority
from public.achievement_metrics
where code not in ('rating', 'productivity_value')
union all
values
    ('rating', 'Рейтинг', 'rating', 'desc', 'all', 'dec2', null::numeric, 1),
    ('productivity_value', 'Самые ценные игроки сезона', 'productivity_value', 'desc', 'all', 'dec2', null::numeric, 0);

create or replace view season_presentation.rankings
with (security_barrier = true, security_invoker = false) as
with player_stats as materialized (
    select s.*, to_jsonb(s) as stats, exists (
        select 1 from public.achievement_extra_players e
        where e.year = s.year and e.player_id = s.player_id
    ) as is_extra
    from public.player_advanced_stats s
), metric_values as (
    select s.year, m.code, m.direction, s.player_id, s.player_name, s.played_tours,
           case m.column_name
               when 'debut_goals+debut_assists' then s.debut_goals + s.debut_assists
               when 'avg_points_tour/(avg_ga_tour+0.5)' then
                   round(s.avg_points_tour / (s.avg_ga_tour + 0.5), 2)
               when 'assists/goals' then
                   case when s.assists >= 10 and s.assists > s.goals
                        then round(s.assists::numeric / nullif(s.goals, 0), 2) end
               when 'goals/assists' then
                   case when s.goals >= 10 and s.goals > s.assists
                        then round(s.goals::numeric / nullif(s.assists, 0), 2) end
               else case when jsonb_typeof(s.stats -> m.column_name) = 'number'
                         then (s.stats ->> m.column_name)::numeric end
           end as value
    from player_stats s
    join season_presentation.metrics m on case
        when m.applies_to = 'extra' then s.is_extra
        when s.is_extra or coalesce(s.played_tours, 0) < 9 then false
        when m.applies_to = 'all' then true
        when m.applies_to = 'gk' then s.is_goalkeeper
        when m.applies_to = 'field' then not s.is_goalkeeper
        else false
    end
), ordered_values as (
    select *, case when direction = 'asc' then value else -value end as sort_value
    from metric_values
    where value > 0
), ranked as (
    select *,
           dense_rank() over (
               partition by year, code order by sort_value
           ) as place,
           row_number() over (
               partition by year, code
               order by sort_value, played_tours desc, player_name, player_id
           ) as display_order
    from ordered_values
)
select s.year, m.code as metric_code, m.name as metric_name, m.fmt as metric_format,
       r.player_id, r.player_name, r.value, r.place, r.display_order
from public.season_summary s
cross join season_presentation.metrics m
left join ranked r on r.year = s.year and r.code = m.code
    and r.display_order <= case when m.code = 'productivity_value' then 10 else 6 end;

comment on view public.season_metric_top6 is
    'Season presentation rankings. Season value shows up to ten players and other metrics up to six. Only designated extra players are eligible for debut. Other metrics require at least nine tours and exclude those players. Equal values share a place. A null player denotes no eligible results.';

notify pgrst, 'reload schema';
