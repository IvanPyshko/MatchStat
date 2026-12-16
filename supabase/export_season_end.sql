select coalesce(jsonb_agg(to_jsonb(season) order by season.summary ->> 'year' desc), '[]'::jsonb) as season_data
from (
    select to_jsonb(s) as summary, (
        select jsonb_agg(to_jsonb(metric) order by metric.metric_name, metric.metric_code)
        from (
            select r.metric_code, r.metric_name, r.metric_format,
                   coalesce(
                       jsonb_agg(jsonb_build_object(
                           'player_name', r.player_name, 'place', r.place,
                           'value', r.value, 'photo_url', p.photo_url
                       ) order by r.display_order) filter (where r.player_id is not null),
                       '[]'::jsonb
                   ) as players
            from public.season_metric_top6 r
            left join public.players p on p.id = r.player_id
            where r.year = s.year
            group by r.metric_code, r.metric_name, r.metric_format
        ) metric
    ) as metrics
    from public.season_summary s
) season;
