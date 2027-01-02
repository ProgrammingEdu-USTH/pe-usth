const SHA_RE = /^[0-9a-f]{7,40}$/i;

export function docBuildSha(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  for (const ten of ['RENDER_GIT_COMMIT', 'GIT_COMMIT_SHA']) {
    const v = env[ten]?.trim();
    if (v && SHA_RE.test(v)) return v.toLowerCase();
  }
  return null;
}
