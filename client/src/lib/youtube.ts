export interface ParsedYouTube {
  videoId: string;
  embedUrl: string;
}

export function parseYouTubeUrl(rawUrl: string): ParsedYouTube | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    videoId = url.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v');
    } else if (
      url.pathname.startsWith('/embed/') ||
      url.pathname.startsWith('/shorts/') ||
      url.pathname.startsWith('/live/')
    ) {
      videoId = url.pathname.split('/').filter(Boolean)[1] ?? null;
    }
  }

  if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    return null;
  }

  const t = url.searchParams.get('t') ?? url.searchParams.get('start');
  const startSec = t ? parseInt(t.replace(/[^0-9]/g, ''), 10) : 0;
  const startParam = startSec > 0 ? `&start=${startSec}` : '';

  return {
    videoId,
    embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0${startParam}`,
  };
}

export interface DetectedYouTubeMatch {
  parsed: ParsedYouTube;
  start: number;
  end: number;
}

const URL_TOKEN_RE = /(?:https?:\/\/|(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\/)[^\s<>()]+/gi;

export function findYouTubeUrlAtOffset(
  text: string,
  offset: number,
): DetectedYouTubeMatch | null {
  URL_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = URL_TOKEN_RE.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (offset >= start && offset <= end) {
      const parsed = parseYouTubeUrl(match[0]);
      if (parsed) {
        return { parsed, start, end };
      }
    }
  }
  return null;
}
