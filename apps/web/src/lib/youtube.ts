/**
 * Latest uploads from the Hackers Colony YouTube channel.
 *
 * SERVER ONLY. Two data paths, picked automatically:
 *
 *   1. YOUTUBE_API_KEY set → the official YouTube Data API v3 (exact ISO
 *      timestamps, quota 1 unit per poll). Recommended when available.
 *   2. No key → the public channel page, parsed from its embedded
 *      `ytInitialData` payload. The Atom RSS endpoint is not used because
 *      YouTube answers it with 503 from datacenter IPs.
 *
 * Either way the result is cached in-process for 30 minutes, so a busy site
 * costs YouTube two requests an hour. When YouTube is unreachable the last
 * good list is served; with no list at all the UI simply hides the section —
 * nothing is invented and no stale title is presented as new.
 */

const DEFAULT_CHANNEL_ID = 'UCEey4KPWqWGGktb4Me8exeA';
const CACHE_TTL_MS = 30 * 60 * 1000;
/** After a failed fetch, sit out this long before trying YouTube again. */
const FAILURE_TTL_MS = 5 * 60 * 1000;
/** A video counts as "new" for this long after upload. */
export const NEW_VIDEO_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 9000;
const MAX_VIDEOS = 12;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** One video, already shaped for the UI. */
export interface YoutubeVideo {
  id: string;
  title: string;
  /** Canonical watch page — always youtube.com, never proxied. */
  watchUrl: string;
  /** Stable thumbnail URL (i.ytimg.com). */
  thumbnail: string;
  /** "4:52" when the list exposes it. */
  duration?: string;
  /** "1.9 thousand views" when the list exposes it. */
  viewsLabel?: string;
  /** "8 days ago" — relative on purpose, so cached HTML never lies. */
  publishedLabel?: string;
  /** Exact ISO timestamp, only from the official API path. */
  publishedAt?: string;
  /** True when uploaded within NEW_VIDEO_WINDOW_MS. */
  isNew: boolean;
}

let cache: { at: number; videos: YoutubeVideo[] } | null = null;
let failedAt = 0;

function channelId(): string {
  return (process.env.YOUTUBE_CHANNEL_ID ?? '').trim() || DEFAULT_CHANNEL_ID;
}

