import { SurveyDto } from './dto/user.dto';

export function pickRoadmapTemplate(data: SurveyDto): string | null {
  const norm = (v?: string) => v?.trim().toLowerCase() || null;

  return norm(data.career_target) ?? norm(data.language) ?? norm(data.domain);
}
