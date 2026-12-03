/** Past this width a QR stops scanning reliably on a phone camera. */
export const MAX_SHARE_URL = 1200;

/**
 * Links longer than a QR still work when copied, up to this size; anything
 * bigger is not one of ours and is rejected before it is inflated.
 */
export const MAX_SHARE_PAYLOAD = MAX_SHARE_URL * 2;
