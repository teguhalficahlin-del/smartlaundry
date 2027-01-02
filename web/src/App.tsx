import { lazy, Suspense, useEffect, useState } from 'react'
import { GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type AuthError, type User } from 'firebase/auth'
import { auth, app, firebaseConfigured } from './firebase'

type Role = 'owner' | 'employee'
type Profile = { displayName?: string; email?: string; role: Role; active: boolean }
type Page = 'Ringkasan' | 'Pesanan' | 'Pelanggan' | 'Pengeluaran' | 'Layanan' | 'Laporan' | 'Penggajian' | 'Karyawan' | 'Tim & Aktivitas'
const ownerPages: Page[] = ['Ringkasan', 'Pesanan', 'Pelanggan', 'Pengeluaran', 'Layanan', 'Laporan', 'Penggajian', 'Karyawan', 'Tim & Aktivitas']
const employeePages: Page[] = ['Ringkasan', 'Pesanan', 'Pelanggan', 'Pengeluaran', 'Penggajian', 'Tim & Aktivitas']
const icons: Record<Page, string> = { Ringkasan: '▦', Pesanan: '◷', Pelanggan: '♙', Pengeluaran: '↘', Layanan: '▤', Laporan: '▥', Penggajian: '◎', Karyawan: '♧', 'Tim & Aktivitas': '◉' }
const isPage = (value: unknown): value is Page => typeof value === 'string' && [...ownerPages].includes(value as Page)
const Dashboard = lazy(() => import('./Pages').then(module => ({ default: module.Dashboard })))
const Services = lazy(() => import('./Pages').then(module => ({ default: module.Services })))
const Customers = lazy(() => import('./Pages').then(module => ({ default: module.Customers })))
const Orders = lazy(() => import('./Pages').then(module => ({ default: module.Orders })))
const TeamActivity = lazy(() => import('./Pages').then(module => ({ default: module.TeamActivity })))
const Expenses = lazy(() => import('./Pages').then(module => ({ default: module.Expenses })))
const FinancialReport = lazy(() => import('./Pages').then(module => ({ default: module.FinancialReport })))
const Payroll = lazy(() => import('./Pages').then(module => ({ default: module.Payroll })))
const MyPayroll = lazy(() => import('./Pages').then(module => ({ default: module.MyPayroll })))
const EmptySection = lazy(() => import('./Pages').then(module => ({ default: module.EmptySection })))
const EmployeeManagement = lazy(() => import('./Pages').then(module => ({ default: module.EmployeeManagement })))

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [page, setPage] = useState<Page>('Ringkasan')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [exitHint, setExitHint] = useState(false)
  useEffect(() => {
    const currentState = window.history.state
    if (currentState?.smartLaundry) {
      if (isPage(currentState.page)) setPage(currentState.page)
      setMobileMenuOpen(currentState.mobileMenuOpen === true)
      if (currentState.page === 'Ringkasan' && currentState.rootGuard !== true) {
        window.history.replaceState({ ...currentState, smartLaundry: true, rootEntry: true, rootGuard: false }, '', window.location.href)
        window.history.pushState({ ...currentState, smartLaundry: true, rootEntry: false, rootGuard: true, page: 'Ringkasan', mobileMenuOpen: false }, '', window.location.href)
      }
    } else {
      const rootEntry = { smartLaundry: true, page: 'Ringkasan' as Page, mobileMenuOpen: false, rootEntry: true, rootGuard: false }
      window.history.replaceState(rootEntry, '', window.location.href)
      window.history.pushState({ ...rootEntry, rootEntry: false, rootGuard: true }, '', window.location.href)
    }

    function restorePreviousView(event: PopStateEvent) {
      const state = event.state
      setPage(state?.smartLaundry && isPage(state.page) ? state.page : 'Ringkasan')
      setMobileMenuOpen(state?.smartLaundry && state.mobileMenuOpen === true)
      setExitHint(state?.smartLaundry && state.rootEntry === true)
    }
    window.addEventListener('popstate', restorePreviousView)
    return () => window.removeEventListener('popstate', restorePreviousView)
  }, [])
  useEffect(() => {
    if (!exitHint) return
    const timeout = window.setTimeout(() => setExitHint(false), 2600)
    return () => window.clearTimeout(timeout)
  }, [exitHint])

  function navigateToPage(nextPage: Page) {
    setPage(nextPage)
    setMobileMenuOpen(false)
    setExitHint(false)
    const nextState = { smartLaundry: true, page: nextPage, mobileMenuOpen: false, rootEntry: false, rootGuard: false }
    if (window.history.state?.smartLaundry && window.history.state.mobileMenuOpen) {
      window.history.replaceState(nextState, '', window.location.href)
    } else if (window.history.state?.page !== nextPage || !window.history.state?.smartLaundry) {
      window.history.pushState(nextState, '', window.location.href)
    }
  }

  function openMobileMenu() {
    if (mobileMenuOpen) {
      if (window.history.state?.smartLaundry && window.history.state.mobileMenuOpen) window.history.back()
      else setMobileMenuOpen(false)
      return
    }
    window.history.pushState({ smartLaundry: true, page, mobileMenuOpen: true }, '', window.location.href)
    setMobileMenuOpen(true)
  }

  function closeMobileMenu() {
    if (window.history.state?.smartLaundry && window.history.state.mobileMenuOpen) window.history.back()
    else setMobileMenuOpen(false)
  }
  useEffect(() => {
    const currentAuth = auth
    if (!currentAuth || !app) { setAuthReady(true); return }
    const currentApp = app
    return onAuthStateChanged(currentAuth, async (nextUser) => {
      setUser(nextUser); setProfile(null); setProfileError('')
      if (nextUser) {
   try {
          const firestore = await import('firebase/firestore')
          const currentDb = firestore.getFirestore(currentApp)
          const snapshot = await firestore.getDoc(firestore.doc(currentDb, 'users', nextUser.uid))
          if (!snapshot.exists()) {
            await firestore.setDoc(firestore.doc(currentDb, 'users', nextUser.uid), {
              displayName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Karyawan',
              email: nextUser.email || '', role: 'employee', active: false, createdAt: firestore.serverTimestamp(),
            })
            setProfileError('Permintaan akses Anda sudah masuk. Tunggu owner menyetujui akun ini, lalu masuk kembali.')
          }
          else {
            const data = snapshot.data() as Profile
            if (!['owner', 'employee'].includes(data.role) || data.active !== true) setProfileError('Akun belum aktif atau perannya belum valid. Hubungi owner.')
            else setProfile(data)
          }
        } catch { setProfileError('Profil tidak dapat dibaca. Periksa aturan Firestore atau hubungi owner.') }
      }
      setAuthReady(true)
    })
  }, [])

  if (!firebaseConfigured || !auth) return <AccessMessage title="Firebase belum terhubung" text="Aplikasi ini belum menerima konfigurasi Firebase untuk build yang sedang dibuka. Tambahkan variabel VITE_FIREBASE_* pada build GitHub Pages." />
  if (!authReady) return <AccessMessage title="Memuat LaundryLaris" text="Memeriksa sesi akun Anda…" />
  if (!user) return <Login />
  if (!profile) return <AccessMessage title="Akses belum tersedia" text={profileError || 'Memuat profil pengguna…'} onAction={() => { if (auth) void signOut(auth) }} action="Keluar" />

  const pages = profile.role === 'owner' ? ownerPages : employeePages
  const mobilePrimaryPages: Page[] = ['Ringkasan', 'Pesanan', 'Pengeluaran', 'Pelanggan']
  const mobileMorePages = pages.filter((item) => !mobilePrimaryPages.includes(item))
  const roleLabel = profile.role === 'owner' ? 'Owner' : 'Karyawan'
  const activePage = pages.includes(page) ? page : 'Ringkasan'
  const moreIsActive = mobileMorePages.includes(activePage)
  const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#ringkasan" onClick={(event) => { event.preventDefault(); navigateToPage('Ringkasan') }}><span className="brand-mark">L<span>✳</span></span><span className="brand-copy"><strong>LaundryLaris</strong><small>OPERASIONAL OUTLET</small></span></a>
      <div className="outlet-card"><div className="outlet-icon">SL</div><div className="outlet-copy"><span>Outlet aktif</span><strong>Laundry Utama</strong></div><span className="chevron">⌄</span></div>
      <div className="nav-label">MENU {profile.role === 'owner' ? 'OWNER' : 'KARYAWAN'}</div>
      <nav className="navigation" aria-label="Navigasi utama">{pages.map((item) => <button className={`nav-item ${activePage === item ? 'active' : ''}`} key={item} onClick={() => navigateToPage(item)}><span className="nav-icon" aria-hidden="true">{icons[item]}</span><span>{item}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-bubble">?</div><strong>Butuh bantuan?</strong><span>Panduan penggunaan LaundryLaris</span><span className="help-soon">Hubungi owner outlet</span></div><button className="profile-button" onClick={() => { if (auth) void signOut(auth) }} title="Keluar"><span className="avatar">{(profile.displayName || roleLabel).slice(0, 2).toUpperCase()}</span><span className="profile-copy"><strong>{profile.displayName || roleLabel}</strong><small>{roleLabel} · Keluar</small></span><span className="more">↗</span></button></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{activePage}</strong></div><div className="top-actions"><div className="today-pill"><span className="calendar-icon">▦</span> {today}</div><span className="role-badge">{roleLabel}</span><button className="mobile-signout" onClick={() => { if (auth) void signOut(auth) }} aria-label="Keluar dari LaundryLaris" title="Keluar">↗</button></div></header><div className="content" key={activePage}><Suspense fallback={<AccessMessage title="Memuat halaman" text="Menyiapkan modul operasional…" />}>{activePage === 'Ringkasan' ? <Dashboard role={profile.role} name={profile.displayName || roleLabel} onPage={navigateToPage} /> : activePage === 'Pesanan' ? <Orders role={profile.role} actorName={profile.displayName || roleLabel} /> : activePage === 'Pelanggan' ? <Customers actorName={profile.displayName || roleLabel} /> : activePage === 'Pengeluaran' ? <Expenses actorName={profile.displayName || roleLabel} /> : activePage === 'Layanan' && profile.role === 'owner' ? <Services /> : activePage === 'Laporan' && profile.role === 'owner' ? <FinancialReport /> : activePage === 'Penggajian' && profile.role === 'owner' ? <Payroll /> : activePage === 'Penggajian' ? <MyPayroll uid={user.uid} /> : activePage === 'Karyawan' && profile.role === 'owner' ? <EmployeeManagement /> : activePage === 'Tim & Aktivitas' ? <TeamActivity /> : <EmptySection page={activePage} role={profile.role} />}</Suspense></div></main>
    <nav className="mobile-bottom-nav" aria-label="Navigasi utama ponsel">
      {mobilePrimaryPages.map((item) => <button key={item} className={`mobile-nav-item ${activePage === item ? 'active' : ''}`} aria-current={activePage === item ? 'page' : undefined} onClick={() => navigateToPage(item)}><span className="mobile-nav-icon" aria-hidden="true">{icons[item]}</span><span>{item}</span></button>)}
      <button className={`mobile-nav-item ${mobileMenuOpen || moreIsActive ? 'active' : ''}`} aria-expanded={mobileMenuOpen} aria-haspopup="dialog" onClick={openMobileMenu}><span className="mobile-nav-icon" aria-hidden="true">•••</span><span>Lainnya</span></button>
    </nav>
    {exitHint && <div className="back-exit-hint" role="status" aria-live="polite">Tekan kembali sekali lagi untuk keluar</div>}
    {mobileMenuOpen && <div className="mobile-menu-backdrop" onClick={closeMobileMenu}><section className="mobile-menu-sheet" role="dialog" aria-modal="true" aria-labelledby="mobile-menu-title" onClick={(event) => event.stopPropagation()}><div className="mobile-menu-handle"/><header><div><span className="eyebrow">MENU {roleLabel.toUpperCase()}</span><h2 id="mobile-menu-title">Lainnya</h2></div><button className="mobile-menu-close" aria-label="Tutup menu" onClick={closeMobileMenu}>×</button></header><div className="mobile-menu-grid">{mobileMorePages.map((item) => <button key={item} className={activePage === item ? 'active' : ''} onClick={() => navigateToPage(item)}><span className="mobile-nav-icon" aria-hidden="true">{icons[item]}</span><span>{item}</span></button>)}</div><button className="mobile-menu-logout" onClick={() => { if (auth) void signOut(auth) }}>Keluar dari LaundryLaris <span aria-hidden="true">↗</span></button></section></div>}
  </div>
}

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!auth) return
    let mounted = true
    void getRedirectResult(auth).catch((reason: AuthError) => {
      if (mounted) setError(loginErrorMessage(reason))
    })
    return () => { mounted = false }
  }, [])
  async function submit() {
    const currentAuth = auth; if (!currentAuth) return
    setBusy(true); setError('')
    try {
      const provider = new GoogleAuthProvider()
      const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
        || (navigator.maxTouchPoints > 1 && window.innerWidth < 1024)
      if (isMobile) await signInWithRedirect(currentAuth, provider)
      else await signInWithPopup(currentAuth, provider)
    }
    catch (reason) { setError(loginErrorMessage(reason)) }
    finally { setBusy(false) }
  }
  return <main className="login-screen"><section className="login-card"><div className="login-brand"><span className="brand-mark">L<span>✳</span></span><span className="brand-copy"><strong>LaundryLaris</strong><small>OPERASIONAL OUTLET</small></span></div><div className="eyebrow"><span className="eyebrow-dot"/> AKSES OUTLET</div><h1>Selamat datang</h1><p>Masuk menggunakan akun Google. Akses karyawan harus disetujui owner.</p>{error && <div className="form-error" role="alert">{error}</div>}<button className="google-button" disabled={busy} onClick={submit}><span className="google-g">G</span>{busy ? 'Menghubungkan Google…' : 'Lanjutkan dengan Google'}</button><small className="login-foot">Akun baru menunggu persetujuan owner sebelum dapat membuka data outlet.</small></section></main>
}

