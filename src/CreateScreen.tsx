import QRCodeStyling, {
  type CornerSquareType,
  type DotType,
  type GradientType,
} from 'qr-code-styling'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildQrOptions,
  downloadPaymentCard,
  PaymentCardPreview,
  type QrStyle,
} from './PaymentCard'
import { downloadQrSvg, downloadQrPdf, shareQr, saveQrToGallery } from './qrExports'
import type { HistoryEntry, QRType } from './useQrHistory'
import ImageStyleQR from './ImageStyleQR'

// ─── Constants ──────────────────────────────────────────────────────
const UPI_RE = /^[a-zA-Z0-9.\-_]+@[a-zA-Z0-9]+$/
const DOT_SHAPES: DotType[] = ['rounded', 'dots', 'classy', 'classy-rounded', 'square', 'extra-rounded']
const CORNER_SHAPES: CornerSquareType[] = ['square', 'extra-rounded', 'dot']

const ALL_TYPES: { id: QRType; label: string; icon: string }[] = [
  { id: 'url',      label: 'URL',      icon: '🔗' },
  { id: 'wifi',     label: 'Wi-Fi',    icon: '📶' },
  { id: 'whatsapp', label: 'WhatsApp', icon: '💬' },
  { id: 'email',    label: 'Email',    icon: '✉️' },
  { id: 'phone',    label: 'Phone',    icon: '📞' },
  { id: 'contact',  label: 'Contact',  icon: '👤' },
  { id: 'upi',      label: 'UPI',      icon: '₹'  },
]

const DEFAULT_STYLE: QrStyle = {
  dotShape: 'rounded',
  cornerShape: 'extra-rounded',
  fgColor: '#6d28d9',
  bgColor: '#ffffff',
  useGradient: false,
  gradientColor: '#7c3aed',
  gradientType: 'linear',
}

// Singleton QR instance – persists across renders (reused pattern)
const qr = new QRCodeStyling(buildQrOptions('https://example.com', DEFAULT_STYLE, 280))

// ─── Payload builders ────────────────────────────────────────────────
function buildUpiUri(pa: string, pn: string, am: string, tn: string) {
  const p = new URLSearchParams()
  p.set('pa', pa); p.set('pn', pn); p.set('cu', 'INR')
  if (am.trim()) p.set('am', am.trim())
  if (tn.trim()) p.set('tn', tn.trim())
  return `upi://pay?${p.toString()}`
}

function buildWifiPayload(ssid: string, password: string, enc: 'WPA' | 'WEP' | 'nopass', hidden: boolean) {
  return `WIFI:T:${enc};S:${ssid};P:${password};H:${hidden ? 'true' : 'false'};;`
}

function buildWhatsAppPayload(number: string, message: string) {
  const phone = number.replace(/\D/g, '')
  const params = message.trim() ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${phone}${params}`
}

function buildEmailPayload(to: string, subject: string, body: string) {
  const parts: string[] = []
  if (subject.trim()) parts.push(`subject=${encodeURIComponent(subject)}`)
  if (body.trim()) parts.push(`body=${encodeURIComponent(body)}`)
  return `mailto:${to}${parts.length ? '?' + parts.join('&') : ''}`
}

function buildPhonePayload(number: string) {
  return `tel:${number.replace(/\s/g, '')}`
}

function buildVCard(name: string, phone: string, email: string, org: string, url: string) {
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${name}`,
    phone ? `TEL:${phone}` : '',
    email ? `EMAIL:${email}` : '',
    org   ? `ORG:${org}`   : '',
    url   ? `URL:${url}`   : '',
    'END:VCARD',
  ]
  return lines.filter(Boolean).join('\n')
}

// ─── Shared UI primitives ────────────────────────────────────────────
const inputCls =
  'w-full bg-white/10 text-white placeholder-white/30 border border-white/20 rounded-xl px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 transition'

const labelCls = 'block text-violet-300 text-xs font-semibold uppercase tracking-widest mb-1'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="w-full">
      <label className={labelCls}>{label}</label>
      {children}
    </div>
  )
}

