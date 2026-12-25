import { useState } from 'react'
import type { HistoryEntry, QRType } from './useQrHistory'

const TYPE_META: Record<QRType, { label: string; icon: string; color: string }> = {
  url:      { label: 'URL / Text', icon: '🔗', color: 'from-blue-600 to-cyan-500' },
  upi:      { label: 'UPI',        icon: '₹',  color: 'from-emerald-600 to-teal-500' },
  wifi:     { label: 'Wi-Fi',      icon: '📶', color: 'from-sky-600 to-indigo-500' },
  whatsapp: { label: 'WhatsApp',   icon: '💬', color: 'from-green-600 to-emerald-500' },
  email:    { label: 'Email',      icon: '✉️', color: 'from-amber-600 to-orange-500' },
  phone:    { label: 'Phone',      icon: '📞', color: 'from-pink-600 to-rose-500' },
  contact:  { label: 'Contact',    icon: '👤', color: 'from-violet-600 to-purple-500' },
}

function timeAgo(ts: number): string {
  const diff = (Date.now() - ts) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

interface Props {
  history: HistoryEntry[]
  onDelete: (id: string) => void
  onClearAll: () => void
  onReopen: (entry: HistoryEntry) => void
}

export default function HistoryScreen({ history, onDelete, onClearAll, onReopen }: Props) {
  const [confirmClear, setConfirmClear] = useState(false)

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-950 via-slate-900 to-slate-950 flex flex-col items-center px-4 py-10 font-sans">
      {/* Header */}
      <div className="w-full max-w-sm mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">History</h1>
          <p className="text-violet-400 text-sm mt-0.5">
            {history.length === 0 ? 'No QR codes yet' : `${history.length} / 30 saved`}
          </p>
        </div>
        {history.length > 0 && (
          confirmClear ? (
            <div className="flex gap-2 items-center mt-1">
              <span className="text-white/50 text-xs">Clear all?</span>
              <button
                onClick={() => { onClearAll(); setConfirmClear(false) }}
                className="text-red-400 text-xs font-semibold hover:text-red-300 transition"
              >Yes</button>
              <button
                onClick={() => setConfirmClear(false)}
                className="text-white/40 text-xs hover:text-white/70 transition"
              >No</button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmClear(true)}
              className="text-white/30 text-xs hover:text-red-400 transition mt-2"
            >Clear all</button>
          )
        )}
      </div>

      {/* Empty state */}
      {history.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center py-24">
          <div className="text-6xl opacity-30">🗂️</div>
          <p className="text-white/30 text-sm max-w-xs">
            QR codes you generate will appear here. They're saved automatically — up to 30.
          </p>
        </div>
      )}

      {/* List */}
      <div className="w-full max-w-sm flex flex-col gap-3">
        {history.map(entry => {
          const meta = TYPE_META[entry.type] ?? TYPE_META.url
          return (
            <div
              key={entry.id}
              className="group relative bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-4 flex items-center gap-4 hover:bg-white/8 hover:border-white/20 transition-all"
            >
              {/* Thumbnail or type badge */}
              <div className="shrink-0">
                {entry.thumbnail ? (
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-white p-1 shadow-lg">
                    <img src={entry.thumbnail} alt="QR" className="w-full h-full object-contain" />
                  </div>
                ) : (
                  <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${meta.color} flex items-center justify-center text-2xl shadow-lg`}>
                    {meta.icon}
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r ${meta.color} bg-clip-text text-transparent`}>
                    {meta.label}
                  </span>
                </div>
                <p className="text-white text-sm font-medium truncate leading-tight">{entry.label}</p>
                <p className="text-white/30 text-xs mt-0.5 font-mono truncate">{entry.payload}</p>
                <p className="text-white/20 text-[10px] mt-1">{timeAgo(entry.createdAt)}</p>
              </div>

              {/* Actions */}
              <div className="shrink-0 flex flex-col gap-1.5">
                <button
                  title="Re-open in creator"
                  onClick={() => onReopen(entry)}
                  className="w-8 h-8 rounded-lg bg-violet-600/20 hover:bg-violet-600/50 border border-violet-500/20 hover:border-violet-500/50 text-violet-300 hover:text-white flex items-center justify-center transition-all"
                >
                  {/* Edit/open icon */}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 3 21 3 21 9" />
                    <path d="M10 14L21 3" />
                    <path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6" />
                  </svg>
                </button>
                <button
                  title="Delete"
                  onClick={() => onDelete(entry.id)}
                  className="w-8 h-8 rounded-lg bg-red-600/10 hover:bg-red-600/30 border border-red-500/10 hover:border-red-500/40 text-red-400/50 hover:text-red-400 flex items-center justify-center transition-all"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                    <path d="M9 6V4h6v2" />
                  </svg>
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {history.length > 0 && (
        <p className="text-white/15 text-xs mt-8 text-center">
          Saved locally · max {30} entries
        </p>
      )}
    </div>
  )
}
