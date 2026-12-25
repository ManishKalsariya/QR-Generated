import { useEffect, useRef, useState, useCallback } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

type ScanStatus = 'idle' | 'scanning' | 'paused' | 'error'

function isUrl(text: string) {
  try {
    const u = new URL(text)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

export default function ScanScreen() {
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const [status, setStatus] = useState<ScanStatus>('idle')
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [flash, setFlash] = useState(false)
  const containerId = 'qr-scan-region'

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try { await scannerRef.current.stop() } catch { /* ignore */ }
      try { scannerRef.current.clear() } catch { /* ignore */ }
      scannerRef.current = null
    }
  }, [])

  const startScanner = useCallback(async () => {
    setResult(null)
    setError(null)
    setCopied(false)
    setStatus('scanning')

    await stopScanner()

    try {
      const cameras = await Html5Qrcode.getCameras()
      if (!cameras || cameras.length === 0) {
        setError('No camera found on this device.')
        setStatus('error')
        return
      }

      // Prefer back / environment camera
      const backCam =
        cameras.find(c => /back|rear|environment/i.test(c.label)) ??
        cameras[cameras.length - 1]

      const qr = new Html5Qrcode(containerId)
      scannerRef.current = qr

      await qr.start(
        backCam.id,
        { fps: 15, qrbox: { width: 240, height: 240 }, aspectRatio: 1 },
        (decodedText: string) => {
          setResult(decodedText)
          setStatus('paused')
          setFlash(true)
          setTimeout(() => setFlash(false), 600)
          stopScanner()
        },
        () => { /* ongoing scan frames — ignore */ }
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.toLowerCase().includes('permission')) {
        setError('Camera permission denied. Please allow camera access and try again.')
      } else {
        setError('Could not start camera. ' + msg)
      }
      setStatus('error')
    }
  }, [stopScanner])

  // Cleanup on unmount / tab switch
  useEffect(() => () => { stopScanner() }, [stopScanner])

  async function handleCopy() {
    if (!result) return
    await navigator.clipboard.writeText(result)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleOpen() {
    if (!result) return
    window.open(result, '_blank', 'noopener,noreferrer')
  }

  function handleReset() {
    setResult(null)
    setError(null)
    setCopied(false)
    setStatus('idle')
  }

  const resultIsUrl = result ? isUrl(result) : false

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'linear-gradient(135deg, #0f0a1e 0%, #1a0533 40%, #0d1117 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '2rem 1rem 6rem',
      fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    }}>

      {/* ── Header ── */}
      <div style={{ width: '100%', maxWidth: '420px', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', margin: 0 }}>
          Scan QR Code
        </h1>
        <p style={{ color: 'rgba(167,139,250,0.7)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
          Point your camera at any QR code
        </p>
      </div>

      {/* ── Camera viewport ── */}
      <div style={{
        width: '100%',
        maxWidth: '420px',
        position: 'relative',
        borderRadius: '24px',
        overflow: 'hidden',
        background: '#0a0612',
        border: status === 'scanning'
          ? '2px solid rgba(139,92,246,0.6)'
          : '2px solid rgba(255,255,255,0.08)',
        boxShadow: status === 'scanning'
          ? '0 0 40px rgba(139,92,246,0.25)'
          : '0 8px 40px rgba(0,0,0,0.5)',
        transition: 'border-color 0.4s, box-shadow 0.4s',
        aspectRatio: '1',
      }}>
        {/* html5-qrcode renders into this div */}
        <div id={containerId} style={{ width: '100%', height: '100%' }} />

        {/* Idle overlay */}
        {status === 'idle' && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '1rem',
            background: 'rgba(10,6,18,0.95)',
          }}>
            <ScanIcon />
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem', textAlign: 'center', maxWidth: '200px' }}>
              Tap <strong style={{ color: 'rgba(167,139,250,0.8)' }}>Start Scanning</strong> to open the camera
            </p>
          </div>
        )}

        {/* Flash overlay on success */}
        {flash && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(139,92,246,0.35)',
            pointerEvents: 'none',
          }} />
        )}

        {/* Animated corner brackets + scan line */}
        {status === 'scanning' && <ScanCorners />}

        {/* Error overlay */}
        {status === 'error' && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '0.75rem',
            background: 'rgba(10,6,18,0.95)', padding: '2rem',
          }}>
            <span style={{ fontSize: '2.5rem' }}>📷</span>
            <p style={{ color: '#f87171', fontSize: '0.85rem', textAlign: 'center' }}>{error}</p>
          </div>
        )}
      </div>

      {/* ── Action buttons ── */}
      {(status === 'idle' || status === 'error' || status === 'paused') && (
        <button
          id="scan-start-btn"
          onClick={status === 'paused' ? handleReset : startScanner}
          style={{
            marginTop: '1.25rem',
            padding: '0.85rem 2.5rem',
            borderRadius: '14px',
            border: 'none',
            background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            color: '#fff',
            fontSize: '1rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 24px rgba(124,58,237,0.4)',
            letterSpacing: '0.01em',
          }}
        >
          {status === 'paused' ? '↺ Scan Again' : status === 'error' ? '↺ Retry' : '▶ Start Scanning'}
        </button>
      )}

      {status === 'scanning' && (
        <button
          id="scan-stop-btn"
          onClick={async () => { await stopScanner(); setStatus('idle'); setResult(null) }}
          style={{
            marginTop: '1.25rem',
            padding: '0.75rem 2rem',
            borderRadius: '14px',
            border: '2px solid rgba(255,255,255,0.12)',
            background: 'rgba(255,255,255,0.05)',
            color: 'rgba(255,255,255,0.5)',
            fontSize: '0.9rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          ✕ Stop
        </button>
      )}

      {/* ── Result card ── */}
      {result && (
        <div style={{
          marginTop: '1.5rem',
          width: '100%',
          maxWidth: '420px',
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(139,92,246,0.3)',
          borderRadius: '20px',
          padding: '1.25rem',
          backdropFilter: 'blur(12px)',
          animation: 'resultSlideUp 0.35s cubic-bezier(0.34,1.56,0.64,1)',
        }}>
          {/* Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <span style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: '#34d399', boxShadow: '0 0 8px #34d399', display: 'inline-block',
            }} />
            <span style={{ color: '#34d399', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              QR Decoded
            </span>
          </div>

          {/* Decoded text */}
          <p style={{
            color: '#e2e8f0', fontSize: '0.9rem', wordBreak: 'break-all',
            lineHeight: 1.6, margin: '0 0 1rem',
            padding: '0.75rem',
            background: 'rgba(0,0,0,0.3)',
            borderRadius: '10px',
            fontFamily: 'monospace',
            border: '1px solid rgba(255,255,255,0.06)',
          }}>
            {result}
          </p>

          {/* Copy + Open */}
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              id="scan-copy-btn"
              onClick={handleCopy}
              style={{
                flex: 1, padding: '0.7rem', borderRadius: '12px', border: 'none',
                background: copied
                  ? 'linear-gradient(135deg, #059669, #047857)'
                  : 'rgba(139,92,246,0.2)',
                color: copied ? '#6ee7b7' : '#a78bfa',
                fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                transition: 'all 0.25s',
              }}
            >
              {copied ? (
                <>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  Copied!
                </>
              ) : (
                <>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  Copy
                </>
              )}
            </button>

            {resultIsUrl && (
              <button
                id="scan-open-btn"
                onClick={handleOpen}
                style={{
                  flex: 1, padding: '0.7rem', borderRadius: '12px', border: 'none',
                  background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                  color: '#fff', fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                  boxShadow: '0 4px 16px rgba(124,58,237,0.35)',
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                Open URL
              </button>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes resultSlideUp {
          from { opacity: 0; transform: translateY(20px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)    scale(1);    }
        }
        #${containerId} video {
          border-radius: 0 !important;
          border: none !important;
        }
        #${containerId} > div { border: none !important; }
        #qr-shaded-region    { border-width: 0 !important; }
      `}</style>
    </div>
  )
}

/* ── Helpers ─────────────────────────────────────────── */

function ScanIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" style={{ opacity: 0.35 }}>
      <rect x="4"  y="4"  width="20" height="20" rx="3" stroke="#a78bfa" strokeWidth="3" />
      <rect x="40" y="4"  width="20" height="20" rx="3" stroke="#a78bfa" strokeWidth="3" />
      <rect x="4"  y="40" width="20" height="20" rx="3" stroke="#a78bfa" strokeWidth="3" />
      <rect x="10" y="10" width="8"  height="8"  rx="1" fill="#a78bfa" />
      <rect x="46" y="10" width="8"  height="8"  rx="1" fill="#a78bfa" />
      <rect x="10" y="46" width="8"  height="8"  rx="1" fill="#a78bfa" />
      <rect x="40" y="40" width="8"  height="8"  rx="1" fill="#a78bfa" opacity="0.5" />
      <rect x="52" y="40" width="8"  height="8"  rx="1" fill="#a78bfa" opacity="0.5" />
      <rect x="40" y="52" width="8"  height="8"  rx="1" fill="#a78bfa" opacity="0.5" />
    </svg>
  )
}

function ScanCorners() {
  const base: React.CSSProperties = {
    position: 'absolute',
    width: '36px',
    height: '36px',
    border: '3px solid #a78bfa',
    pointerEvents: 'none',
  }
  return (
    <>
      {/* Animated scan line */}
      <div style={{
        position: 'absolute', left: '10%', right: '10%',
        height: '2px',
        background: 'linear-gradient(90deg, transparent, #a78bfa, transparent)',
        borderRadius: '2px',
        top: '10%',
        animation: 'scanLine 2s ease-in-out infinite',
        boxShadow: '0 0 12px #a78bfa',
        pointerEvents: 'none',
      }} />
      {/* Four corner brackets */}
      <div style={{ ...base, top: '10%',    left: '10%',  borderRight: 'none', borderBottom: 'none', borderTopLeftRadius:     '6px' }} />
      <div style={{ ...base, top: '10%',    right: '10%', borderLeft:  'none', borderBottom: 'none', borderTopRightRadius:    '6px' }} />
      <div style={{ ...base, bottom: '10%', left: '10%',  borderRight: 'none', borderTop:    'none', borderBottomLeftRadius:  '6px' }} />
      <div style={{ ...base, bottom: '10%', right: '10%', borderLeft:  'none', borderTop:    'none', borderBottomRightRadius: '6px' }} />
      <style>{`
        @keyframes scanLine {
          0%   { top: 10%; opacity: 1; }
          45%  { top: 85%; opacity: 1; }
          50%  { top: 85%; opacity: 0; }
          55%  { top: 10%; opacity: 0; }
          60%  { top: 10%; opacity: 1; }
          100% { top: 10%; opacity: 1; }
        }
      `}</style>
    </>
  )
}
