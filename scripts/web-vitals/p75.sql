SELECT (created_at AT TIME ZONE 'UTC')::date AS day, page_path, metric,
       COALESCE(device_type, 'all') AS device, count(*) AS samples,
       percentile_cont(0.75) WITHIN GROUP (ORDER BY value) AS p75
FROM web_vitals
WHERE created_at > CURRENT_TIMESTAMP - INTERVAL '2160 hours'
GROUP BY 1, page_path, metric, ROLLUP (device_type)
ORDER BY day DESC, page_path, metric, device;
