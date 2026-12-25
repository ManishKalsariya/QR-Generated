import './index.css'
import { StrictMode, useState, createContext, useContext, useEffect, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import CreateScreen from './CreateScreen'
import HistoryScreen from './HistoryScreen'
import ScanScreen from './ScanScreen'
import { useQrHistory, type HistoryEntry } from './useQrHistory'

// ─── Theme ──────────────────────────────────────────────────────────────────
type Theme = 'dark' | 'light'

interface ThemeCtx { theme: Theme; toggleTheme: () => void }
const ThemeContext = createContext<ThemeCtx>({ theme: 'dark', toggleTheme: () => {} })

function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    const s = localStorage.getItem('qr-theme') as Theme | null
    if (s === 'light' || s === 'dark') return s
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('qr-theme', theme)
  }, [theme])

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme: () => setTheme(t => t === 'dark' ? 'light' : 'dark') }}>
      {children}
    </ThemeContext.Provider>
  )
}

function useTheme() { return useContext(ThemeContext) }

// ─── Splash Screen ──────────────────────────────────────────────────────────
function SplashScreen({ onDone }: { onDone: () => void }) {
  const [fading, setFading] = useState(false)

  useEffect(() => {
    const t1 = setTimeout(() => setFading(true), 1800)
    const t2 = setTimeout(() => onDone(), 2400)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [onDone])

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'linear-gradient(135deg, #0f0a1e 0%, #1a0a3d 50%, #0a0a1a 100%)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: '1.5rem',
      opacity: fading ? 0 : 1,
      transition: 'opacity 0.6s ease',
      pointerEvents: 'none',
    }}>
      {/* Animated QR icon */}
      <div style={{
        width: 96, height: 96,
        background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
        borderRadius: 24,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 0 60px rgba(124,58,237,0.6), 0 0 120px rgba(124,58,237,0.2)',
        animation: 'splash-pulse 1.2s ease-in-out infinite alternate',
      }}>
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none"
          stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <path d="M14 14h3v3M17 14h3M14 17v3" />
        </svg>
      </div>

      <div style={{ textAlign: 'center' }}>
        <h1 style={{
          margin: 0,
          fontSize: '1.75rem', fontWeight: 800,
          background: 'linear-gradient(135deg, #a78bfa, #818cf8)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          letterSpacing: '-0.02em',
        }}>QR Studio</h1>
        <p style={{ margin: '0.25rem 0 0', color: 'rgba(167,139,250,0.5)', fontSize: '0.85rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          Generate · Scan · Share
        </p>
      </div>

      {/* Loading dots */}
      <div style={{ display: 'flex', gap: '0.4rem' }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            width: 6, height: 6, borderRadius: '50%',
            background: 'rgba(167,139,250,0.5)',
            animation: `splash-dot 0.9s ease-in-out ${i * 0.15}s infinite alternate`,
          }} />
        ))}
      </div>
    </div>
  )
}