function ColorPicker({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex-1">
      <label htmlFor={id} className={labelCls}>{label}</label>
      <div className="flex items-center gap-2">
        <input id={id} type="color" value={value} onChange={e => onChange(e.target.value)}
          className="w-10 h-10 rounded-lg border border-white/20 bg-transparent cursor-pointer p-0.5" />
        <span className="text-white/50 text-xs font-mono">{value}</span>
      </div>
    </div>
  )
}

function Select<T extends string>({ id, label, value, options, onChange }: {
  id: string; label: string; value: T; options: T[]; onChange: (v: T) => void
}) {
  return (
    <div className="flex-1">
      <label htmlFor={id} className={labelCls}>{label}</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value as T)}
        className="w-full bg-white/10 text-white border border-white/20 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-violet-500 transition capitalize">
        {options.map(o => <option key={o} value={o} className="bg-slate-900 capitalize">{o.replace(/-/g, ' ')}</option>)}
      </select>
    </div>
  )
}

function ExportButton({ id, onClick, disabled, title, children }: {
  id: string; onClick: () => void; disabled?: boolean; title: string; children: React.ReactNode
}) {
  return (
    <button id={id} onClick={onClick} disabled={disabled} title={title}
      className="flex-1 flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl text-xs font-semibold transition border border-white/10 bg-white/5 hover:bg-violet-600/30 hover:border-violet-500/50 active:scale-95 text-white/70 hover:text-white disabled:opacity-40 disabled:cursor-wait"
    >
      {children}
    </button>
  )
}

// ─── Props ───────────────────────────────────────────────────────────
interface Props {
  initialEntry?: HistoryEntry | null
  onSaveToHistory: (entry: Omit<HistoryEntry, 'id' | 'createdAt'>) => void
}

