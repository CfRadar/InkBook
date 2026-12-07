function collectTipTapText(node: unknown, parts: string[]): void {
  if (!node || typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;
  if (typeof obj.text === 'string') {
    parts.push(obj.text);
  }
  if (obj.attrs && typeof obj.attrs === 'object') {
    const latex = (obj.attrs as Record<string, unknown>).latex;
    if (typeof latex === 'string' && latex.trim()) {
      parts.push(latex);
    }
  }
  if (Array.isArray(obj.content)) {
    for (const child of obj.content) {
      collectTipTapText(child, parts);
    }
  }
}

export function extractPageSearchText(content: Record<string, unknown>): string {
  const parts: string[] = [];
  if (Array.isArray(content.blocks)) {
    for (const block of content.blocks) {
      if (block && typeof block === 'object') {
        collectTipTapText((block as Record<string, unknown>).content, parts);
      }
    }
  }
  if (Array.isArray(content.floating)) {
    for (const item of content.floating) {
      if (item && typeof item === 'object') {
        const caption = (item as Record<string, unknown>).caption;
        if (typeof caption === 'string' && caption.trim()) {
          parts.push(caption.trim());
        }
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function extractQASearchText(content: Record<string, unknown>): string {
  const parts: string[] = [];
  if (Array.isArray(content.items)) {
    for (const item of content.items) {
      if (item && typeof item === 'object') {
        const qa = item as Record<string, unknown>;
        if (typeof qa.tag === 'string') parts.push(qa.tag);
        if (qa.question && typeof qa.question === 'object') {
          collectTipTapText((qa.question as Record<string, unknown>).content, parts);
        }
        if (qa.answer && typeof qa.answer === 'object') {
          collectTipTapText((qa.answer as Record<string, unknown>).content, parts);
        }
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
