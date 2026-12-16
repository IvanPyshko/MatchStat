-- The season pages publish the same league statistics as the existing player page.
-- Keep the underlying player computations and exceptions restricted.
grant select (year, players, tours, matches, goals, assists) on public.season_summary to anon, authenticated;

create view public.season_end_summary with (security_invoker = true) as
select year, players, tours, matches, goals, assists
from public.season_summary;

revoke all on public.season_end_summary from public, anon, authenticated;
grant select on public.season_end_summary to anon, authenticated;

create schema season_presentation;
revoke all on schema season_presentation from public, anon, authenticated;

create view season_presentation.rankings with (security_barrier = true) as
select year, metric_code, metric_name, metric_format, player_id, player_name,
       value, place, display_order
from public.season_metric_top6;

revoke all on season_presentation.rankings from public, anon, authenticated;
grant select on season_presentation.rankings to anon, authenticated;

create view public.season_end_rankings with (security_invoker = true) as
select year, metric_code, metric_name, metric_format, player_id, player_name,
       value, place, display_order
from season_presentation.rankings;

revoke all on public.season_end_rankings from public, anon, authenticated;
grant select on public.season_end_rankings to anon, authenticated;

notify pgrst, 'reload schema';
