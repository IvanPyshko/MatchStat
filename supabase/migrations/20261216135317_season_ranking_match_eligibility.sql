create or replace view public.season_summary
with (security_invoker = true) as
with season_tours as (
    select id, played_on,
           coalesce(nullif(btrim(tour_year), ''), to_char(played_on, 'YYYY')) as year
    from public.tours
), tour_totals as (
    select year, count(*) as tours, min(played_on) as first_date,
           max(played_on) as last_date
    from season_tours
    where year is not null
    group by year
), season_matches as (
    select m.id, m.tour_id, t.year, m.home_team_id, m.away_team_id,
           m.home_score + m.away_score as goals
    from season_tours t
    join public.matches m on m.tour_id = t.id
    where m.home_score is not null and m.away_score is not null
), match_totals as (
    select year, count(*) as matches, sum(goals) as goals
    from season_matches
    group by year
), team_totals as (
    select m.year, count(distinct t.team_id) as teams
    from season_matches m
    cross join lateral (values (m.home_team_id), (m.away_team_id)) t(team_id)
    group by m.year
), participants as (
    select m.year, count(distinct s.player_id) as players
    from season_matches m
    join public.tour_squads s on s.tour_id = m.tour_id
        and s.team_id in (m.home_team_id, m.away_team_id)
    join public.players p on p.id = s.player_id and btrim(p.name) <> 'Автогол'
    group by m.year
), goal_totals as (
    select m.year,
           count(*) filter (where a.id is not null and btrim(a.name) <> 'Автогол') as assists,
           count(*) filter (where btrim(p.name) = 'Автогол') as own_goals
    from season_matches m
    join public.goals g on g.match_id = m.id
    left join public.players p on p.id = g.scorer_id
    left join public.players a on a.id = g.assist_id
    group by m.year
)
select t.year, coalesce(p.players, 0) as players, t.tours,
       coalesce(m.matches, 0) as matches, coalesce(m.goals, 0) as goals,
       coalesce(g.assists, 0) as assists, coalesce(g.own_goals, 0) as own_goals,
       t.first_date, t.last_date, coalesce(tt.teams, 0) as teams
from tour_totals t
left join match_totals m using (year)
left join participants p using (year)
left join goal_totals g using (year)
left join team_totals tt using (year);

create or replace view public.season_metric_top6
with (security_invoker = true) as
with player_stats as materialized (
    select s.*, to_jsonb(s) as stats
    from public.player_advanced_stats s
    where s.matches_played > 10
       or exists (
           select 1 from public.achievement_extra_players e
           where e.year = s.year and e.player_id = s.player_id
       )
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
    join public.achievement_metrics m on case m.applies_to
        when 'all' then true
        when 'gk' then s.is_goalkeeper
        when 'field' then not s.is_goalkeeper
        when 'extra' then exists (
            select 1 from public.achievement_extra_players e
            where e.year = s.year and e.player_id = s.player_id
        )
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
cross join public.achievement_metrics m
left join ranked r on r.year = s.year and r.code = m.code and r.display_order <= 6;

comment on view public.season_metric_top6 is
    'Up to six positive results per season and metric. Eligible players played more than 10 matches or are listed as extras for that season. Equal values share a place. A null player denotes no eligible results.';
