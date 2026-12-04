/**
 * Game screenshots: upload rules and the helpers around them.
 *
 * The rules mirror psray-api `App\Support\MediaPurpose::Screenshot` and
 * `config/media.php` (docs/media.md "用途"): change them together. The API
 * keeps the picture's ratio, scales the long side down to 2560 and stores
 * WebP. The browser does the same scaling first when a picture is bigger
 * (a 4K PNG uploads as a ~1 MB WebP instead of ~15 MB), and converts what the
 * API can't decode (HEIC, AVIF) when it can.
 */
import { API_IMAGE_TYPES, fitLongSide, formatFileSize, imageNeedsRedraw, prepareImageUpload, type UploadImageRule } from '~/utils/media'

const MB = 1024 * 1024
const GB = 1024 * MB

export const SCREENSHOT_RULE: UploadImageRule = {
  /** The API's limit on an uploaded file. */
  maxBytes: 20 * MB,
  /** Long side the API scales down to. */
  maxSide: 2560,
  /** Smallest picture the API takes, [width, height]. */
  minSize: [320, 180] as [number, number],
  /** What the API decodes itself; anything else is converted in the browser. */
  types: API_IMAGE_TYPES,
}

/** Longest caption, in characters. */
export const SCREENSHOT_CAPTION_MAX = 100

/**
 * Files above this are refused before they are decoded: what gets uploaded is
 * at most 20 MB anyway, so this only guards the browser's memory.
 */
export const SCREENSHOT_SOURCE_MAX_BYTES = 80 * MB

/**
 * Whether a picture goes up as it is or is redrawn in the browser first
 * ({@link imageNeedsRedraw} with the screenshot rule).
 */
export function screenshotNeedsRedraw(file: { type: string, size: number }, width: number, height: number): boolean {
  return imageNeedsRedraw(file, width, height, SCREENSHOT_RULE)
}

/** The size a picture is redrawn at: long side at most 2560, never enlarged. */
export function screenshotOutputSize(width: number, height: number): { width: number, height: number } {
  return fitLongSide(width, height, SCREENSHOT_RULE.maxSide)
}

/** The blob to upload for a picked file, or an {@link ImageFileError}. */
export function prepareScreenshot(file: File): Promise<Blob> {
  return prepareImageUpload(file, SCREENSHOT_RULE, SCREENSHOT_SOURCE_MAX_BYTES)
}

/** `1.24 GB`, `312.5 MB`, `48 KB`. */
export function formatStorage(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toFixed(2).replace(/\.?0+$/, '')} GB`
  return formatFileSize(bytes)
}

/** Share of a limit used, 0–1; `null` when there is no limit. */
export function usageShare(used: number, limit: number): number | null {
  if (limit <= 0) return null
  return Math.min(1, Math.max(0, used / limit))
}

// ── Upload choices, remembered on this device ────────────────────────────────

export interface ScreenshotUploadDefaults {
  isPublic: boolean
  watermarkPsn: boolean
  watermarkProfile: boolean
}

export const SCREENSHOT_DEFAULTS_KEY = 'psray:screenshot-upload'

/** First visit: public, no watermarks. */
export const SCREENSHOT_DEFAULTS: ScreenshotUploadDefaults = { isPublic: true, watermarkPsn: false, watermarkProfile: false }

/** Reads what was stored, falling back field by field on anything unexpected. */
export function parseUploadDefaults(raw: string | null): ScreenshotUploadDefaults {
  let stored: unknown
  try {
    stored = raw ? JSON.parse(raw) : null
  }
  catch {
    stored = null
  }
  const value = (stored && typeof stored === 'object' ? stored : {}) as Record<string, unknown>
  const flag = (key: keyof ScreenshotUploadDefaults) => (typeof value[key] === 'boolean' ? value[key] as boolean : SCREENSHOT_DEFAULTS[key])
  return { isPublic: flag('isPublic'), watermarkPsn: flag('watermarkPsn'), watermarkProfile: flag('watermarkProfile') }
}
