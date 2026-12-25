/**
 * ImageStyleQR.tsx
 *
 * Renders a QR code "painted" over a user-supplied image:
 *  • Background  – the image drawn faded & brightened
 *  • Dark modules – filled with a darkened sample of the underlying image pixel,
 *                   blended toward pure black by the blend-strength slider
 *  • Finder squares (reservedBit regions) – always solid black-on-white
 *  • Error correction fixed at H
 *  • After each render, runs jsQR on the canvas to verify scannability;
 *    shows a warning banner if the decode fails
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

// ── Constants ────────────────────────────────────────────────────────
const CANVAS_SIZE = 480   // output canvas px
const MODULE_GAP  = 0     // no gap — keeps the QR dense & readable

// ── Helpers ──────────────────────────────────────────────────────────

/** Clamp a number to [0, 255] */
function clamp(v: number): number { return Math.max(0, Math.min(255, Math.round(v))) }

/**
 * Darken an RGB value toward black.
 * strength = 0 → keep original; strength = 1 → pure black
 */
function darkenToward(r: number, g: number, b: number, strength: number) {
  return {
    r: clamp(r * (1 - strength)),
    g: clamp(g * (1 - strength)),
    b: clamp(b * (1 - strength)),
  }
}

// ── Component ─────────────────────────────────────────────────────────

interface Props {
  /** QR data string (URL, text, …) */
  data: string
}

