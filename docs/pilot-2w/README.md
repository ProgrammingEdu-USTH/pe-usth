# Pilot kỹ thuật 2 tuần (21/12/2026 – 03/01/2027)

Bộ tài liệu đối chiếu kế hoạch `PE_2W_Ky_thuat_Kien` với **trạng thái thật của repo** tại `main` = `6ef8c74`
(20/12/2026). Kế hoạch là tài liệu tham khảo, không phải sự thật: chỗ nào kế hoạch lệch với code, issue hay
quyết định cũ của chủ dự án thì ghi ở [Technical_Decision_Log.md](Technical_Decision_Log.md), không tự sửa.

| Tệp | Trả lời câu hỏi |
|---|---|
| [Technical_Gap_Analysis.md](Technical_Gap_Analysis.md) | 28 tính năng đang ở trạng thái nào, bằng chứng ở đâu; backlog P0–P3 |
| [Pilot_Readiness_Checklist.md](Pilot_Readiness_Checklist.md) | Cổng G0–G3: điều kiện, ai ký, bằng chứng |
| [Technical_Dependency_Map.md](Technical_Dependency_Map.md) | Thẻ T nào chặn thẻ nào; thẻ ↔ issue đang mở; vùng tệp của từng owner |
| [Pilot_Test_Matrix.md](Pilot_Test_Matrix.md) | Ca kiểm của từng thẻ, kịch bản 10/40/100 người (chỉ môi trường cô lập) |
| [Pilot_Metrics_Dictionary.md](Pilot_Metrics_Dictionary.md) | Sự kiện có thật, chỉ số, tử/mẫu số, múi giờ, khử trùng, đồng ý |
| [Release_Runbook.md](Release_Runbook.md) | Đi tới (phát hành). Quay lui ở [../PHAT-HANH.md](../PHAT-HANH.md) |
| [Technical_Decision_Log.md](Technical_Decision_Log.md) | Quyết định đã có, mâu thuẫn đang mở, việc chờ người quyết |
| [Claude_Code_Execution_Queue.md](Claude_Code_Execution_Queue.md) | Hàng việc của Claude Code: T-02, T-04, T-11, T-16 |

Bảng việc dùng chung vẫn là **GitHub Project của org** (VAN-HANH.md). Bộ tài liệu này không phải hệ thống việc thứ hai:
mỗi thẻ T trỏ tới đúng một issue.

Luật công khai: repo PUBLIC. Ở đây KHÔNG có khoá, URL DB, đáp án đề chẩn đoán, dữ liệu sinh viên hay tên đối tác.
Tài liệu cục bộ `docs/remediation/*` và `.codex-state/*` trên máy làm việc thuộc phiên khác; chỉ được trỏ tới, không chép vào đây.