// ─── Main component ──────────────────────────────────────────────────
export default function CreateScreen({ initialEntry, onSaveToHistory }: Props) {
  const [type, setType] = useState<QRType>(initialEntry?.type ?? 'url')

  // URL/Text
  const [urlValue, setUrlValue] = useState(initialEntry?.type === 'url' ? (initialEntry.payload ?? '') : '')

  // UPI
  const [pa, setPa] = useState('')
  const [pn, setPn] = useState('')
  const [am, setAm] = useState('')
  const [tn, setTn] = useState('')

  // Wi-Fi
  const [ssid, setSsid] = useState('')
  const [wifiPass, setWifiPass] = useState('')
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA')
  const [wifiHidden, setWifiHidden] = useState(false)

  // WhatsApp
  const [waNumber, setWaNumber] = useState('')
  const [waMessage, setWaMessage] = useState('')

  // Email
  const [emailTo, setEmailTo] = useState('')
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')

  // Phone
  const [phoneNumber, setPhoneNumber] = useState('')

  // vCard / Contact
  const [vcName, setVcName] = useState('')
  const [vcPhone, setVcPhone] = useState('')
  const [vcEmail, setVcEmail] = useState('')
  const [vcOrg, setVcOrg] = useState('')
  const [vcUrl, setVcUrl] = useState('')

  // Style state
  const [dotShape, setDotShape] = useState<DotType>(DEFAULT_STYLE.dotShape)
  const [cornerShape, setCornerShape] = useState<CornerSquareType>(DEFAULT_STYLE.cornerShape)
  const [fgColor, setFgColor] = useState(DEFAULT_STYLE.fgColor)
  const [bgColor, setBgColor] = useState(DEFAULT_STYLE.bgColor)
  const [useGradient, setUseGradient] = useState(DEFAULT_STYLE.useGradient)
  const [gradientColor, setGradientColor] = useState(DEFAULT_STYLE.gradientColor)
  const [gradientType, setGradientType] = useState<GradientType>(DEFAULT_STYLE.gradientType)
  const [logoUrl, setLogoUrl] = useState<string | undefined>(undefined)
  const [styleOpen, setStyleOpen] = useState(false)
  const [imgStyleOpen, setImgStyleOpen] = useState(false)
  const [exporting, setExporting] = useState<'svg' | 'pdf' | 'share' | 'gallery' | null>(null)
  const [exportMsg, setExportMsg] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const ref = useRef<HTMLDivElement>(null)

  // Re-populate fields when re-opening a history entry
  useEffect(() => {
    if (!initialEntry) return
    setType(initialEntry.type)
    if (initialEntry.type === 'url') setUrlValue(initialEntry.payload)
    if (initialEntry.type === 'upi') {
      // parse upi:// URI
      try {
        const u = new URL(initialEntry.payload)
        setPa(u.searchParams.get('pa') ?? '')
        setPn(u.searchParams.get('pn') ?? '')
        setAm(u.searchParams.get('am') ?? '')
        setTn(u.searchParams.get('tn') ?? '')
      } catch { /* ignore */ }
    }
    if (initialEntry.type === 'wifi') {
      const m = initialEntry.payload.match(/WIFI:T:([^;]*);S:([^;]*);P:([^;]*);H:([^;]*)/)
      if (m) {
        setWifiEnc((m[1] as 'WPA' | 'WEP' | 'nopass') || 'WPA')
        setSsid(m[2] ?? '')
        setWifiPass(m[3] ?? '')
        setWifiHidden(m[4] === 'true')
      }
    }
    if (initialEntry.type === 'whatsapp') {
      try {
        const u = new URL(initialEntry.payload)
        setWaNumber(u.pathname.replace('/', ''))
        setWaMessage(u.searchParams.get('text') ?? '')
      } catch { /* ignore */ }
    }
    if (initialEntry.type === 'email') {
      const [addr, rest] = initialEntry.payload.replace('mailto:', '').split('?')
      setEmailTo(addr ?? '')
      if (rest) {
        const sp = new URLSearchParams(rest)
        setEmailSubject(sp.get('subject') ?? '')
        setEmailBody(sp.get('body') ?? '')
      }
    }
    if (initialEntry.type === 'phone') setPhoneNumber(initialEntry.payload.replace('tel:', ''))
    if (initialEntry.type === 'contact') {
      const raw = initialEntry.payload
      setVcName(raw.match(/FN:([^\n]*)/)?.[1] ?? '')
      setVcPhone(raw.match(/TEL:([^\n]*)/)?.[1] ?? '')
      setVcEmail(raw.match(/EMAIL:([^\n]*)/)?.[1] ?? '')
      setVcOrg(raw.match(/ORG:([^\n]*)/)?.[1] ?? '')
      setVcUrl(raw.match(/URL:([^\n]*)/)?.[1] ?? '')
    }
    setSaved(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEntry])

  const qrStyle = useMemo<QrStyle>(() => ({
    dotShape, cornerShape, fgColor, bgColor,
    useGradient, gradientColor, gradientType, logoUrl,
  }), [dotShape, cornerShape, fgColor, bgColor, useGradient, gradientColor, gradientType, logoUrl])

  const upiError = pa && !UPI_RE.test(pa) ? 'Invalid UPI ID (e.g. name@bank)' : ''

  // Derive QR payload string
  const qrData = useMemo(() => {
    switch (type) {
      case 'upi':
        return pa && pn && !upiError ? buildUpiUri(pa, pn, am, tn) : 'upi://pay?pa=example@bank&pn=Payee&cu=INR'
      case 'wifi':
        return ssid ? buildWifiPayload(ssid, wifiPass, wifiEnc, wifiHidden) : 'WIFI:T:WPA;S:MyNetwork;P:password;;'
      case 'whatsapp':
        return waNumber ? buildWhatsAppPayload(waNumber, waMessage) : 'https://wa.me/1234567890'
      case 'email':
        return emailTo ? buildEmailPayload(emailTo, emailSubject, emailBody) : 'mailto:example@email.com'
      case 'phone':
        return phoneNumber ? buildPhonePayload(phoneNumber) : 'tel:+1234567890'
      case 'contact':
        return vcName ? buildVCard(vcName, vcPhone, vcEmail, vcOrg, vcUrl) : 'BEGIN:VCARD\nVERSION:3.0\nFN:John Doe\nEND:VCARD'
      default:
        return urlValue || 'https://example.com'
    }
  }, [type, urlValue, pa, pn, am, tn, upiError, ssid, wifiPass, wifiEnc, wifiHidden,
      waNumber, waMessage, emailTo, emailSubject, emailBody, phoneNumber, vcName, vcPhone, vcEmail, vcOrg, vcUrl])

  // Human-readable label for history entries
  const qrLabel = useMemo(() => {
    switch (type) {
      case 'upi':      return pn ? `Pay ${pn}` : 'UPI Payment'
      case 'wifi':     return ssid ? `Wi-Fi: ${ssid}` : 'Wi-Fi Network'
      case 'whatsapp': return waNumber ? `WhatsApp: +${waNumber}` : 'WhatsApp'
      case 'email':    return emailTo ? emailTo : 'Email'
      case 'phone':    return phoneNumber || 'Phone'
      case 'contact':  return vcName || 'Contact Card'
      default:         return urlValue || 'URL / Text'
    }
  }, [type, urlValue, pa, pn, ssid, waNumber, emailTo, phoneNumber, vcName])

  const qrFilename = useMemo(() => {
    return `qr-${qrLabel.replace(/[^a-z0-9]/gi, '_').toLowerCase().slice(0, 40)}`
  }, [qrLabel])

  const runExport = useCallback(async (
    key: 'svg' | 'pdf' | 'share' | 'gallery',
    action: () => Promise<void>,
  ) => {
    setExporting(key)
    setExportMsg(null)
    try {
      await action()
      setExportMsg(key === 'share' ? '✓ Shared!' : '✓ Downloaded!')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if ((err as DOMException)?.name !== 'AbortError') setExportMsg(`⚠ ${msg}`)
    } finally {
      setExporting(null)
      setTimeout(() => setExportMsg(null), 2500)
    }
  }, [])

  // Mount QR once
  useEffect(() => {
    if (ref.current) qr.append(ref.current)
  }, [])

  // Update QR on data / style change
  useEffect(() => {
    qr.update(buildQrOptions(qrData, qrStyle, 280))
  }, [qrData, qrStyle])

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => setLogoUrl(ev.target?.result as string)
    reader.readAsDataURL(file)
  }

  // Save to history with a thumbnail
  const handleSave = useCallback(async () => {
    try {
      const thumb = new QRCodeStyling(buildQrOptions(qrData, qrStyle, 128, 'canvas'))
      const blob = await thumb.getRawData('png')
      let thumbnail: string | undefined
      if (blob) {
        await new Promise<void>(resolve => {
          const fr = new FileReader()
          fr.onload = () => { thumbnail = fr.result as string; resolve() }
          fr.readAsDataURL(blob)
        })
      }
      onSaveToHistory({ type, label: qrLabel, payload: qrData, thumbnail })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch { /* non-blocking */ }
  }, [type, qrLabel, qrData, qrStyle, onSaveToHistory])

  // ─── Forms per type ──────────────────────────────────────────────
  function renderForm() {
    switch (type) {
      case 'url': return (
        <Field label="Text / URL">
          <input id="qr-input-url" type="text" value={urlValue}
            onChange={e => setUrlValue(e.target.value)}
            placeholder="https://example.com or any text…" className={inputCls} />
        </Field>
      )

      case 'wifi': return (
        <div className="w-full flex flex-col gap-3">
          <Field label="Network Name (SSID)">
            <input id="qr-wifi-ssid" type="text" value={ssid} onChange={e => setSsid(e.target.value)}
              placeholder="MyNetwork" className={inputCls} />
          </Field>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className={labelCls}>Encryption</label>
              <select value={wifiEnc} onChange={e => setWifiEnc(e.target.value as typeof wifiEnc)}
                className="w-full bg-white/10 text-white border border-white/20 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-violet-500 transition">
                <option value="WPA" className="bg-slate-900">WPA/WPA2</option>
                <option value="WEP" className="bg-slate-900">WEP</option>
                <option value="nopass" className="bg-slate-900">None</option>
              </select>
            </div>
            <div className="flex items-end pb-1 gap-2">
              <button onClick={() => setWifiHidden(h => !h)}
                className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${wifiHidden ? 'bg-violet-600' : 'bg-white/20'}`}>
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${wifiHidden ? 'translate-x-5' : ''}`} />
              </button>
              <span className="text-white/50 text-xs whitespace-nowrap">Hidden</span>
            </div>
          </div>
          {wifiEnc !== 'nopass' && (
            <Field label="Password">
              <input id="qr-wifi-pass" type="text" value={wifiPass} onChange={e => setWifiPass(e.target.value)}
                placeholder="••••••••" className={inputCls} />
            </Field>
          )}
        </div>
      )

      case 'whatsapp': return (
        <div className="w-full flex flex-col gap-3">
          <Field label="Phone Number (with country code)">
            <input id="qr-wa-number" type="tel" value={waNumber} onChange={e => setWaNumber(e.target.value)}
              placeholder="+1 555 000 0000" className={inputCls} />
          </Field>
          <Field label="Pre-filled Message (optional)">
            <textarea id="qr-wa-message" value={waMessage} onChange={e => setWaMessage(e.target.value)}
              placeholder="Hello! I saw your QR code…"
              rows={3} className={`${inputCls} resize-none`} />
          </Field>
        </div>
      )

      case 'email': return (
        <div className="w-full flex flex-col gap-3">
          <Field label="To">
            <input id="qr-email-to" type="email" value={emailTo} onChange={e => setEmailTo(e.target.value)}
              placeholder="someone@example.com" className={inputCls} />
          </Field>
          <Field label="Subject (optional)">
            <input id="qr-email-subject" type="text" value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
              placeholder="Hello!" className={inputCls} />
          </Field>
          <Field label="Body (optional)">
            <textarea id="qr-email-body" value={emailBody} onChange={e => setEmailBody(e.target.value)}
              placeholder="Your message…" rows={3} className={`${inputCls} resize-none`} />
          </Field>
        </div>
      )

      case 'phone': return (
        <Field label="Phone Number">
          <input id="qr-phone" type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)}
            placeholder="+1 555 000 0000" className={inputCls} />
        </Field>
      )

      case 'contact': return (
        <div className="w-full flex flex-col gap-3">
          <Field label="Full Name *">
            <input id="qr-vc-name" type="text" value={vcName} onChange={e => setVcName(e.target.value)}
              placeholder="Jane Doe" className={inputCls} />
          </Field>
          <div className="flex gap-3">
            <Field label="Phone">
              <input id="qr-vc-phone" type="tel" value={vcPhone} onChange={e => setVcPhone(e.target.value)}
                placeholder="+1 555 000 0000" className={inputCls} />
            </Field>
            <Field label="Email">
              <input id="qr-vc-email" type="email" value={vcEmail} onChange={e => setVcEmail(e.target.value)}
                placeholder="jane@example.com" className={inputCls} />
            </Field>
          </div>
          <div className="flex gap-3">
            <Field label="Organisation">
              <input id="qr-vc-org" type="text" value={vcOrg} onChange={e => setVcOrg(e.target.value)}
                placeholder="Acme Corp" className={inputCls} />
            </Field>
            <Field label="Website">
              <input id="qr-vc-url" type="url" value={vcUrl} onChange={e => setVcUrl(e.target.value)}
                placeholder="https://…" className={inputCls} />
            </Field>
          </div>
        </div>
      )

      case 'upi': return (
        <div className="w-full flex flex-col gap-3">
          <div>
            <label className={labelCls}>UPI ID *</label>
            <input id="qr-upi-pa" type="text" value={pa} onChange={e => setPa(e.target.value)}
              placeholder="yourname@bank"
              className={`${inputCls} ${upiError ? 'border-red-500/60' : ''}`} />
            {upiError && <p className="text-red-400 text-xs mt-1">{upiError}</p>}
          </div>
          <div>
            <label className={labelCls}>Payee Name *</label>
            <input id="qr-upi-pn" type="text" value={pn} onChange={e => setPn(e.target.value)}
              placeholder="John Doe" className={inputCls} />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className={labelCls}>Amount (₹)</label>
              <input id="qr-upi-am" type="number" min="0" value={am}
                onChange={e => setAm(e.target.value)} placeholder="0.00" className={inputCls} />
            </div>
            <div className="flex-1">
              <label className={labelCls}>Note</label>
              <input id="qr-upi-tn" type="text" value={tn} onChange={e => setTn(e.target.value)}
                placeholder="Optional" className={inputCls} />
            </div>
          </div>
        </div>
      )
    }
  }

  // ─── Render ──────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center px-4 py-10 font-sans">
      <h1 className="text-3xl font-bold text-white mb-1 tracking-tight">QR Studio</h1>
      <p className="text-violet-400 text-sm mb-6">Generate beautiful QR codes instantly</p>

      <div className="w-full max-w-sm bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-2xl flex flex-col items-center gap-6">

        {/* ── Type selector (scrollable pill row) ── */}
        <div className="w-full overflow-x-auto -mx-1 px-1 pb-1">
          <div className="flex gap-2 min-w-max">
            {ALL_TYPES.map(t => (
              <button
                key={t.id}
                id={`type-${t.id}`}
                onClick={() => setType(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition
                  ${type === t.id
                    ? 'bg-violet-600 text-white shadow-lg shadow-violet-700/40'
                    : 'bg-white/8 text-white/50 hover:bg-white/15 hover:text-white border border-white/10'}`}
              >
                <span>{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Type-specific form ── */}
        {renderForm()}

        {/* ── Style panel ── */}
        <div className="w-full border border-white/10 rounded-xl overflow-hidden">
          <button id="style-toggle" onClick={() => setStyleOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-3 bg-white/5 hover:bg-white/10 transition text-sm font-semibold text-white/80">
            <span>✦ Style</span>
            <svg className={`w-4 h-4 transition-transform ${styleOpen ? 'rotate-180' : ''}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {styleOpen && (
            <div className="px-4 py-4 flex flex-col gap-4 bg-black/20">
              <div className="flex gap-3">
                <Select id="dot-shape" label="Dot Shape" value={dotShape} options={DOT_SHAPES} onChange={setDotShape} />
                <Select id="corner-shape" label="Corner Shape" value={cornerShape} options={CORNER_SHAPES} onChange={setCornerShape} />
              </div>
              <div className="flex gap-4">
                <ColorPicker id="fg-color" label="Foreground" value={fgColor} onChange={setFgColor} />
                <ColorPicker id="bg-color" label="Background" value={bgColor} onChange={setBgColor} />
              </div>
              <div className="flex items-center gap-3">
                <button id="gradient-toggle" onClick={() => setUseGradient(g => !g)}
                  className={`relative w-10 h-5 rounded-full transition-colors ${useGradient ? 'bg-violet-600' : 'bg-white/20'}`}>
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${useGradient ? 'translate-x-5' : ''}`} />
                </button>
                <span className="text-white/70 text-sm">Gradient</span>
              </div>
              {useGradient && (
                <div className="flex gap-4">
                  <ColorPicker id="grad-color" label="Grad. End" value={gradientColor} onChange={setGradientColor} />
                  <Select id="grad-type" label="Type" value={gradientType}
                    options={['linear', 'radial'] as GradientType[]} onChange={setGradientType} />
                </div>
              )}
              <div>
                <label className={labelCls}>Center Logo</label>
                <div className="flex items-center gap-3">
                  <label htmlFor="logo-upload"
                    className="cursor-pointer bg-white/10 hover:bg-white/20 border border-white/20 text-white/70 text-xs px-3 py-2 rounded-xl transition">
                    {logoUrl ? 'Change' : 'Upload image'}
                  </label>
                  <input id="logo-upload" type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  {logoUrl && (
                    <button onClick={() => setLogoUrl(undefined)} className="text-red-400 hover:text-red-300 text-xs transition">Remove</button>
                  )}
                  {logoUrl && <img src={logoUrl} alt="logo" className="w-8 h-8 rounded object-cover" />}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Image Style panel ── */}
        <div className="w-full border border-white/10 rounded-xl overflow-hidden">
          <button
            id="img-style-toggle"
            onClick={() => setImgStyleOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-3 bg-white/5 hover:bg-white/10 transition text-sm font-semibold text-white/80"
          >
            <span>🖼 Image Style</span>
            <svg
              className={`w-4 h-4 transition-transform ${imgStyleOpen ? 'rotate-180' : ''}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {imgStyleOpen && (
            <div className="px-4 py-4 bg-black/20">
              <p className="text-white/30 text-xs mb-4">
                Upload an image — QR modules are coloured from it. Finder squares stay solid for reliability.
              </p>
              <ImageStyleQR data={qrData} />
            </div>
          )}
        </div>

        {/* ── QR Preview ── */}
        <div className="bg-white rounded-xl p-4 shadow-lg shadow-violet-900/40">
          <div ref={ref} />
        </div>

        <p className="text-white/30 text-xs">Error correction: H · Powered by qr-code-styling</p>

        {/* ── Save to History button ── */}
        <button
          id="btn-save-history"
          onClick={handleSave}
          className={`w-full py-2.5 rounded-xl text-sm font-semibold transition border
            ${saved
              ? 'bg-emerald-600/20 border-emerald-500/30 text-emerald-300'
              : 'bg-white/5 border-white/10 text-white/60 hover:bg-violet-600/20 hover:border-violet-500/30 hover:text-white'}`}
        >
          {saved ? '✓ Saved to History' : '＋ Save to History'}
        </button>

        {/* ── Export / Share row ── */}
        <div className="w-full flex flex-col gap-2">
          <div className="flex gap-2">
            <ExportButton id="export-svg" title="Download SVG" disabled={exporting !== null}
              onClick={() => runExport('svg', () => downloadQrSvg(qrData, qrStyle, qrFilename))}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="16 16 12 20 8 16" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <path d="M20 21H4" />
              </svg>
              {exporting === 'svg' ? '…' : 'SVG'}
            </ExportButton>

            <ExportButton id="export-pdf" title="Download print-ready PDF (10×10 cm)" disabled={exporting !== null}
              onClick={() => runExport('pdf', () => downloadQrPdf(qrData, qrStyle, qrFilename))}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="9" y1="13" x2="15" y2="13" />
                <line x1="9" y1="17" x2="15" y2="17" />
              </svg>
              {exporting === 'pdf' ? '…' : 'PDF'}
            </ExportButton>

            <ExportButton id="export-share" title="Share QR code" disabled={exporting !== null}
              onClick={() => runExport('share', () => shareQr(qrData, qrStyle, qrLabel, qrFilename))}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              {exporting === 'share' ? '…' : 'Share'}
            </ExportButton>

            <ExportButton id="export-gallery" title="Save to gallery" disabled={exporting !== null}
              onClick={() => runExport('gallery', () => saveQrToGallery(qrData, qrStyle, qrFilename))}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              {exporting === 'gallery' ? '…' : 'Gallery'}
            </ExportButton>
          </div>

          {exportMsg && (
            <p className={`text-center text-xs font-medium transition ${
              exportMsg.startsWith('⚠') ? 'text-red-400' : 'text-violet-300'
            }`}>{exportMsg}</p>
          )}
        </div>

        {/* Payment card — UPI only */}
        {type === 'upi' && pa && pn && !upiError && (() => {
          const upiData = buildUpiUri(pa, pn, am, tn)
          return (
            <div className="w-full flex flex-col gap-3">
              <p className="text-violet-300 text-xs font-semibold uppercase tracking-widest">Payment Card Preview</p>
              <PaymentCardPreview pa={pa} pn={pn} upiData={upiData} style={qrStyle} />
              <button
                id="download-card-png"
                onClick={() => downloadPaymentCard(pa, pn, upiData, qrStyle)}
                className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-95 text-white text-sm font-semibold transition"
              >
                ⬇ Download Card PNG (1024 px)
              </button>
            </div>
          )
        })()}
      </div>
    </div>
  )
}
