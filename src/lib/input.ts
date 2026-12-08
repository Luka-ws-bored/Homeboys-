export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export type PhoneNormalizeResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export function normalizeNigerianPhone(value: string): PhoneNormalizeResult {
  const cleaned = value.trim().replace(/[\s\-()]/g, '');

  if (!cleaned) {
    return {
      ok: false,
      error: 'Enter a Nigerian phone number, such as 0803 123 4567.',
    };
  }

  let subscriber = '';

  if (cleaned.startsWith('+234')) {
    subscriber = cleaned.slice(4);
  } else if (cleaned.startsWith('234')) {
    subscriber = cleaned.slice(3);
  } else if (cleaned.startsWith('0')) {
    subscriber = cleaned.slice(1);
  } else {
    return {
      ok: false,
      error: 'Start with 0, 234, or +234, such as 0803 123 4567.',
    };
  }

  if (!/^[789][01]\d{8}$/.test(subscriber)) {
    return {
      ok: false,
      error: 'Use 10 digits after the country code, such as +234 803 123 4567.',
    };
  }

  return { ok: true, value: `+234${subscriber}` };
}