export default function ImageStyleQR({ data }: Props) {
  const canvasRef      = useRef<HTMLCanvasElement>(null)
  const [imgSrc,    setImgSrc]    = useState<string | null>(null)
  const [imgObj,    setImgObj]    = useState<HTMLImageElement | null>(null)
  const [blend,     setBlend]     = useState(0.55)   // 0 = full image colours, 1 = full black
  const [bgFade,    setBgFade]    = useState(0.55)   // how much to lift / brighten the bg (0-1)
  const [bgOpacity, setBgOpacity] = useState(0.40)   // background image opacity
  const [scanOk,    setScanOk]    = useState<boolean | null>(null)
  const [scanText,  setScanText]  = useState<string>('')
  const [dragOver,  setDragOver]  = useState(false)

  // ── Load image whenever imgSrc changes ──────────────────────────────
  useEffect(() => {
    if (!imgSrc) { setImgObj(null); return }
    const img = new Image()
    img.onload = () => setImgObj(img)
    img.onerror = () => setImgObj(null)
    img.src = imgSrc
  }, [imgSrc])

  // ── Main render ────────────────────────────────────────────────────
  const render = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas || !imgObj || !data.trim()) return

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    // 1. Generate QR matrix (error-correction H)
    let qrData: { modules: { size: number; data: Uint8Array; reservedBit: Uint8Array } }
    try {
      qrData = QRCode.create(data, { errorCorrectionLevel: 'H' })
    } catch {
      return // invalid data
    }
    const { size, data: bits, reservedBit } = qrData.modules
    const moduleSize = (CANVAS_SIZE - MODULE_GAP * (size - 1)) / size

    // 2. Prepare off-screen canvas with the image scaled to CANVAS_SIZE
    const off = document.createElement('canvas')
    off.width  = CANVAS_SIZE
    off.height = CANVAS_SIZE
    const offCtx = off.getContext('2d', { willReadFrequently: true })!
    offCtx.drawImage(imgObj, 0, 0, CANVAS_SIZE, CANVAS_SIZE)
    const imgPixels = offCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE)

    // 3. Clear canvas with white
    canvas.width  = CANVAS_SIZE
    canvas.height = CANVAS_SIZE
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

    // 4. Draw faded / brightened background image
    ctx.save()
    ctx.globalAlpha = bgOpacity
    ctx.drawImage(imgObj, 0, 0, CANVAS_SIZE, CANVAS_SIZE)
    // Apply a white semi-transparent layer for the "brightened" effect
    ctx.globalAlpha = bgFade
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
    ctx.restore()

    // 5. Draw QR modules
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const idx = row * size + col
        const isDark     = bits[idx] === 1
        const isReserved = reservedBit[idx] === 1   // finder / format / timing squares

        const x = col * (moduleSize + MODULE_GAP)
        const y = row * (moduleSize + MODULE_GAP)
        const w = moduleSize
        const h = moduleSize

        if (isReserved) {
          // Always solid black / white — ensures scanner reliability
          ctx.fillStyle = isDark ? '#000000' : '#ffffff'
          ctx.fillRect(x, y, w, h)
          continue
        }

        if (!isDark) {
          // Light module: let the background show through (already drawn)
          continue
        }

        // Dark module: sample the image at the module centre
        const sampleX = Math.min(Math.round(x + w / 2), CANVAS_SIZE - 1)
        const sampleY = Math.min(Math.round(y + h / 2), CANVAS_SIZE - 1)
        const pixIdx  = (sampleY * CANVAS_SIZE + sampleX) * 4
        const pr = imgPixels.data[pixIdx]
        const pg = imgPixels.data[pixIdx + 1]
        const pb = imgPixels.data[pixIdx + 2]

        // Darken the pixel strongly first, then blend toward pure black
        const darkened = darkenToward(pr, pg, pb, 0.7)
        const finalR   = clamp(darkened.r * (1 - blend))
        const finalG   = clamp(darkened.g * (1 - blend))
        const finalB   = clamp(darkened.b * (1 - blend))

        ctx.fillStyle = `rgb(${finalR},${finalG},${finalB})`
        ctx.fillRect(x, y, w, h)
      }
    }

    // 6. Scan-check: run jsQR on the canvas pixel data
    const check = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE)
    const decoded = jsQR(check.data, CANVAS_SIZE, CANVAS_SIZE, { inversionAttempts: 'attemptBoth' })
    setScanOk(decoded !== null)
    setScanText(decoded?.data ?? '')
  }, [imgObj, data, blend, bgFade, bgOpacity])

  // Re-render whenever any dependency changes
  useEffect(() => { render() }, [render])

  // ── File handling ──────────────────────────────────────────────────
  function handleFile(file: File | undefined | null) {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = e => setImgSrc(e.target?.result as string)
    reader.readAsDataURL(file)
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    handleFile(e.target.files?.[0])
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  // ── Download ───────────────────────────────────────────────────────
  function handleDownload() {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = 'qr-image-style.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  const hasResult = imgObj !== null && data.trim() !== ''

  // ── UI ─────────────────────────────────────────────────────────────
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '1.25rem',
      width: '100%',
    }}>

      {/* ── Drop zone / upload ── */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        style={{
          border: dragOver
            ? '2px dashed #a78bfa'
            : '2px dashed rgba(167,139,250,0.3)',
          borderRadius: '16px',
          padding: '1.5rem',
          textAlign: 'center',
          background: dragOver
            ? 'rgba(139,92,246,0.1)'
            : 'rgba(255,255,255,0.03)',
          cursor: 'pointer',
          transition: 'all 0.2s',
          position: 'relative',
        }}
      >
        <label htmlFor="img-style-upload" style={{ cursor: 'pointer', display: 'block' }}>
          {imgSrc ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', justifyContent: 'center' }}>
              <img
                src={imgSrc}
                alt="Uploaded"
                style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: '8px' }}
              />
              <span style={{ color: '#a78bfa', fontSize: '0.85rem', fontWeight: 600 }}>
                Image loaded — click to change
              </span>
            </div>
          ) : (
            <>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🖼️</div>
              <p style={{ color: 'rgba(167,139,250,0.8)', fontSize: '0.9rem', fontWeight: 600, margin: 0 }}>
                Drop an image here or <span style={{ textDecoration: 'underline' }}>click to upload</span>
              </p>
              <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                PNG, JPG, WEBP — landscape or portrait works best
              </p>
            </>
          )}
        </label>
        <input
          id="img-style-upload"
          type="file"
          accept="image/*"
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />
      </div>

      {/* ── Sliders (only visible once image loaded) ── */}
      {imgSrc && (
        <div style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '16px',
          padding: '1.1rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}>
          <SliderRow
            id="img-blend"
            label="Blend strength"
            hint="Higher → modules closer to black"
            value={blend}
            onChange={setBlend}
          />
          <SliderRow
            id="img-bg-fade"
            label="Background brightness"
            hint="Higher → background whiter / lighter"
            value={bgFade}
            onChange={setBgFade}
          />
          <SliderRow
            id="img-bg-opacity"
            label="Background opacity"
            hint="Lower → less image visible in background"
            value={bgOpacity}
            onChange={setBgOpacity}
          />
        </div>
      )}

      {/* ── Canvas preview ── */}
      <div style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '1',
        background: '#fff',
        borderRadius: '20px',
        overflow: 'hidden',
        border: hasResult
          ? '2px solid rgba(139,92,246,0.5)'
          : '2px dashed rgba(255,255,255,0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: hasResult ? '0 0 40px rgba(139,92,246,0.2)' : 'none',
      }}>
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          style={{
            width: '100%',
            height: '100%',
            display: hasResult ? 'block' : 'none',
          }}
        />
        {!hasResult && (
          <div style={{ textAlign: 'center', padding: '2rem', opacity: 0.4 }}>
            <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>📸</div>
            <p style={{ color: '#fff', fontSize: '0.85rem', margin: 0 }}>
              Upload an image to see the styled QR
            </p>
          </div>
        )}
      </div>

      {/* ── Scan-check result ── */}
      {hasResult && scanOk !== null && (
        <div style={{
          borderRadius: '14px',
          padding: '0.85rem 1rem',
          border: `1px solid ${scanOk ? 'rgba(52,211,153,0.4)' : 'rgba(248,113,113,0.4)'}`,
          background: scanOk ? 'rgba(52,211,153,0.08)' : 'rgba(248,113,113,0.08)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.65rem',
        }}>
          <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>
            {scanOk ? '✅' : '⚠️'}
          </span>
          <div>
            <p style={{
              margin: 0,
              fontWeight: 700,
              fontSize: '0.82rem',
              color: scanOk ? '#34d399' : '#f87171',
            }}>
              {scanOk ? 'QR scannable' : 'Scan check failed'}
            </p>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)' }}>
              {scanOk
                ? `Decoded: ${scanText.length > 60 ? scanText.slice(0, 57) + '…' : scanText}`
                : 'The QR could not be decoded. Try increasing Blend strength or Background brightness.'}
            </p>
          </div>
        </div>
      )}

      {/* ── Download button ── */}
      {hasResult && (
        <button
          id="img-qr-download"
          onClick={handleDownload}
          style={{
            padding: '0.85rem',
            borderRadius: '14px',
            border: 'none',
            background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            color: '#fff',
            fontSize: '0.9rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            boxShadow: '0 4px 24px rgba(124,58,237,0.4)',
            letterSpacing: '0.01em',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Download PNG
        </button>
      )}
    </div>
  )
}

// ── SliderRow ─────────────────────────────────────────────────────────

function SliderRow({
  id, label, hint, value, onChange,
}: {
  id: string
  label: string
  hint: string
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
        <label htmlFor={id} style={{
          color: '#a78bfa',
          fontSize: '0.75rem',
          fontWeight: 700,
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
        }}>
          {label}
        </label>
        <span style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.75rem', fontFamily: 'monospace' }}>
          {Math.round(value * 100)}%
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{ width: '100%', accentColor: '#7c3aed', cursor: 'pointer' }}
      />
      <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.7rem', margin: '0.2rem 0 0' }}>
        {hint}
      </p>
    </div>
  )
}