// ─── Privacy Policy ─────────────────────────────────────────────────────────
function PrivacyScreen({ onClose }: { onClose: () => void }) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <div style={{
      minHeight: '100dvh',
      background: isDark
        ? 'linear-gradient(135deg, #0f0a1e 0%, #1a0a3d 40%, #0a0a1a 100%)'
        : 'linear-gradient(135deg, #f3f0ff 0%, #e8e3ff 40%, #f0f0ff 100%)',
      display: 'flex', flexDirection: 'column',
      fontFamily: "'Inter', system-ui, sans-serif",
    }}>
      {/* Header */}
      <div style={{
        padding: '1rem 1.25rem',
        display: 'flex', alignItems: 'center', gap: '0.75rem',
        borderBottom: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)',
      }}>
        <button
          onClick={onClose}
          style={{
            background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
            border: 'none', borderRadius: 10, width: 36, height: 36,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)',
          }}
          aria-label="Go back"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 style={{
          margin: 0, fontSize: '1.1rem', fontWeight: 700,
          color: isDark ? '#fff' : '#1e1b4b',
        }}>Privacy Policy</h1>
      </div>

      {/* Content */}
      <div style={{
        flex: 1, maxWidth: 480, width: '100%', margin: '0 auto',
        padding: '1.5rem 1.25rem 3rem',
        overflowY: 'auto',
      }}>
        {/* Shield hero */}
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          gap: '0.75rem', marginBottom: '2rem', paddingTop: '0.5rem',
        }}>
          <div style={{
            width: 72, height: 72,
            background: 'linear-gradient(135deg, #7c3aed22, #4f46e522)',
            border: '1.5px solid rgba(124,58,237,0.3)',
            borderRadius: 20,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none"
              stroke="#7c3aed" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div style={{ textAlign: 'center' }}>
            <p style={{
              margin: 0, fontSize: '0.8rem', fontWeight: 600,
              color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.1em',
            }}>100% Private</p>
            <p style={{
              margin: '0.25rem 0 0', fontSize: '0.85rem',
              color: isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.45)',
            }}>All data stays on your device</p>
          </div>
        </div>

        {/* Sections */}
        {[
          {
            icon: '📱',
            title: 'Local Storage Only',
            body: 'QR Studio stores all your data — generated QR codes, history, and settings — exclusively on your device using localStorage. Nothing is ever sent to a server or third party.',
          },
          {
            icon: '🔒',
            title: 'No Accounts or Sign-in',
            body: 'We do not require you to create an account, provide an email address, or sign in. You can use QR Studio completely anonymously.',
          },
          {
            icon: '📡',
            title: 'No Network Requests',
            body: 'The app makes no outbound network requests during normal operation. QR codes are generated entirely on-device. Scanning is processed locally using your device camera — no images are uploaded.',
          },
          {
            icon: '🗂️',
            title: 'What We Store Locally',
            body: 'Your QR history (up to 30 entries including thumbnail previews), app theme preference, and any settings you configure. This data lives only in your browser\'s localStorage and can be cleared at any time.',
          },
          {
            icon: '🗑️',
            title: 'Your Control',
            body: 'You can clear all stored history and data at any time from the History screen. Uninstalling the app removes all local data permanently.',
          },
          {
            icon: '✉️',
            title: 'Contact',
            body: 'If you have any questions about this privacy policy, please reach out. We\'re committed to keeping this app simple, private, and trustworthy.',
          },
        ].map(({ icon, title, body }) => (
          <div key={title} style={{
            background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)',
            border: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.06)',
            borderRadius: 16, padding: '1rem 1.1rem',
            marginBottom: '0.75rem',
            backdropFilter: 'blur(12px)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '1.1rem' }}>{icon}</span>
              <h2 style={{
                margin: 0, fontSize: '0.9rem', fontWeight: 700,
                color: isDark ? '#fff' : '#1e1b4b',
              }}>{title}</h2>
            </div>
            <p style={{
              margin: 0, fontSize: '0.82rem', lineHeight: 1.6,
              color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.55)',
            }}>{body}</p>
          </div>
        ))}

        <p style={{
          textAlign: 'center', fontSize: '0.75rem', marginTop: '1.5rem',
          color: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.25)',
        }}>
          Last updated: October 2026 · QR Studio v1.0
        </p>
      </div>
    </div>
  )
}

// ─── Main App ────────────────────────────────────────────────────────────────
type Screen = 'create' | 'scan' | 'history' | 'privacy'

