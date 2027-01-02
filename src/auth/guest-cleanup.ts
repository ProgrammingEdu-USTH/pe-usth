export const GUEST_EMAIL_RE =
  /^guest_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@guest\.local$/;

export const GUEST_EMAIL_LIKE = 'guest\\_%@guest.local';

export const DEFAULT_OLDER_THAN_DAYS = 30;

export const isGuestEmail = (email: string): boolean =>
  GUEST_EMAIL_RE.test(email);

export type UserRef = `${string}.${string}`;

export const DELETE_ORDER: readonly UserRef[] = [
  'auth_sessions.user_id',
  'email_verifications.user_id',
  'user_oauth_accounts.user_id',
  'enrollments.user_id',
  'lesson_progress.user_id',
  'course_ratings.user_id',
  'missions.user_id',
  'roadmap_progress.user_id',
  'roadmaps.user_id',
  'surveys.user_id',
  'user_daily_xp_logs.user_id',
  'user_badges.user_id',
  'notification_settings.user_id',
  'notifications.user_id',
  'post_likes.user_id',
  'comment_likes.user_id',
  'user_achievements.user_id',
  'user_follows.follower_id',
  'user_follows.followee_id',
  'arena_submissions.user_id',
  'arena_quiz_answers.user_id',
  'arena_ratings.user_id',
  'arena_quiz_ratings.user_id',
  'arena_matches.host_id',
  'arena_quiz_matches.host_id',
];

export const CASCADE_REFS: readonly UserRef[] = [
  'learning_events.user_id',
  'learning_event_consents.user_id',
  'quizzes.user_id',
  'review_quiz_results.user_id',
  'diagnostic_attempts.user_id',
  'diagnostic_responses.user_id',
  'purpose_consents.user_id',
];

export const SET_NULL_REFS: readonly UserRef[] = [
  'arena_matches.guest_id',
  'arena_matches.winner_id',
  'arena_quiz_matches.guest_id',
  'arena_quiz_matches.winner_id',
];

export const GUARDED_REFS: readonly UserRef[] = [
  'posts.user_id',
  'comments.user_id',
  'courses.instructor_id',
];

export function unknownUserRefs(refs: readonly string[]): string[] {
  const known = new Set<string>([
    ...DELETE_ORDER,
    ...CASCADE_REFS,
    ...SET_NULL_REFS,
    ...GUARDED_REFS,
  ]);
  return [...new Set(refs)].filter((r) => !known.has(r)).sort();
}

export function parseOlderThan(argv: readonly string[]): number {
  const raw = argv
    .find((a) => a.startsWith('--older-than='))
    ?.slice('--older-than='.length);
  if (raw === undefined) return DEFAULT_OLDER_THAN_DAYS;
  const m = /^(\d+)d$/.exec(raw);
  if (!m || Number(m[1]) < 1) {
    throw new Error(
      `--older-than phải dạng <số ngày>d, tối thiểu 1d (nhận "${raw}").`,
    );
  }
  return Number(m[1]);
}

export interface GuestCandidate {
  id: number;
  email: string;
  password: string;
  oauthProvider: string | null;
  createdAt: Date;
  lastStudyDate: Date | null;
  xp: number;
  liveSessions: number;
  progressCount: number;
  lastProgressAt: Date | null;
  lastXpLogDate: Date | null;
  posts: number;
  comments: number;
  instructedCourses: number;
  arenaMatchesWithMembers: number;
}

export type SkipReason =
  | 'khong-phai-khach'
  | 'con-phien'
  | 'moi-hoat-dong'
  | 'co-tien-do'
  | 'co-bai-viet'
  | 'la-giang-vien'
  | 'co-tran-voi-thanh-vien';

export interface SelectOptions {
  now: Date;
  olderThanDays: number;
  includeWithProgress: boolean;
}

export interface Selection {
  toDelete: GuestCandidate[];
  skipped: { id: number; reason: SkipReason }[];
}

export function lastActivity(c: GuestCandidate): Date {
  const times = [
    c.createdAt,
    c.lastStudyDate,
    c.lastProgressAt,
    c.lastXpLogDate,
  ]
    .filter((d): d is Date => d !== null)
    .map((d) => d.getTime());
  return new Date(Math.max(...times));
}

function skipReason(
  c: GuestCandidate,
  cutoff: number,
  opts: SelectOptions,
): SkipReason | null {
  if (!isGuestEmail(c.email) || c.password !== '' || c.oauthProvider)
    return 'khong-phai-khach';
  if (c.liveSessions > 0) return 'con-phien';
  if (lastActivity(c).getTime() >= cutoff) return 'moi-hoat-dong';
  if (!opts.includeWithProgress && (c.progressCount > 0 || c.xp > 0)) {
    return 'co-tien-do';
  }
  if (c.posts > 0 || c.comments > 0) return 'co-bai-viet';
  if (c.instructedCourses > 0) return 'la-giang-vien';
  if (c.arenaMatchesWithMembers > 0) return 'co-tran-voi-thanh-vien';
  return null;
}

export function selectStaleGuests(
  candidates: readonly GuestCandidate[],
  opts: SelectOptions,
): Selection {
  const cutoff = opts.now.getTime() - opts.olderThanDays * 86_400_000;
  const out: Selection = { toDelete: [], skipped: [] };
  for (const c of candidates) {
    const reason = skipReason(c, cutoff, opts);
    if (reason) out.skipped.push({ id: c.id, reason });
    else out.toDelete.push(c);
  }
  return out;
}

export const splitRef = (ref: string): [string, string] => {
  const [table, column] = ref.split('.');
  return [table, column];
};
