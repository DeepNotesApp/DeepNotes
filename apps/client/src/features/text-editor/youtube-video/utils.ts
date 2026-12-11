/**
 * What a video node stores is written by whoever can edit the page (it also
 * arrives in pasted and imported notes), and every viewer's browser loads it in
 * a frame. So the stored string is never used as an address: only an id and a
 * few numbers are read out of it, and the address is built here.
 */

const EMBED_BASE = 'https://www.youtube-nocookie.com/embed/';

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const SHORT_HOSTS = new Set(['youtu.be', 'www.youtu.be']);

/** An address typed without its scheme, such as `youtube.com/watch?v=x` */
const SCHEMELESS =
  /^(?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\//i;

const ID = /^[\w-]+$/;

export interface YoutubeVideo {
  videoId?: string;
  playlistId?: string;
  startSeconds?: number;
}

/** `90`, `90s`, `1h2m3s` -> seconds */
function parseTime(value: string | null) {
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(value ?? '');

  if (match == null) {
    return undefined;
  }

  const [, hours, minutes, seconds] = match;
  const total =
    Number(hours ?? 0) * 3600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0);

  return total > 0 && Number.isSafeInteger(total) ? total : undefined;
}

/** The video or playlist a stored address means, or `null` if it is neither */
export function parseYoutubeUrl(stored: unknown): YoutubeVideo | null {
  if (typeof stored !== 'string') {
    return null;
  }

  let address = stored.trim();

  if (SCHEMELESS.test(address)) {
    address = `https://${address.replace(/^\/\//, '')}`;
  }

  let url: URL;

  try {
    url = new URL(address);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  const segments = url.pathname.split('/').filter(Boolean);

  let videoId: string | undefined;

  if (SHORT_HOSTS.has(url.hostname)) {
    videoId = segments[0];
  } else if (YOUTUBE_HOSTS.has(url.hostname)) {
    if (segments[0] === 'watch') {
      videoId = url.searchParams.get('v') ?? undefined;
    } else if (['embed', 'shorts', 'live', 'v'].includes(segments[0])) {
      videoId = segments[1];
    } else if (segments[0] !== 'playlist') {
      return null;
    }
  } else {
    return null;
  }

  // "videoseries" is how an embed address spells a playlist
  if (videoId === 'videoseries' || !ID.test(videoId ?? '')) {
    videoId = undefined;
  }

  const list = url.searchParams.get('list');
  const playlistId = list != null && ID.test(list) ? list : undefined;

  if (videoId == null && playlistId == null) {
    return null;
  }

  return {
    videoId,
    playlistId,
    startSeconds: parseTime(
      url.searchParams.get('start') ?? url.searchParams.get('t'),
    ),
  };
}

/** The address of the frame, or `null` when there must be no frame */
export function getYoutubeEmbedUrl(stored: unknown, start?: unknown) {
  const video = parseYoutubeUrl(stored);

  if (video == null) {
    return null;
  }

  const url = new URL(`${EMBED_BASE}${video.videoId ?? 'videoseries'}`);

  if (video.playlistId != null) {
    url.searchParams.set('list', video.playlistId);
  }

  const startSeconds =
    typeof start === 'number' && Number.isSafeInteger(start) && start > 0
      ? start
      : video.startSeconds;

  if (startSeconds != null) {
    url.searchParams.set('start', String(startSeconds));
  }

  return url.toString();
}

/** A width or height as the document may hold it, if it is a sane number */
export function frameSize(value: unknown) {
  const size = typeof value === 'string' ? Number(value) : value;

  return typeof size === 'number' && Number.isFinite(size) && size > 0
    ? size
    : undefined;
}
