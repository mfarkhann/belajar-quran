// Brings the child's progress together between phones, in the Firebase project of the family's other apps and under
// the same family code. The code itself never leaves the device: the address is its hash. No audio is sent.
// This module is loaded only on devices that are connected.
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, initializeFirestore, memoryLocalCache, onSnapshot, runTransaction } from 'firebase/firestore'
import type { Kid } from './daily'
import { merge } from './daily'
import { getState, receive, setOnChange, setSync } from './store'

// Not secret: firestore.rules protects the data.
const app = initializeApp({
  apiKey: 'AIzaSyDX1ryryojk-Ll3pGaJlF9lWajwB_gp2_g',
  authDomain: 'matematika-keluarga.firebaseapp.com',
  projectId: 'matematika-keluarga',
  storageBucket: 'matematika-keluarga.firebasestorage.app',
  messagingSenderId: '423695504597',
  appId: '1:423695504597:web:e8507de825f1a3e6773e5c',
}, 'hafalan')
const auth = getAuth(app)
const db = initializeFirestore(app, { localCache: memoryLocalCache(), experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true })
if (import.meta.env.VITE_FIREBASE_EMULATOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}
const known = new Promise<void>((resolve) => {
  const off = onAuthStateChanged(auth, () => {
    off()
    resolve()
  })
})
async function signIn() {
  await known
  if (!auth.currentUser) await signInAnonymously(auth)
}

export function cloudError(e: unknown): string {
  const code = String((e as { code?: string })?.code ?? '')
  if (code.includes('permission')) return "Aturan Firebase untuk Hafalan Al-Qur'an belum dipasang."
  if (code.includes('unavailable') || code.includes('network') || !navigator.onLine) return 'Belum ada internet. Data dikirim otomatis saat tersambung.'
  return `Gagal menyambung (${code || (e instanceof Error ? e.message : 'galat')}).`
}

/** The same address as in the family's other apps. */
async function familyId(code: string): Promise<string> {
  const text = 'keluarga-matematika:' + code.trim().toLowerCase().replace(/\s+/g, ' ')
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface Child {
  id: string
  name: string
  /** Has progress in this app; the others are known from the munaqosyah app. */
  here: boolean
}
export async function findFamily(code: string): Promise<{ family: string; children: Child[] } | null> {
  const family = await familyId(code)
  await signIn()
  if (!(await getDoc(doc(db, 'families', family))).exists()) return null
  const names = async (name: string, here: boolean) =>
    (await getDocs(collection(db, 'families', family, name))).docs.map((d) => ({ id: d.id, name: String(d.data().name ?? ''), here }))
  const mine = await names('hafalan', true)
  const others = await names('quran', false).catch(() => [])
  return { family, children: [...mine, ...others.filter((o) => !mine.some((m) => m.id === o.id))] }
}

let stopWatching: (() => void) | null = null
let timer: ReturnType<typeof setTimeout> | undefined

export function disconnect() {
  stopWatching?.()
  stopWatching = null
  clearTimeout(timer)
  setOnChange(null)
  setSync({ state: 'off', error: '' })
}

/** Watches the child's record and sends every change of this device. */
export async function connect() {
  const { family, kidId } = getState().device
  if (!family || !kidId) return
  disconnect()
  setSync({ state: 'connecting' })
  const place = doc(db, 'families', family, 'hafalan', kidId)
  const failed = (e: unknown) => setSync({ state: 'failed', error: cloudError(e) })
  const send = async () => {
    const kid = getState().kid
    if (!kid.name) return
    try {
      await signIn()
      // Brought together with what the other phone wrote meanwhile, in one step.
      await runTransaction(db, async (t) => {
        const there = await t.get(place)
        t.set(place, { ...(there.exists() ? merge(kid, there.data() as Partial<Kid>) : kid), updated: Date.now() })
      })
      setSync({ state: 'ok', error: '', at: Date.now() })
    } catch (e) {
      failed(e)
    }
  }
  setOnChange(() => {
    clearTimeout(timer)
    timer = setTimeout(send, 1500)
  })
  addEventListener('online', send)
  try {
    await signIn()
    let first = true
    const off = onSnapshot(
      place,
      (s) => {
        if (s.exists() && !s.metadata.hasPendingWrites) receive(s.data() as Partial<Kid>)
        setSync({ state: 'ok', error: '', at: Date.now() })
        if (first) send()
        first = false
      },
      failed,
    )
    stopWatching = () => {
      off()
      removeEventListener('online', send)
    }
  } catch (e) {
    failed(e)
  }
}
