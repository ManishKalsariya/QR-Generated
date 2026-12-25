import QRCodeStyling, {
  type CornerSquareType,
  type DotType,
  type GradientType,
} from 'qr-code-styling'
import { useEffect, useRef } from 'react'

/* ── Shared style interface ─────────────────────────────────────── */
export interface QrStyle {
  dotShape: DotType
  cornerShape: CornerSquareType
  fgColor: string
  bgColor: string
  useGradient: boolean
  gradientColor: string
  gradientType: GradientType
  logoUrl?: string
}

/* ── Build qr-code-styling options ─────────────────────────────── */
export function buildQrOptions(
  data: string,
  style: QrStyle,
  size: number,
  renderType: 'svg' | 'canvas' = 'svg',
): ConstructorParameters<typeof QRCodeStyling>[0] {
  const gradient = style.useGradient
    ? {
        type: style.gradientType,
        rotation: 0,
        colorStops: [
          { offset: 0, color: style.fgColor },
          { offset: 1, color: style.gradientColor },
        ],
      }
    : undefined

  return {
    width: size,
    height: size,
    type: renderType,
    data,
    qrOptions: { errorCorrectionLevel: 'H' },
    dotsOptions: {
      type: style.dotShape,
      ...(gradient ? { gradient } : { color: style.fgColor }),
    },
    backgroundOptions: { color: style.bgColor },
    cornersSquareOptions: { type: style.cornerShape, color: style.fgColor },
    cornersDotOptions: { color: style.fgColor },
    ...(style.logoUrl
      ? { image: style.logoUrl, imageOptions: { margin: 6, hideBackgroundDots: true } }
      : {}),
  }
}

/* ── Canvas helpers ─────────────────────────────────────────────── */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

