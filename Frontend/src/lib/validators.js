// Nepali mobile numbers: 10 digits starting with 9, optionally prefixed with +977 / 977.
export const NEPALI_PHONE_REGEX = /^(\+?977[-\s]?)?9\d{9}$/;
export const NEPALI_PHONE_MESSAGE = 'Enter a valid Nepali mobile number (e.g. 98XXXXXXXX)';

export function isValidNepaliPhone(value) {
  return typeof value === 'string' && NEPALI_PHONE_REGEX.test(value.trim());
}
