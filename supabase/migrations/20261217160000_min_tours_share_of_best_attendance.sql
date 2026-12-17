-- Порог попадания в статистику: вместо фиксированных 9 туров — доля от лучшего посещения сезона.
-- 9/39 ≈ 23,1%: в сезоне 2026 у лучшего игрока 39 туров, порог 9 туров. В начале сезона,
-- когда у лидера 1–3 тура, порог меньше 1 тура и в расчёт попадают все.

create or replace view public.player_overall_stats as
WITH tour_years AS (
         SELECT t.id AS tour_id,
            COALESCE(NULLIF(btrim(t.tour_year), ''::text), to_char(t.played_on::timestamp with time zone, 'YYYY'::text)) AS year
           FROM tours t
        ), season_tour_counts AS (
         SELECT ty.year,
            count(*) AS total_tours
           FROM tour_years ty
          GROUP BY ty.year
        ), tour_team_keys AS (
         SELECT DISTINCT ts.tour_id,
            ts.team_id
           FROM tour_squads ts
        ), tour_team_places AS (
         SELECT k.tour_id,
            k.team_id,
            get_tour_team_place(k.tour_id, k.team_id) AS place
           FROM tour_team_keys k
        ), player_tour_points AS (
         SELECT ts.player_id,
            ty.year,
            ts.tour_id,
                CASE ttp.place
                    WHEN 1 THEN 3
                    WHEN 2 THEN 2
                    ELSE 0
                END::bigint AS points
           FROM tour_squads ts
             JOIN tour_years ty ON ty.tour_id = ts.tour_id
             JOIN tour_team_places ttp ON ttp.tour_id = ts.tour_id AND ttp.team_id = ts.team_id
        ), player_season_totals AS (
         SELECT ptp.player_id,
            ptp.year,
            count(DISTINCT ptp.tour_id) AS played_tours,
            COALESCE(sum(ptp.points), 0::numeric)::bigint AS total_points
           FROM player_tour_points ptp
          GROUP BY ptp.player_id, ptp.year
        ), player_goal_totals AS (
         SELECT g.scorer_id AS player_id,
            ty.year,
            count(*) AS total_goals
           FROM goals g
             JOIN matches m ON m.id = g.match_id
             JOIN tour_years ty ON ty.tour_id = m.tour_id
          GROUP BY g.scorer_id, ty.year
        ), player_assist_totals AS (
         SELECT g.assist_id AS player_id,
            ty.year,
            count(*) AS total_assists
           FROM goals g
             JOIN matches m ON m.id = g.match_id
             JOIN tour_years ty ON ty.tour_id = m.tour_id
          WHERE g.assist_id IS NOT NULL
          GROUP BY g.assist_id, ty.year
        ), player_match_counts AS (
         SELECT ts.player_id,
            ty.year,
            count(*) AS matches_played
           FROM ( SELECT DISTINCT tour_squads.tour_id,
                    tour_squads.team_id,
                    tour_squads.player_id
                   FROM tour_squads) ts
             JOIN tour_years ty ON ty.tour_id = ts.tour_id
             JOIN matches m ON m.tour_id = ts.tour_id AND (ts.team_id = m.home_team_id OR ts.team_id = m.away_team_id)
          GROUP BY ts.player_id, ty.year
        ), player_gk AS (
         SELECT z.player_id,
            z.year,
            count(*) AS gk_matches,
            count(*) FILTER (WHERE z.conceded = 0) AS gk_dry
           FROM ( SELECT m.goalkeeper_home AS player_id,
                    ty.year,
                    m.away_score AS conceded
                   FROM matches m
                     JOIN tour_years ty ON ty.tour_id = m.tour_id
                  WHERE m.goalkeeper_home IS NOT NULL
                UNION ALL
                 SELECT m.goalkeeper_away,
                    ty.year,
                    m.home_score
                   FROM matches m
                     JOIN tour_years ty ON ty.tour_id = m.tour_id
                  WHERE m.goalkeeper_away IS NOT NULL) z
          GROUP BY z.player_id, z.year
        ), player_season_grid AS (
         SELECT p.id AS player_id,
            p.name AS player_name,
            p.photo_url,
            stc.year,
            stc.total_tours,
            COALESCE(pst.played_tours, 0::bigint) AS played_tours,
            COALESCE(pst.total_points, 0::bigint) AS points,
            COALESCE(pgt.total_goals, 0::bigint) AS goals,
            COALESCE(pat.total_assists, 0::bigint) AS assists,
            COALESCE(pmc.matches_played, 0::bigint) AS matches_played,
            COALESCE(pgk.gk_matches, 0::bigint) AS gk_matches,
            COALESCE(pgk.gk_dry, 0::bigint) AS gk_dry
           FROM players p
             CROSS JOIN season_tour_counts stc
             LEFT JOIN player_season_totals pst ON pst.player_id = p.id AND pst.year = stc.year
             LEFT JOIN player_goal_totals pgt ON pgt.player_id = p.id AND pgt.year = stc.year
             LEFT JOIN player_assist_totals pat ON pat.player_id = p.id AND pat.year = stc.year
             LEFT JOIN player_match_counts pmc ON pmc.player_id = p.id AND pmc.year = stc.year
             LEFT JOIN player_gk pgk ON pgk.player_id = p.id AND pgk.year = stc.year
        ), calculated AS (
         SELECT g.player_id,
            g.player_name,
            g.photo_url,
            g.played_tours,
            g.points,
            g.goals,
            g.assists,
            g.total_tours,
            g.year,
            g.goals + g.assists AS goal_assists,
            g.gk_dry,
            COALESCE(g.points::numeric / NULLIF(g.played_tours, 0)::numeric, 0::numeric) AS avg_points_raw,
            COALESCE(g.goals::numeric / NULLIF(g.played_tours, 0)::numeric, 0::numeric) AS avg_goals_raw,
            COALESCE(g.assists::numeric / NULLIF(g.played_tours, 0)::numeric, 0::numeric) AS avg_assists_raw,
            COALESCE((g.goals + g.assists)::numeric / NULLIF(g.played_tours, 0)::numeric, 0::numeric) AS avg_goal_assists_raw,
            COALESCE(g.played_tours::numeric / NULLIF(g.total_tours, 0)::numeric, 0::numeric) AS attendance_fraction,
            g.gk_matches >= 5 AND g.matches_played > 0 AND g.gk_matches::numeric >= (0.5 * g.matches_played::numeric) AS is_gk,
            COALESCE(g.gk_dry::numeric / NULLIF(g.played_tours, 0)::numeric, 0::numeric) AS avg_dry_raw
           FROM player_season_grid g
        ), with_gk_stat AS (
         SELECT c.player_id,
            c.player_name,
            c.photo_url,
            c.played_tours,
            c.points,
            c.goals,
            c.assists,
            c.total_tours,
            c.year,
            c.goal_assists,
            c.gk_dry,
            c.avg_points_raw,
            c.avg_goals_raw,
            c.avg_assists_raw,
            c.avg_goal_assists_raw,
            c.attendance_fraction,
            c.is_gk,
            c.avg_dry_raw,
            c.avg_dry_raw + 2::numeric * c.avg_goal_assists_raw AS gk_stat,
            max(c.played_tours) OVER (PARTITION BY c.year)::numeric * 9.0 / 39.0 AS min_tours_cut
           FROM calculated c
        ), with_index AS (
         SELECT c.player_id,
            c.player_name,
            c.photo_url,
            c.played_tours,
            c.points,
            c.goals,
            c.assists,
            c.total_tours,
            c.year,
            c.goal_assists,
            c.gk_dry,
            c.avg_points_raw,
            c.avg_goals_raw,
            c.avg_assists_raw,
            c.avg_goal_assists_raw,
            c.attendance_fraction,
            c.is_gk,
            c.avg_dry_raw,
            c.gk_stat,
            c.min_tours_cut,
                CASE
                    WHEN c.is_gk THEN 0.6 * LEAST(1.0, c.avg_points_raw / 3.0) + 0.4 * LEAST(1.0, 0.236 * COALESCE(c.gk_stat / NULLIF(max(c.gk_stat) FILTER (WHERE c.is_gk AND c.played_tours::numeric >= c.min_tours_cut) OVER (PARTITION BY c.year), 0::numeric), 0::numeric))
                    ELSE 0.6 * LEAST(1.0, c.avg_points_raw / 3.0) + 0.4 * COALESCE(c.avg_goal_assists_raw / NULLIF(max(c.avg_goal_assists_raw) FILTER (WHERE NOT c.is_gk) OVER (PARTITION BY c.year), 0::numeric), 0::numeric)
                END AS perf_index
           FROM with_gk_stat c
        ), with_base AS (
         SELECT w.player_id,
            w.player_name,
            w.photo_url,
            w.played_tours,
            w.points,
            w.goals,
            w.assists,
            w.total_tours,
            w.year,
            w.goal_assists,
            w.gk_dry,
            w.avg_points_raw,
            w.avg_goals_raw,
            w.avg_assists_raw,
            w.avg_goal_assists_raw,
            w.attendance_fraction,
            w.is_gk,
            w.avg_dry_raw,
            w.gk_stat,
            w.perf_index,
            LEAST(100::numeric, GREATEST(60::numeric, 60::numeric + 40::numeric * power(w.perf_index, 0.75))) AS base_rating,
            w.min_tours_cut AS min_tours
           FROM with_index w
        ), with_ratings AS (
         SELECT b.player_id,
            b.player_name,
            b.photo_url,
            b.played_tours,
            b.points,
            b.goals,
            b.assists,
            b.total_tours,
            b.year,
            b.goal_assists,
            b.avg_points_raw,
            b.avg_goals_raw,
            b.avg_assists_raw,
            b.avg_goal_assists_raw,
            b.attendance_fraction,
            b.perf_index,
            b.is_gk,
            b.gk_dry,
            b.avg_dry_raw,
            round(
                CASE
                    WHEN b.played_tours < b.min_tours THEN 60::numeric + (b.base_rating - 60::numeric) * (0.6 + 0.4 * b.played_tours::numeric / b.min_tours::numeric)
                    ELSE b.base_rating
                END) AS fifa_rating
           FROM with_base b
        )
 SELECT player_id,
    player_name,
    photo_url,
    played_tours,
    points,
    goals,
    assists,
    goal_assists,
    round(avg_points_raw, 2) AS avg_points_per_tour,
    round(avg_goals_raw, 2) AS avg_goals_per_tour,
    round(avg_assists_raw, 2) AS avg_assists_per_tour,
    round(avg_goal_assists_raw, 2) AS avg_goal_assists_per_tour,
    round(fifa_rating * power(attendance_fraction, 0.33), 1) AS productivity_value,
    round(attendance_fraction * 100::numeric, 2) AS attendance_pct,
    fifa_rating AS rating,
    year,
    is_gk AS is_goalkeeper,
    gk_dry AS gk_dry_matches,
    round(avg_dry_raw, 2) AS avg_dry_per_tour
   FROM with_ratings
  ORDER BY year DESC, (round(fifa_rating * power(attendance_fraction, 0.33), 1)) DESC, player_name;