function loginErrorMessage(reason: unknown) {
  const code = typeof reason === 'object' && reason !== null && 'code' in reason
    ? String((reason as { code: unknown }).code)
    : ''
  if (code === 'auth/unauthorized-domain') return 'Domain aplikasi belum diizinkan di Firebase Authentication.'
  if (code === 'auth/popup-blocked') return 'Browser memblokir jendela login. Izinkan popup atau coba melalui Chrome.'
  if (code === 'auth/popup-closed-by-user') return 'Jendela login ditutup sebelum proses selesai. Silakan coba lagi.'
  if (code === 'auth/network-request-failed') return 'Koneksi terputus saat login. Periksa internet lalu coba lagi.'
  return code ? `Login Google gagal (${code}). Silakan coba lagi.` : 'Login Google belum berhasil. Periksa koneksi lalu coba lagi.'
}

function AccessMessage({ title, text, onAction, action }: { title: string; text: string; onAction?: () => void; action?: string }) {
  return <main className="login-screen"><section className="login-card access-card"><div className="login-brand"><span className="brand-mark">L<span>✳</span></span><span className="brand-copy"><strong>LaundryLaris</strong><small>OPERASIONAL OUTLET</small></span></div><div className="eyebrow"><span className="eyebrow-dot"/> LAUNDRYLARIS</div><h1>{title}</h1><p>{text}</p>{onAction && <button className="secondary-button" onClick={onAction}>{action}</button>}</section></main>
}

export default App
