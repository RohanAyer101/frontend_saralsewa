import { BOOKING_TRANSITIONS, PROVIDER_ALLOWED_TRANSITIONS } from '../../config/constants.js';

export function canTransition(from, to, actor = 'PROVIDER') {
  if (actor === 'PROVIDER') {
    return (PROVIDER_ALLOWED_TRANSITIONS[from] || []).includes(to);
  }
  if (actor === 'ADMIN') {
    return (BOOKING_TRANSITIONS[from] || []).includes(to);
  }
  if (actor === 'CUSTOMER') {
    return from === 'CONFIRMED' && to === 'CANCELLED';
  }
  return false;
}

export function allowedProviderNextStatuses(status) {
  return PROVIDER_ALLOWED_TRANSITIONS[status] || [];
}
