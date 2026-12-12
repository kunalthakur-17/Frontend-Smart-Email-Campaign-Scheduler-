const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfLocalDay(dt) {
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

/**
 * Format a completed campaign timestamp into a friendly label like
 * "Completed today", "Completed 1 day ago", or "Completed 2 days ago".
 */
export function formatCompletedAgo(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "";
  const today = startOfLocalDay(new Date());
  const target = startOfLocalDay(dt);
  const diffDays = Math.max(0, Math.round((today - target) / MS_PER_DAY));
  if (diffDays === 0) return "Completed today";
  if (diffDays === 1) return "Completed 1 day ago";
  return `Completed ${diffDays} days ago`;
}

/**
 * Format a future scheduled start timestamp into a friendly countdown like
 * "Starts in 10 days", "Starts in 1 day", or "Starts today".
 */
export function formatStartsIn(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "";
  const now = new Date();
  if (dt <= now) return "";

  const today = startOfLocalDay(now);
  const target = startOfLocalDay(dt);
  const diffDays = Math.round((target - today) / MS_PER_DAY);
  if (diffDays <= 0) {
    const hours = Math.max(1, Math.ceil((dt - now) / (60 * 60 * 1000)));
    return hours === 1 ? "Starts today (in ~1 hr)" : `Starts today (in ${hours} hrs)`;
  }
  if (diffDays === 1) return "Starts in 1 day";
  return `Starts in ${diffDays} days`;
}
