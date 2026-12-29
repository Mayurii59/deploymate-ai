export const MAX_LOG_LENGTH = 15000;

export function truncateLog(rawText = '', maxLength = MAX_LOG_LENGTH) {
  const input = typeof rawText === 'string' ? rawText : '';
  if (input.length <= maxLength) {
    return {
      text: input,
      wasTruncated: false,
      originalLength: input.length,
    };
  }

  // Keep the start and the end because deployment errors usually appear near the tail.
  const headLength = Math.floor(maxLength * 0.25);
  const tailLength = maxLength - headLength - 64;
  const text = `${input.slice(0, headLength)}\n\n... [log truncated for safe storage] ...\n\n${input.slice(
    input.length - tailLength
  )}`;

  return {
    text,
    wasTruncated: true,
    originalLength: input.length,
  };
}
