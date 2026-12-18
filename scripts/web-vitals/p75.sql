-- p75 theo ngày (UTC) / trang / chỉ số — issue #9.
-- `ROLLUP(device_type)` cho CẢ dòng chia theo thiết bị LẪN dòng `device = NULL`
-- (gộp mọi thiết bị): so sánh được "mobile so với desktop" và "toàn trang"
-- trong CÙNG một câu, không phải lấy trung bình của hai p75 con (sai về mặt
-- thống kê — trung bình hai percentile không phải percentile của tổng).
--
-- Cửa sổ 2160 giờ = 90 ngày = HAN_LUU_NGAY (src/learning-events/learning-event-kinds.ts):
-- không đọc dữ liệu quá cam kết đã hứa với người học, dù dữ liệu còn nằm
-- trong DB tới khi `cleanup.ts --apply` chạy.
SELECT (created_at AT TIME ZONE 'UTC')::date AS day, page_path, metric,
       COALESCE(device_type, 'all') AS device, count(*) AS samples,
       percentile_cont(0.75) WITHIN GROUP (ORDER BY value) AS p75
FROM web_vitals
WHERE created_at > CURRENT_TIMESTAMP - INTERVAL '2160 hours'
GROUP BY 1, page_path, metric, ROLLUP (device_type)
ORDER BY day DESC, page_path, metric, device;
