/** GitHub URL of the open-source repo for display; null if SOURCE_REPO isn't set yet. */
export function repoUrl(): string | null {
  const repo = (process.env.SOURCE_REPO || "").trim();
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) ? `https://github.com/${repo}` : null;
}
