export function pickRoadmapTemplate(data: {
  career_target?: string;
  language?: string;
  domain?: string;
}): string | null {
  const norm = (v?: string) => v?.trim().toLowerCase() || null;

  return norm(data.career_target) ?? norm(data.language) ?? norm(data.domain);
}