/* ── Download payment card at 1024 px ──────────────────────────── */
export async function downloadPaymentCard(
  pa: string,
  pn: string,
  upiData: string,
  style: QrStyle,
) {
  const QR_SIZE = 560
  const CW = 1024
  const CH = 1400
  const PAD = 40
  const HEADER_H = 310

  // 1. Render high-res QR to PNG blob
  const hiQr = new QRCodeStyling(buildQrOptions(upiData, style, QR_SIZE, 'canvas'))
  const blob = await hiQr.getRawData('png')
  if (!blob) return
  const qrUrl = URL.createObjectURL(blob)
  const qrImg = await loadImage(qrUrl)
  URL.revokeObjectURL(qrUrl)

  // 2. Create canvas
  const canvas = document.createElement('canvas')
  canvas.width = CW
  canvas.height = CH
  const ctx = canvas.getContext('2d')!

  // Page background
  ctx.fillStyle = '#f5f3ff'
  ctx.fillRect(0, 0, CW, CH)

  // Card (white with shadow)
  ctx.save()
  roundRect(ctx, PAD, PAD, CW - PAD * 2, CH - PAD * 2, 56)
  ctx.shadowColor = 'rgba(76,29,149,0.22)'
  ctx.shadowBlur = 72
  ctx.shadowOffsetY = 10
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()

  // Clip all subsequent draws to card shape
  ctx.save()
  roundRect(ctx, PAD, PAD, CW - PAD * 2, CH - PAD * 2, 56)
  ctx.clip()

  // Header gradient
  const hGrad = ctx.createLinearGradient(PAD, PAD, CW - PAD, PAD + HEADER_H)
  hGrad.addColorStop(0, '#2e0763')
  hGrad.addColorStop(1, '#7c3aed')
  ctx.fillStyle = hGrad
  ctx.fillRect(PAD, PAD, CW - PAD * 2, HEADER_H)

  // Dot-grid texture on header
  ctx.fillStyle = 'rgba(255,255,255,0.07)'
  for (let gx = 72; gx < CW - PAD; gx += 36) {
    for (let gy = 55; gy < PAD + HEADER_H; gy += 36) {
      ctx.beginPath()
      ctx.arc(gx, gy, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore() // end card clip

  // "SCAN & PAY" label
  ctx.fillStyle = 'rgba(255,255,255,0.48)'
  ctx.font = '500 28px system-ui,-apple-system,Helvetica,sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('SCAN  &  PAY', CW / 2, PAD + 108)

  // Payee name
  ctx.fillStyle = '#ffffff'
  ctx.font = `bold 68px system-ui,-apple-system,Helvetica,sans-serif`
  ctx.textAlign = 'center'
  const displayName = pn.length > 20 ? pn.slice(0, 18) + '…' : pn
  ctx.fillText(displayName, CW / 2, PAD + 230)

  // QR white box
  const QR_BOX = QR_SIZE + 48
  const qrBoxX = (CW - QR_BOX) / 2
  const qrBoxY = PAD + HEADER_H + 52

  ctx.save()
  roundRect(ctx, qrBoxX, qrBoxY, QR_BOX, QR_BOX, 24)
  ctx.shadowColor = 'rgba(76,29,149,0.12)'
  ctx.shadowBlur = 28
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()

  ctx.drawImage(qrImg, qrBoxX + 24, qrBoxY + 24, QR_SIZE, QR_SIZE)

  const belowQr = qrBoxY + QR_BOX

  // UPI ID
  ctx.fillStyle = '#5b21b6'
  ctx.font = '600 36px system-ui,-apple-system,Helvetica,sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(pa, CW / 2, belowQr + 72)

  // Thin divider
  ctx.strokeStyle = 'rgba(139,92,246,0.18)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(130, belowQr + 106)
  ctx.lineTo(CW - 130, belowQr + 106)
  ctx.stroke()

  // Footer
  ctx.fillStyle = '#9ca3af'
  ctx.font = '400 30px system-ui,-apple-system,Helvetica,sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Scan to pay with any UPI app', CW / 2, belowQr + 160)

  // Generic UPI badge (text only, no logos)
  ctx.fillStyle = 'rgba(109,40,217,0.28)'
  ctx.font = 'bold 24px system-ui,-apple-system,Helvetica,sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('⬡  UPI  PAYMENT', CW / 2, belowQr + 204)

  // Save as PNG
  canvas.toBlob(b => {
    if (!b) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(b)
    a.download = `payment-card-${pa}.png`
    a.click()
  }, 'image/png')
}

/* ── Payment card preview (React component) ─────────────────────── */
// Singleton QR instance for the in-card preview
const cardPreviewQr = new QRCodeStyling({
  width: 180,
  height: 180,
  type: 'svg',
  data: 'upi://pay?pa=example@bank&pn=Payee&cu=INR',
  qrOptions: { errorCorrectionLevel: 'H' },
  dotsOptions: { color: '#6d28d9', type: 'rounded' },
  backgroundOptions: { color: '#ffffff' },
  cornersSquareOptions: { color: '#4c1d95', type: 'extra-rounded' },
  cornersDotOptions: { color: '#7c3aed' },
})

interface CardPreviewProps {
  pa: string
  pn: string
  upiData: string
  style: QrStyle
}

export function PaymentCardPreview({ pa, pn, upiData, style }: CardPreviewProps) {
  const qrRef = useRef<HTMLDivElement>(null)

  // Mount
  useEffect(() => {
    const el = qrRef.current
    if (!el) return
    el.innerHTML = ''
    cardPreviewQr.append(el)
  }, [])

  // Sync data + style
  useEffect(() => {
    cardPreviewQr.update(buildQrOptions(upiData, style, 180))
  }, [upiData, style])

  return (
    <div className="w-full rounded-2xl overflow-hidden shadow-xl shadow-violet-900/30 border border-violet-400/10">
      {/* Header */}
      <div className="relative bg-gradient-to-br from-violet-950 to-violet-600 px-5 pt-4 pb-5 text-center overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <p className="relative text-white/50 text-[9px] tracking-[0.28em] font-semibold uppercase">
          Scan &amp; Pay
        </p>
        <p className="relative text-white font-bold text-base mt-0.5 truncate">{pn}</p>
      </div>

      {/* Body */}
      <div className="bg-white flex flex-col items-center gap-2.5 px-5 py-4">
        {/* Embedded QR */}
        <div className="rounded-xl shadow-sm shadow-violet-100 p-1.5 bg-white border border-violet-50">
          <div ref={qrRef} />
        </div>

        {/* UPI ID */}
        <p className="text-violet-700 font-semibold text-xs">{pa}</p>

        <div className="w-full h-px bg-violet-50" />

        <p className="text-gray-400 text-[11px] pb-0.5">Scan to pay with any UPI app</p>
      </div>
    </div>
  )
}
