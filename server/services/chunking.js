function normalizeText(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function chunkByChars(text, chunkSize = 3000, overlap = 200) {
  const t = normalizeText(text);
  if (!t) return [];
  const size = Math.max(200, Number(chunkSize) || 3000);
  const ov = Math.max(0, Math.min(size - 1, Number(overlap) || 200));

  const chunks = [];
  let start = 0;
  while (start < t.length) {
    const end = Math.min(t.length, start + size);
    const slice = t.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= t.length) break;
    start = Math.max(0, end - ov);
  }
  return chunks;
}

function needsOcrHeuristic(extractedText, pageCount) {
  const t = String(extractedText || '').trim();
  const pages = Number(pageCount || 0) || 0;
  if (!t) return true;
  if (pages >= 5) {
    const avgChars = t.length / pages;
    if (avgChars < 120) return true;
  }
  return false;
}

module.exports = {
  normalizeText,
  chunkByChars,
  needsOcrHeuristic,
};

