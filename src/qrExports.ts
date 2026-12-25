import { Capacitor } from '@capacitor/core'
import { Camera, CameraPermissionState } from '@capacitor/camera'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { jsPDF } from 'jspdf'
import QRCodeStyling from 'qr-code-styling'
import { buildQrOptions, type QrStyle } from './PaymentCard'

// ── Helpers ────────────────────────────────────────────────────────

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

/** Strip the `data:<mime>;base64,` prefix to get the raw base64 string. */
function stripDataUrlPrefix(dataUrl: string): string {
  return dataUrl.split(',')[1] ?? ''
}

/**
 * Request camera permission on native (needed for the QR scanner).
 * Returns the granted state. No-op on the web.
 */
export async function requestCameraPermission(): Promise<CameraPermissionState | 'granted'> {
  if (!Capacitor.isNativePlatform()) return 'granted'
  const status = await Camera.requestPermissions({ permissions: ['camera'] })
  return status.camera
}

/**
 * Download the current QR code as an SVG file.
 */
export async function downloadQrSvg(data: string, style: QrStyle, filename = 'qr-code'): Promise<void> {
  const qr = new QRCodeStyling(buildQrOptions(data, style, 512, 'svg'))
  await qr.download({ name: filename, extension: 'svg' })
}

/**
 * Generate a print-ready PDF at exactly 10 × 10 cm containing the QR code
 * centred on the page with a white background.
 */
export async function downloadQrPdf(data: string, style: QrStyle, filename = 'qr-code'): Promise<void> {
  const PAGE_MM = 100
  const MARGIN_MM = 5
  const QR_MM = PAGE_MM - MARGIN_MM * 2

  const SCALE = 4
  const QR_PX = Math.round((QR_MM / 25.4) * 96 * SCALE)

  const qr = new QRCodeStyling(buildQrOptions(data, style, QR_PX, 'canvas'))
  const blob = await qr.getRawData('png')
  if (!blob) throw new Error('Failed to render QR to PNG')

  const imgData = await blobToBase64(blob)

  const doc = new jsPDF({
    unit: 'mm',
    format: [PAGE_MM, PAGE_MM],
    orientation: 'portrait',
  })

  doc.setFillColor(255, 255, 255)
  doc.rect(0, 0, PAGE_MM, PAGE_MM, 'F')
  doc.addImage(imgData, 'PNG', MARGIN_MM, MARGIN_MM, QR_MM, QR_MM)
  doc.save(`${filename}.pdf`)
}

/**
 * Save the QR code PNG to the device photo gallery (native) or trigger a
 * download (web).
 *
 * On Android/iOS this uses @capacitor/filesystem to write the file into the
 * external storage / photo album directory.
 */
export async function saveQrToGallery(
  data: string,
  style: QrStyle,
  filename = 'qr-code',
): Promise<void> {
  const qr = new QRCodeStyling(buildQrOptions(data, style, 512, 'canvas'))
  const blob = await qr.getRawData('png')
  if (!blob) throw new Error('Failed to render QR')

  if (Capacitor.isNativePlatform()) {
    const dataUrl = await blobToBase64(blob)
    const base64Data = stripDataUrlPrefix(dataUrl)
    await Filesystem.writeFile({
      path: `${filename}.png`,
      data: base64Data,
      directory: Directory.Documents,
    })
  } else {
    // Web fallback: trigger PNG download
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${filename}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
}

/**
 * Share the QR code PNG via the native share sheet (native) or the Web Share
 * API (browser), falling back to a PNG download when neither is available.
 */
export async function shareQr(
  data: string,
  style: QrStyle,
  title = 'QR Code',
  filename = 'qr-code',
): Promise<void> {
  const qr = new QRCodeStyling(buildQrOptions(data, style, 512, 'canvas'))
  const blob = await qr.getRawData('png')
  if (!blob) throw new Error('Failed to render QR')

  if (Capacitor.isNativePlatform()) {
    // Write to a temp file then share its path
    const dataUrl = await blobToBase64(blob)
    const base64Data = stripDataUrlPrefix(dataUrl)
    const writeResult = await Filesystem.writeFile({
      path: `${filename}.png`,
      data: base64Data,
      directory: Directory.Cache,
    })
    await Share.share({
      title,
      text: `Scan this QR code: ${data}`,
      url: writeResult.uri,
      dialogTitle: title,
    })
  } else {
    // Browser: try Web Share API with file, then fall back to download
    const file = new File([blob], `${filename}.png`, { type: 'image/png' })
    const canShare =
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })

    if (canShare) {
      await navigator.share({
        title,
        text: `Scan this QR code: ${data}`,
        files: [file],
      })
    } else {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${filename}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    }
  }
}
