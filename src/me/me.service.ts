import { Injectable } from '@nestjs/common';
import { AchievementsService } from 'src/achievements/achievements.service';
import { toStudyDate } from 'src/common/streak/streak.service';
import { CoursesService } from 'src/courses/courses.service';
import { LeaderboardService } from 'src/leaderboard/leaderboard.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { KHOA_CO_PHAN } from 'src/quizzes/module-test';
import { QuizzesService } from 'src/quizzes/quizzes.service';
import { StatsService } from 'src/stats/stats.service';
import { UserService } from 'src/user/user.service';

/**
 * `GET /me/overview` (#112): số của Góc học trong MỘT lượt gọi.
 *
 * Trước đây Góc học gọi năm API cùng lúc (`frontend/src/lib/so-nguoi-hoc.ts`): `/enrolled`, `/stats`, `/user`,
 * `/achievements`, `/leaderboard`. Ở đây gọi lại ĐÚNG các hàm của năm route đó chứ không viết lại truy vấn, để hai
 * đường không lệch nhau; năm route cũ giữ nguyên vì nơi khác còn dùng.
 *
 * Thêm ba phần mà chưa route nào trả:
 *  · `mastered_units`: phần đã vững của từng khoá có bài kiểm tra phần (đọc bằng `getModuleTests`);
 *  · `cups`: cúp kỹ năng của từng phần (luật ở `quizzes/cup.ts`), cùng một lượt đọc với `mastered_units`;
 *  · `study_days`: các ngày đã xong ít nhất một bài, lấy từ `lesson_progress.completed_at`. Lịch Góc học đang ghi
 *    "hệ thống chưa lưu ngày học của từng bài" nhưng dữ liệu này có sẵn, chỉ thiếu API trả ra.
 *
 * CHỈ ĐỌC. `RetryReadInterceptor` có thể chạy lại một GET khi Neon cắt socket, nên mọi hàm gọi ở đây phải không ghi
 * DB. Ca test "không ghi DB" canh điều đó bằng một Prisma giả ném lỗi ở mọi phép ghi.
 *
 * Lỗi của một phần làm hỏng cả lượt gọi (`Promise.all`), không trả `null` cho riêng phần đó. Năm phần cùng đọc một
 * DB nên chúng thường hỏng cùng lúc, và để lỗi đi lên thì bộ lọc ở gateway vẫn phân loại được lỗi DB (503 kèm
 * `Retry-After`) và GET vẫn được đọc lại một lần.
 */
@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly courses: CoursesService,
    private readonly stats: StatsService,
    private readonly user: UserService,
    private readonly achievements: AchievementsService,
    private readonly leaderboard: LeaderboardService,
    private readonly quizzes: QuizzesService,
  ) {}

  async getOverview(userId: number) {
    const [enrolled, stats, profile, badges, board, moduleTests, studyDays] =
      await Promise.all([
        this.courses.getEnrolled(userId),
        this.stats.getStats(userId),
        this.user.getProfile(userId),
        this.achievements.listForUser(userId),
        this.leaderboard.getLeaderboard(userId),
        Promise.all(
          KHOA_CO_PHAN.map(async (courseId) => ({
            courseId,
            res: await this.quizzes.getModuleTests(userId, courseId),
          })),
        ),
        this.studyDays(userId),
      ]);

    const mastered_units: Record<string, string[]> = {};
    const cups = moduleTests.flatMap(({ courseId, res }) =>
      res.units
        .filter((u) => u.cup.state !== 'unavailable')
        .map((u) => ({ course_id: courseId, unit: u.unit, ...u.cup })),
    );
    for (const { courseId, res } of moduleTests) {
      mastered_units[courseId] = res.units
        .filter((u) => u.mastered)
        .map((u) => u.unit);
    }

    return {
      ok: true,
      name: typeof profile.name === 'string' ? profile.name : null,
      xp: stats.xp,
      streak: stats.streak,
      enrolled: enrolled.enrolled,
      achievements: badges.achievements,
      leaderboard: { entries: board.entries, me: board.me },
      mastered_units,
      cups,
      study_days: studyDays,
    };
  }

  /**
   * Các ngày đã xong ít nhất một bài, dạng `YYYY-MM-DD` theo NGÀY VIỆT NAM, tăng dần, không trùng.
   *
   * Đổi ngày bằng `toStudyDate` (cùng hàm của chuỗi ngày học), KHÔNG bằng `toISOString()` thẳng trên `completed_at`:
   * bài xong lúc 00:30 giờ Việt Nam là 17:30 UTC của hôm TRƯỚC, đổi theo UTC thì lịch khoanh lệch một ngày.
   * Chỉ tính `status = 'completed'`: dòng tiến độ khác (nếu có) không phải một ngày đã học.
   */
  private async studyDays(userId: number): Promise<string[]> {
    const rows = await this.prisma.lessonProgress.findMany({
      where: { userId, status: 'completed' },
      select: { completedAt: true },
    });
    const days = new Set(
      rows.map((r) => toStudyDate(r.completedAt).toISOString().slice(0, 10)),
    );
    return [...days].sort();
  }
}