function apiKey(): string {
  return (process.env.YOUTUBE_API_KEY ?? '').trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Reads a nested property by path, returning '' when any step is missing. */
function dig(node: unknown, path: string[]): unknown {
  let current: unknown = node;
  for (const key of path) {
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return current;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** "8 days ago" / "2h ago" / "just now" → days since upload, or null. */
function relativeDays(label: string): number | null {
  const text = label.toLowerCase();
  if (!text) return null;
  if (/^(just now|today|streamed .* ago)$/.test(text)) return 0;

  const long = text.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s+ago/);
  if (long) {
    const n = Number(long[1]);
    const unit = long[2];
    const perUnit =
      unit === 'second'
        ? 1 / 86400
        : unit === 'minute'
          ? 1 / 1440
          : unit === 'hour'
            ? 1 / 24
            : unit === 'day'
              ? 1
              : unit === 'week'
                ? 7
                : unit === 'month'
                  ? 30
                  : 365;
    return n * perUnit;
  }

  const short = text.match(/(\d+)\s*([smhdw])\s+ago/);
  if (short) {
    const n = Number(short[1]);
    const perUnit: Record<string, number> =
      { s: 1 / 86400, m: 1 / 1440, h: 1 / 24, d: 1, w: 7 };
    const factor = perUnit[short[2]];
    return factor === undefined ? null : n * factor;
  }
  return null;
}

/**
 * Whether a relative upload label ("3 hours ago") falls inside the new-video
 * window. Exported because the badge decisions are worth testing directly.
 */
export function isNewUpload(label: string): boolean {
  const days = relativeDays(label);
  if (days === null) return false;
  return days * 24 * 60 * 60 * 1000 <= NEW_VIDEO_WINDOW_MS;
}

/** Normalises a title: single spaces, no control characters, sane length. */
function cleanTitle(value: string): string {
  const collapsed = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return collapsed.length > 200 ? `${collapsed.slice(0, 199)}…` : collapsed;
}

function isVideoId(value: string): boolean {
  return /^[A-Za-z0-9_-]{11}$/.test(value);
}

function toVideo(input: {
  id: string;
  title: string;
  duration?: string;
  viewsLabel?: string;
  publishedLabel?: string;
  publishedAt?: string;
}): YoutubeVideo | null {
  if (!isVideoId(input.id)) return null;
  const title = cleanTitle(input.title);
  if (!title) return null;

  const isNew = input.publishedAt
    ? Date.now() - new Date(input.publishedAt).getTime() <= NEW_VIDEO_WINDOW_MS
    : input.publishedLabel
      ? isNewUpload(input.publishedLabel)
      : false;

  return {
    id: input.id,
    title,
    watchUrl: `https://www.youtube.com/watch?v=${input.id}`,
    thumbnail: `https://i.ytimg.com/vi/${input.id}/hqdefault.jpg`,
    ...(input.duration ? { duration: input.duration } : {}),
    ...(input.viewsLabel ? { viewsLabel: input.viewsLabel } : {}),
    ...(input.publishedLabel ? { publishedLabel: input.publishedLabel } : {}),
    ...(input.publishedAt ? { publishedAt: input.publishedAt } : {}),
    isNew,
  };
}

/** Current YouTube grid layout: one `lockupViewModel` per video card. */
function parseLockup(node: unknown): YoutubeVideo | null {
  if (!isRecord(node)) return null;
  const type = str(node.contentType);
  if (type && type !== 'LOCKUP_CONTENT_TYPE_VIDEO') return null;

  const id = str(node.contentId);

  const labels: string[] = [];
  for (const row of asArray(dig(node, ['metadata', 'lockupMetadataViewModel', 'metadata', 'contentMetadataViewModel', 'metadataRows']))) {
    for (const part of asArray(dig(row, ['metadataParts']))) {
      const label = str(dig(part, ['accessibilityLabel'])) || str(dig(part, ['text', 'content']));
      if (label) labels.push(label);
    }
  }

  let duration: string | undefined;
  for (const overlay of asArray(dig(node, ['contentImage', 'thumbnailViewModel', 'overlays']))) {
    for (const badge of asArray(dig(overlay, ['thumbnailBottomOverlayViewModel', 'badges']))) {
      const text = str(dig(badge, ['thumbnailBadgeViewModel', 'text']));
      if (/^\d+:\d{2}(:\d{2})?$/.test(text) || text === 'LIVE') duration = text;
    }
  }

  const viewsLabel = labels.find((label) => /view/i.test(label));
  const publishedLabel =
    labels.find((label) => /\bago\b/i.test(label) && !/view/i.test(label)) ??
    labels.find((label) => /\b(streamed|premiere|scheduled)\b/i.test(label));

  return toVideo({
    id,
    title: str(dig(node, ['metadata', 'lockupMetadataViewModel', 'title', 'content'])),
    ...(duration ? { duration } : {}),
    ...(viewsLabel ? { viewsLabel } : {}),
    ...(publishedLabel ? { publishedLabel } : {}),
  });
}

/** Older layout still served to some clients: `videoRenderer`. */
function parseLegacyRenderer(node: unknown): YoutubeVideo | null {
  if (!isRecord(node)) return null;
  const id = str(node.videoId);
  const title =
    str(dig(node, ['title', 'simpleText'])) ||
    str(dig(node, ['title', 'runs', '0', 'text']));
  const publishedLabel = str(dig(node, ['publishedTimeText', 'simpleText']));
  const viewsLabel = str(dig(node, ['viewCountText', 'simpleText']));
  const duration = str(dig(node, ['lengthText', 'simpleText']));

  return toVideo({
    id,
    title,
    ...(duration ? { duration } : {}),
    ...(viewsLabel ? { viewsLabel } : {}),
    ...(publishedLabel ? { publishedLabel } : {}),
  });
}

/** Pulls `var ytInitialData = {...};` out of a channel page. */
function readInitialData(html: string): unknown {
  const marker = 'var ytInitialData = ';
  const start = html.indexOf(marker);
  if (start < 0) return null;
  const from = start + marker.length;
  const end = html.indexOf('</script>', from);
  if (end < 0) return null;
  let json = html.slice(from, end).trim();
  if (json.endsWith(';')) json = json.slice(0, -1);
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

/** Walks the payload, collecting video cards in page order. */
function collectVideos(node: unknown, out: YoutubeVideo[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collectVideos(child, out);
    return;
  }
  if (!isRecord(node)) return;

  const lockup = node.lockupViewModel;
  if (lockup !== undefined) {
    const video = parseLockup(lockup);
    if (video) out.push(video);
  }
  const renderer = node.videoRenderer;
  if (renderer !== undefined) {
    const video = parseLegacyRenderer(renderer);
    if (video) out.push(video);
  }

  for (const value of Object.values(node)) collectVideos(value, out);
}

function unique(videos: YoutubeVideo[]): YoutubeVideo[] {
  const seen = new Set<string>();
  const out: YoutubeVideo[] = [];
  for (const video of videos) {
    if (seen.has(video.id)) continue;
    seen.add(video.id);
    out.push(video);
  }
  return out;
}

/** Official API path. Returns null when the key is absent or the call fails. */
async function fetchViaApi(limit: number): Promise<YoutubeVideo[] | null> {
  const key = apiKey();
  if (!key) return null;

  // The uploads playlist of a channel is its UC id with the "UC" prefix as "UU".
  const uploads = channelId().replace(/^UC/, 'UU');
  const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
  url.searchParams.set('part', 'snippet,contentDetails');
  url.searchParams.set('playlistId', uploads);
  url.searchParams.set('maxResults', String(Math.min(limit, 50)));
  url.searchParams.set('key', key);

  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) return null;

  const json = (await res.json()) as unknown;
  const items = asArray(dig(json, ['items']));

  const videos: YoutubeVideo[] = [];
  for (const item of items) {
    const videoId = str(dig(item, ['contentDetails', 'videoId'])) || str(dig(item, ['snippet', 'resourceId', 'videoId']));
    const publishedAt = str(dig(item, ['snippet', 'publishedAt']));
    const parsedDate = publishedAt ? new Date(publishedAt) : null;
    const label =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(
            -Math.round((Date.now() - parsedDate.getTime()) / 86400000),
            'day'
          )
        : undefined;

    const video = toVideo({
      id: videoId,
      title: str(dig(item, ['snippet', 'title'])),
      ...(publishedAt ? { publishedAt } : {}),
      ...(label ? { publishedLabel: label } : {}),
    });
    if (video) videos.push(video);
  }

  return videos.length > 0 ? videos : null;
}

/** Public channel page path — no key needed. */
async function fetchViaChannelPage(limit: number): Promise<YoutubeVideo[] | null> {
  const res = await fetch(`https://www.youtube.com/channel/${channelId()}/videos`, {
    cache: 'no-store',
    headers: {
      'User-Agent': BROWSER_UA,
      'Accept-Language': 'en-US,en;q=0.9',
      Accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) return null;

  const html = await res.text();
  const data = readInitialData(html);
  if (!data) return null;

  const found: YoutubeVideo[] = [];
  collectVideos(data, found);
  const videos = unique(found).slice(0, Math.max(1, limit));
  return videos.length > 0 ? videos : null;
}

/**
 * Newest uploads first. Never throws: on failure the last good list is
 * returned, and with no list the caller renders nothing.
 */
export async function getLatestVideos(limit = 6): Promise<YoutubeVideo[]> {
  const want = Math.min(Math.max(limit, 1), MAX_VIDEOS);
  const now = Date.now();

  if (cache && now - cache.at < CACHE_TTL_MS) {
    return cache.videos.slice(0, want);
  }
  if (now - failedAt < FAILURE_TTL_MS) {
    return cache ? cache.videos.slice(0, want) : [];
  }

  try {
    const videos = (await fetchViaApi(want)) ?? (await fetchViaChannelPage(want));
    if (!videos) throw new Error('no videos parsed');

    cache = { at: now, videos };
    failedAt = 0;
    return videos.slice(0, want);
  } catch (error) {
    failedAt = now;
    const reason =
      error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'fetch failed';
    console.warn('[youtube] latest videos unavailable:', reason);
    return cache ? cache.videos.slice(0, want) : [];
  }
}

/** True when this channel has a cached upload that is still "new". */
export async function getNewVideo(): Promise<YoutubeVideo | null> {
  const [video] = await getLatestVideos(1);
  return video && video.isNew ? video : null;
}
