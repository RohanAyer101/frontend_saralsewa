export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (data?.message) return data.message;
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (!error?.response) return 'Cannot reach the Saral Sewa server. Is the API running on port 4000?';
  return fallback;
}

export function getApiErrorDetails(error) {
  const details = error?.response?.data?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, item) => {
    if (item?.field) acc[item.field] = item.message;
    return acc;
  }, {});
}

export function getApiErrorCode(error) {
  return error?.response?.data?.code || null;
}
