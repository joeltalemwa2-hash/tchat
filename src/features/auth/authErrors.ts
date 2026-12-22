export function authErrorMessage(
  error: { message?: string; status?: number; code?: string },
  t: (key: string, options?: Record<string, unknown>) => string,
) {
  const message = error.message ?? '';
  const code = error.code ?? '';
  if (error.status === 429 || code === 'over_email_send_rate_limit' || /rate.?limit|too many|cooldown/i.test(message)) {
    const secondsMatch = message.match(/(\d+)\s*(seconds?|secs?|s)\b/i);
    const minutesMatch = message.match(/(\d+)\s*(minutes?|mins?|m)\b/i);
    const seconds = secondsMatch ? Number(secondsMatch[1]) : minutesMatch ? Number(minutesMatch[1]) * 60 : 60;
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    return t('rateLimited', { minutes });
  }
  if (/invalid login credentials|invalid_credentials/i.test(message)) return t('invalidCredentials');
  if (/email not confirmed/i.test(message)) return t('emailConfirmationRequired');
  if (/user already registered|already been registered/i.test(message)) return t('accountExists');
  return t('authGenericError');
}
