import { useCallback, useEffect, useState } from 'react'

export type QRType = 'url' | 'upi' | 'wifi' | 'whatsapp' | 'email' | 'phone' | 'contact'

export interface HistoryEntry {
  id: string
  type: QRType
  label: string   // human-readable title shown in the list
  payload: string // the actual QR data string
  /** snapshot thumbnail – base64 PNG from qr-code-styling */
  thumbnail?: string
  createdAt: number
}

const STORAGE_KEY = 'qr_studio_history'
const MAX_ENTRIES = 30

function load(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : []
  } catch {
    return []
  }
}

function save(entries: HistoryEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

export function useQrHistory() {
  const [history, setHistory] = useState<HistoryEntry[]>(load)

  // Persist on every change
  useEffect(() => {
    save(history)
  }, [history])

  const addEntry = useCallback((entry: Omit<HistoryEntry, 'id' | 'createdAt'>) => {
    setHistory(prev => {
      const newEntry: HistoryEntry = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      }
      // Keep newest first, cap at MAX_ENTRIES
      return [newEntry, ...prev].slice(0, MAX_ENTRIES)
    })
  }, [])

  const removeEntry = useCallback((id: string) => {
    setHistory(prev => prev.filter(e => e.id !== id))
  }, [])

  const clearAll = useCallback(() => {
    setHistory([])
  }, [])

  return { history, addEntry, removeEntry, clearAll }
}