function App() {
  const [splashDone, setSplashDone] = useState(() => !!sessionStorage.getItem('splash-shown'))
  const [screen, setScreen] = useState<Screen>('create')
  const [reopenEntry, setReopenEntry] = useState<HistoryEntry | null>(null)
  const { history, addEntry, removeEntry, clearAll } = useQrHistory()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  function handleSplashDone() {
    sessionStorage.setItem('splash-shown', '1')
    setSplashDone(true)
  }

  function handleReopen(entry: HistoryEntry) {
    setReopenEntry(entry)
    setScreen('create')
  }

  const navBg = isDark
    ? 'rgba(15,10,30,0.92)'
    : 'rgba(245,243,255,0.92)'
  const navBorder = isDark
    ? 'rgba(255,255,255,0.07)'
    : 'rgba(124,58,237,0.12)'

  return (
    <>
      {!splashDone && <SplashScreen onDone={handleSplashDone} />}

      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
        {/* ── Screen content ── */}
        {screen === 'privacy' ? (
          <PrivacyScreen onClose={() => setScreen('create')} />
        ) : (
          <>
            <div style={{ flex: 1 }}>
              {screen === 'create' && (
                <CreateScreen
                  initialEntry={reopenEntry}
                  onSaveToHistory={addEntry}
                />
              )}
              {screen === 'scan' && <ScanScreen />}
              {screen === 'history' && (
                <HistoryScreen
                  history={history}
                  onDelete={removeEntry}
                  onClearAll={clearAll}
                  onReopen={handleReopen}
                />
              )}
            </div>

            {/* ── Bottom navigation bar ── */}
            <nav
              style={{
                position: 'sticky',
                bottom: 0,
                zIndex: 50,
                background: navBg,
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderTop: `1px solid ${navBorder}`,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.6rem 0.5rem 1rem',
              }}
            >
              {/* Create */}
              <NavItem
                id="nav-create"
                active={screen === 'create'}
                onClick={() => { setReopenEntry(null); setScreen('create') }}
                label="Create"
                isDark={isDark}
                icon={
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <path d="M14 14h3v3M17 14h3M14 17v3" />
                  </svg>
                }
              />

              {/* Scan — centre FAB */}
              <NavItem
                id="nav-scan"
                active={screen === 'scan'}
                onClick={() => setScreen('scan')}
                label="Scan"
                isFab
                isDark={isDark}
                icon={
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                    <rect x="7" y="7" width="10" height="10" rx="1" />
                  </svg>
                }
              />

              {/* History */}
              <NavItem
                id="nav-history"
                active={screen === 'history'}
                onClick={() => setScreen('history')}
                label="History"
                badge={history.length > 0 ? history.length : undefined}
                isDark={isDark}
                icon={
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 8v4l3 3" />
                    <path d="M3.05 11a9 9 0 1 1 .5 4" />
                    <polyline points="3 7 3 11 7 11" />
                  </svg>
                }
              />

              {/* Theme toggle */}
              <button
                id="btn-theme-toggle"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                style={{
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', gap: '3px',
                  padding: '4px 16px',
                  borderRadius: '12px', border: 'none',
                  background: 'transparent', cursor: 'pointer',
                  color: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(79,70,229,0.4)',
                  transition: 'color 0.2s',
                }}
              >
                {isDark ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="5" />
                    <line x1="12" y1="1" x2="12" y2="3" />
                    <line x1="12" y1="21" x2="12" y2="23" />
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                    <line x1="1" y1="12" x2="3" y2="12" />
                    <line x1="21" y1="12" x2="23" y2="12" />
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
                <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.05em' }}>
                  {isDark ? 'Light' : 'Dark'}
                </span>
              </button>
            </nav>
          </>
        )}
      </div>
    </>
  )
}

// ─── NavItem ─────────────────────────────────────────────────────────────────
function NavItem({
  id, active, onClick, icon, label, badge, isFab = false, isDark,
}: {
  id: string
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  badge?: number
  isFab?: boolean
  isDark: boolean
}) {
  const inactiveColor = isDark ? 'rgba(255,255,255,0.3)' : 'rgba(79,70,229,0.4)'
  const activeColor = isDark ? '#a78bfa' : '#6d28d9'

  if (isFab) {
    return (
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id={id}
          onClick={onClick}
          style={{
            width: '56px', height: '56px',
            borderRadius: '18px', border: 'none',
            background: active
              ? 'linear-gradient(135deg, #7c3aed, #4f46e5)'
              : isDark
                ? 'linear-gradient(135deg, rgba(124,58,237,0.35), rgba(79,70,229,0.35))'
                : 'linear-gradient(135deg, rgba(124,58,237,0.15), rgba(79,70,229,0.15))',
            color: active ? '#fff' : isDark ? 'rgba(167,139,250,0.7)' : 'rgba(109,40,217,0.6)',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: active ? '0 4px 20px rgba(124,58,237,0.55)' : '0 2px 10px rgba(0,0,0,0.15)',
            transform: 'translateY(-10px)',
            transition: 'all 0.25s',
            outline: active ? '2px solid rgba(167,139,250,0.4)' : 'none',
            outlineOffset: '2px',
          }}
          aria-label={label}
        >
          {icon}
        </button>
        <span style={{
          fontSize: '10px', fontWeight: 600, letterSpacing: '0.05em',
          color: active ? activeColor : inactiveColor,
          marginTop: '-4px', transition: 'color 0.2s',
        }}>
          {label}
        </span>
      </div>
    )
  }

  return (
    <button
      id={id}
      onClick={onClick}
      style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: '3px',
        padding: '4px 24px',
        borderRadius: '12px', border: 'none',
        background: 'transparent', cursor: 'pointer',
        position: 'relative',
        color: active ? activeColor : inactiveColor,
        transition: 'color 0.2s',
      }}
    >
      <span style={{ position: 'relative', display: 'flex' }}>
        {icon}
        {badge !== undefined && (
          <span style={{
            position: 'absolute', top: '-6px', right: '-10px',
            minWidth: '16px', height: '16px',
            borderRadius: '8px', background: '#7c3aed',
            color: '#fff', fontSize: '9px', fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '0 3px',
          }}>
            {badge > 30 ? '30' : badge}
          </span>
        )}
      </span>
      <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.05em' }}>{label}</span>
    </button>
  )
}

// ─── Entry ───────────────────────────────────────────────────────────────────
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
)
