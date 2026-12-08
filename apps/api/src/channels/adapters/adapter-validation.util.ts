export function validateDeliveryMode(
  config: Record<string, unknown>,
  errors: Record<string, string>,
): void {
  const mode = config.deliveryMode ?? 'sandbox';
  if (mode !== 'sandbox' && mode !== 'live') {
    errors.deliveryMode = 'Delivery mode must be "sandbox" or "live".';
  }
}