create or replace view season_presentation.rankings
with (security_barrier = true, security_invoker = false) as
WITH player_stats AS MATERIALIZED (
         SELECT s_1.player_id,
            s_1.player_name,
            s_1.year,
            s_1.played_tours,
            s_1.total_tours,
            s_1.attendance_pct,
            s_1.is_goalkeeper,
            s_1.rating,
            s_1.productivity_value,
            s_1.goals,
            s_1.assists,
            s_1.ga,
            s_1.points,
            s_1.avg_goals_tour,
            s_1.avg_assists_tour,
            s_1.avg_ga_tour,
            s_1.avg_points_tour,
            s_1.matches_played,
            s_1.avg_goals_match,
            s_1.avg_assists_match,
            s_1.avg_ga_match,
            s_1.match_wins,
            s_1.match_win_pct,
            s_1.tour_wins,
            s_1.tour_win_pct,
            s_1.max_match_wins_tour,
            s_1.max_match_wins_tour_number,
            s_1.max_goals_tour,
            s_1.max_assists_tour,
            s_1.max_ga_tour,
            s_1.max_goals_match,
            s_1.max_assists_match,
            s_1.max_ga_match,
            s_1.hat_tricks,
            s_1.combo_matches,
            s_1.gk_matches,
            s_1.gk_dry,
            s_1.avg_dry_tour,
            s_1.att_streak,
            s_1.win_streak,
            s_1.ga_streak,
            s_1.first_tour_idx,
            s_1.debut_tours,
            s_1.debut_goals,
            s_1.debut_assists,
            s_1.best_tour_goals,
            s_1.best_tour_assists,
            s_1.best_tour_number,
            s_1.best_match_goals,
            s_1.best_match_assists,
            s_1.best_match_tour_number,
            to_jsonb(s_1.*) AS stats,
            (EXISTS ( SELECT 1
                   FROM achievement_extra_players e
                  WHERE e.year = s_1.year AND e.player_id = s_1.player_id)) AS is_extra,
            max(s_1.played_tours) OVER (PARTITION BY s_1.year) AS best_tours
           FROM player_advanced_stats s_1
        ), metric_values AS (
         SELECT s_1.year,
            m_1.code,
            m_1.direction,
            s_1.player_id,
            s_1.player_name,
            s_1.played_tours,
                CASE m_1.column_name
                    WHEN 'debut_goals+debut_assists'::text THEN (s_1.debut_goals + s_1.debut_assists)::numeric
                    WHEN 'avg_points_tour/(avg_ga_tour+0.5)'::text THEN round(s_1.avg_points_tour / (s_1.avg_ga_tour + 0.5), 2)
                    WHEN 'assists/goals'::text THEN
                    CASE
                        WHEN s_1.assists >= 10 AND s_1.assists > s_1.goals THEN round(s_1.assists::numeric / NULLIF(s_1.goals, 0)::numeric, 2)
                        ELSE NULL::numeric
                    END
                    WHEN 'goals/assists'::text THEN
                    CASE
                        WHEN s_1.goals >= 10 AND s_1.goals > s_1.assists THEN round(s_1.goals::numeric / NULLIF(s_1.assists, 0)::numeric, 2)
                        ELSE NULL::numeric
                    END
                    ELSE
                    CASE
                        WHEN jsonb_typeof(s_1.stats -> m_1.column_name) = 'number'::text THEN (s_1.stats ->> m_1.column_name)::numeric
                        ELSE NULL::numeric
                    END
                END AS value
           FROM player_stats s_1
             JOIN season_presentation.metrics m_1 ON
                CASE
                    WHEN m_1.applies_to = 'extra'::text THEN s_1.is_extra
                    WHEN s_1.is_extra OR COALESCE(s_1.played_tours, 0)::numeric < (COALESCE(s_1.best_tours, 0)::numeric * 9.0 / 39.0) THEN false
                    WHEN m_1.applies_to = 'all'::text THEN true
                    WHEN m_1.applies_to = 'gk'::text THEN s_1.is_goalkeeper
                    WHEN m_1.applies_to = 'field'::text THEN NOT s_1.is_goalkeeper
                    ELSE false
                END
        ), ordered_values AS (
         SELECT metric_values.year,
            metric_values.code,
            metric_values.direction,
            metric_values.player_id,
            metric_values.player_name,
            metric_values.played_tours,
            metric_values.value,
                CASE
                    WHEN metric_values.direction = 'asc'::text THEN metric_values.value
                    ELSE - metric_values.value
                END AS sort_value
           FROM metric_values
          WHERE metric_values.value > 0::numeric
        ), ranked AS (
         SELECT ordered_values.year,
            ordered_values.code,
            ordered_values.direction,
            ordered_values.player_id,
            ordered_values.player_name,
            ordered_values.played_tours,
            ordered_values.value,
            ordered_values.sort_value,
            dense_rank() OVER (PARTITION BY ordered_values.year, ordered_values.code ORDER BY ordered_values.sort_value) AS place,
            row_number() OVER (PARTITION BY ordered_values.year, ordered_values.code ORDER BY ordered_values.sort_value, ordered_values.played_tours DESC, ordered_values.player_name, ordered_values.player_id) AS display_order
           FROM ordered_values
        )
 SELECT s.year,
    m.code AS metric_code,
    m.name AS metric_name,
    m.fmt AS metric_format,
    r.player_id,
    r.player_name,
    r.value,
    r.place,
    r.display_order
   FROM season_summary s
     CROSS JOIN season_presentation.metrics m
     LEFT JOIN ranked r ON r.year = s.year AND r.code = m.code AND r.display_order <=
        CASE
            WHEN m.code = 'productivity_value'::text THEN 10
            ELSE 6
        END;

notify pgrst, 'reload schema';
