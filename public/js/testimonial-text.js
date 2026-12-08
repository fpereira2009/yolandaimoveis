export const MIN_TESTIMONIALS = 3;

export const testimonialLength = value => [...value].length;

export function normalizeTestimonial(value) {
  return value.normalize('NFC')
    .replace(/&(?:lt|#0*60|#x0*3c);/giu, '<')
    .replace(/&(?:gt|#0*62|#x0*3e);/giu, '>')
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?(?:<\/\s*\1\s*>|$)/giu, ' ')
    .replace(/<!--[\s\S]*?(?:-->|$)|<[^>]*>/gu, ' ')
    .replace(/\[([^\]\r\n]*)\]\([^\r\n)]*\)/gu, '$1')
    .replace(/(?:\b[a-z][a-z\d+.-]*:\/\/|\bmailto:|\btel:|\bwww\.)[^\s<>]+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:[\w-]+\.)+(?:[a-z]{2,})(?:\/[^\s<>]*)?\b/giu, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n[ \n]*/g, '\n')
    .trim();
}
