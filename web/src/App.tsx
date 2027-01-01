import { useEffect, useState } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { auth, db, firebaseConfigured } from './firebase'

type Role = 'owner' | 'employee'
type Profile = { displayName?: string; email?: string; role: Role; active: boolean }
type Page = 'Ringkasan' | 'Pesanan' | 'Pelanggan' | 'Layanan' | 'Laporan' | 'Karyawan'
const ownerPages: Page[] = ['Ringkasan', 'Pesanan', 'Pelanggan', 'Layanan', 'Laporan', 'Karyawan']
const employeePages: Page[] = ['Ringkasan', 'Pesanan', 'Pelanggan']
const icons: Record<Page, string> = { Ringkasan: '▦', Pesanan: '◷', Pelanggan: '♙', Layanan: '▤', Laporan: '▥', Karyawan: '♧' }

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [page, setPage] = useState<Page>('Ringkasan')
  useEffect(() => {
    const currentAuth = auth
    const currentDb = db
    if (!currentAuth || !currentDb) { setAuthReady(true); return }
    return onAuthStateChanged(currentAuth, async (nextUser) => {
      setUser(nextUser); setProfile(null); setProfileError('')
      if (nextUser) {
        try {
          const snapshot = await getDoc(doc(currentDb, 'users', nextUser.uid))
          if (!snapshot.exists()) {
            await setDoc(doc(currentDb, 'users', nextUser.uid), {
              displayName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Karyawan',
              email: nextUser.email || '', role: 'employee', active: false, createdAt: serverTimestamp(),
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

  if (!firebaseConfigured || !auth || !db) return <AccessMessage title="Firebase belum terhubung" text="Aplikasi ini belum menerima konfigurasi Firebase untuk build yang sedang dibuka. Tambahkan variabel VITE_FIREBASE_* pada build GitHub Pages." />
  if (!authReady) return <AccessMessage title="Memuat SmartLaundry" text="Memeriksa sesi akun Anda…" />
  if (!user) return <Login />
  if (!profile) return <AccessMessage title="Akses belum tersedia" text={profileError || 'Memuat profil pengguna…'} onAction={() => { if (auth) void signOut(auth) }} action="Keluar" />

  const pages = profile.role === 'owner' ? ownerPages : employeePages
  const roleLabel = profile.role === 'owner' ? 'Owner' : 'Karyawan'
  const activePage = pages.includes(page) ? page : 'Ringkasan'
  const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#ringkasan" onClick={() => setPage('Ringkasan')}><span className="brand-mark">s<span>✳</span></span><span className="brand-copy"><strong>smartlaundry</strong><small>OPERASIONAL OUTLET</small></span></a>
      <div className="outlet-card"><div className="outlet-icon">SL</div><div className="outlet-copy"><span>Outlet aktif</span><strong>Laundry Utama</strong></div><span className="chevron">⌄</span></div>
      <div className="nav-label">MENU {profile.role === 'owner' ? 'OWNER' : 'KARYAWAN'}</div>
      <nav className="navigation" aria-label="Navigasi utama">{pages.map((item) => <button className={`nav-item ${activePage === item ? 'active' : ''}`} key={item} onClick={() => setPage(item)}><span className="nav-icon" aria-hidden="true">{icons[item]}</span><span>{item}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-bubble">?</div><strong>Butuh bantuan?</strong><span>Panduan penggunaan SmartLaundry</span><span className="help-soon">Hubungi owner outlet</span></div><button className="profile-button" onClick={() => { if (auth) void signOut(auth) }} title="Keluar"><span className="avatar">{(profile.displayName || roleLabel).slice(0, 2).toUpperCase()}</span><span className="profile-copy"><strong>{profile.displayName || roleLabel}</strong><small>{roleLabel} · Keluar</small></span><span className="more">↗</span></button></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{activePage}</strong></div><div className="top-actions"><div className="today-pill"><span className="calendar-icon">▦</span> {today}</div><span className="role-badge">{roleLabel}</span></div></header><div className="content">{activePage === 'Ringkasan' ? <Dashboard role={profile.role} name={profile.displayName || roleLabel} onPage={setPage} /> : activePage === 'Karyawan' && profile.role === 'owner' ? <EmployeeManagement /> : <EmptySection page={activePage} role={profile.role} />}</div></main>
  </div>
}

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit() {
    const currentAuth = auth; if (!currentAuth) return
    setBusy(true); setError('')
    try { await signInWithPopup(currentAuth, new GoogleAuthProvider()) }
    catch { setError('Login Google belum berhasil. Pastikan popup diizinkan, lalu coba lagi.') }
    finally { setBusy(false) }
  }
  return <main className="login-screen"><section className="login-card"><div className="login-brand"><span className="brand-mark">s<span>✳</span></span><span className="brand-copy"><strong>smartlaundry</strong><small>OPERASIONAL OUTLET</small></span></div><div className="eyebrow"><span className="eyebrow-dot"/> AKSES OUTLET</div><h1>Selamat datang</h1><p>Masuk menggunakan akun Google. Akses karyawan harus disetujui owner.</p>{error && <div className="form-error" role="alert">{error}</div>}<button className="google-button" disabled={busy} onClick={submit}><span className="google-g">G</span>{busy ? 'Menghubungkan Google…' : 'Lanjutkan dengan Google'}</button><small className="login-foot">Akun baru menunggu persetujuan owner sebelum dapat membuka data outlet.</small></section></main>
}

function AccessMessage({ title, text, onAction, action }: { title: string; text: string; onAction?: () => void; action?: string }) {
  return <main className="login-screen"><section className="login-card access-card"><div className="login-brand"><span className="brand-mark">s<span>✳</span></span><span className="brand-copy"><strong>smartlaundry</strong><small>OPERASIONAL OUTLET</small></span></div><div className="eyebrow"><span className="eyebrow-dot"/> SMARTLAUNDRY</div><h1>{title}</h1><p>{text}</p>{onAction && <button className="secondary-button" onClick={onAction}>{action}</button>}</section></main>
}

function Dashboard({ role, name, onPage }: { role: Role; name: string; onPage: (page: Page) => void }) {
  const owner = role === 'owner'
  return <><section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-dot"/> DASHBOARD {owner ? 'OWNER' : 'KARYAWAN'}</div><h1>Selamat datang, {name} <span className="wave">✳</span></h1><p>{owner ? 'Pantau operasional outlet dan kelola akses tim Anda.' : 'Lihat pekerjaan dan bantu pantau pesanan outlet hari ini.'}</p></div><button className="primary-button" onClick={() => onPage('Pesanan')}><span>＋</span> Buat pesanan</button></section><section className="metrics-grid" aria-label="Ringkasan operasional"><Metric title="Pesanan hari ini" value="0" suffix="pesanan" icon="◷" tone="blue" note="Data pesanan outlet"/><Metric title="Sedang diproses" value="0" suffix="pesanan" icon="◌" tone="orange" note="Pantau alur cucian"/><Metric title="Siap diambil" value="0" suffix="pesanan" icon="✓" tone="green" note="Pelanggan menunggu"/>{owner && <Metric title="Pendapatan hari ini" value="Rp 0" suffix="" icon="↗" tone="purple" note="Ringkasan owner"/>}</section><section className="work-grid"><div className="panel orders-panel"><div className="panel-heading"><div><h2>Pesanan terbaru</h2><p>Aktivitas order di outlet Anda</p></div><button className="text-button" onClick={() => onPage('Pesanan')}>Lihat pesanan <span>→</span></button></div><div className="empty-state"><div className="empty-illustration"><span>▤</span><i>✦</i></div><strong>Belum ada pesanan hari ini</strong><span>Pesanan outlet akan tampil di sini.</span><button className="secondary-button" onClick={() => onPage('Pesanan')}>＋ Buat pesanan pertama</button></div></div><div className="panel workflow-panel"><div className="panel-heading"><div><h2>Alur cucian</h2><p>Status pesanan saat ini</p></div></div><div className="workflow-list"><Workflow label="Antrean" value="0" color="blue" icon="◷"/><Workflow label="Pencucian" value="0" color="orange" icon="◌"/><Workflow label="Pengeringan & setrika" value="0" color="purple" icon="⌁"/><Workflow label="Siap diambil" value="0" color="green" icon="✓"/></div><div className="workflow-foot"><span className="live-dot"/> Akses dashboard {owner ? 'owner' : 'karyawan'}</div></div></section>{owner && <div className="setup-note"><span>i</span><div><strong>Kontrol owner</strong><p>Owner dapat membuka layanan, laporan, dan menu karyawan.</p></div><button onClick={() => onPage('Karyawan')}>Kelola akses <span>→</span></button></div>}<footer className="page-footer"><span>SmartLaundry <b>·</b> Operasional outlet</span><span>Data transaksi menyusul pada modul berikutnya</span></footer></>
}
function Metric({ title, value, suffix, icon, tone, note }: { title: string; value: string; suffix: string; icon: string; tone: string; note: string }) { return <article className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><span className="metric-title">{title}</span><div className="metric-value">{value} <small>{suffix}</small></div><div className="metric-note"><span className={`mini-dot ${tone}`}/>{note}</div></article> }
function Workflow({ label, value, color, icon }: { label: string; value: string; color: string; icon: string }) { return <div className="workflow-row"><span className={`workflow-icon ${color}`}>{icon}</span><span className="workflow-label">{label}</span><div className="workflow-track"><i className={color}/></div><strong>{value}</strong></div> }
function EmptySection({ page, role }: { page: Page; role: Role }) {
  const descriptions: Record<Page, string> = { Ringkasan: '', Pesanan: 'Buat pesanan dan pantau status cucian outlet.', Pelanggan: 'Simpan kontak dan riwayat transaksi pelanggan.', Layanan: 'Atur jenis layanan, tarif, dan estimasi selesai.', Laporan: 'Pantau pendapatan, pembayaran, dan aktivitas outlet.', Karyawan: 'Kelola akun kerja dan akses karyawan outlet.' }
  const ownerOnly = ['Layanan', 'Laporan', 'Karyawan'].includes(page)
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> MODUL {role === 'owner' ? 'OWNER' : 'KARYAWAN'}</div><h1>{page}</h1><p>{descriptions[page]}</p><div className="placeholder-card"><span className="placeholder-icon">✳</span><strong>{page} sedang disiapkan</strong><span>{ownerOnly ? 'Menu ini hanya terlihat oleh owner.' : 'Modul operasional akan dihubungkan ke data Firestore pada tahap berikutnya.'}</span></div></section>
}

function EmployeeManagement() {
  const [staff, setStaff] = useState<Array<{ id: string; displayName: string; email: string; active: boolean; role: Role }>>([])
  const [message, setMessage] = useState('Memuat daftar akun…')
  const [busyId, setBusyId] = useState('')
  async function loadStaff() {
    if (!db) return
    try {
      const result = await getDocs(collection(db, 'users'))
      setStaff(result.docs.map(item => ({ id: item.id, displayName: item.data().displayName || 'Karyawan', email: item.data().email || '', active: item.data().active === true, role: item.data().role })))
      setMessage(result.empty ? 'Belum ada akun yang mengajukan akses.' : '')
    } catch { setMessage('Daftar akun gagal dimuat. Pastikan Anda masuk sebagai owner.') }
  }
  useEffect(() => { void loadStaff() }, [])
  async function setApproval(id: string, active: boolean) {
    if (!db) return
    setBusyId(id)
    try { await updateDoc(doc(db, 'users', id), { active }); await loadStaff() }
    catch { setMessage('Perubahan gagal disimpan.') }
    finally { setBusyId('') }
  }
  const employees = staff.filter(person => person.email)
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> AKSES OUTLET</div><h1>Persetujuan karyawan</h1><p>Akun Google baru harus disetujui sebelum dapat melihat data outlet.</p><div className="staff-card">{message && <div className="staff-message">{message}</div>}{employees.map(person => <article className="staff-row" key={person.id}><span className="avatar">{person.displayName.slice(0,2).toUpperCase()}</span><div className="staff-identity"><strong>{person.displayName}</strong><small>{person.email}</small></div><span className={`staff-status ${person.active ? 'approved' : 'pending'}`}>{person.active ? 'Disetujui' : 'Menunggu'}</span>{person.role !== 'owner' && <button className="secondary-button" disabled={busyId === person.id} onClick={() => void setApproval(person.id, !person.active)}>{person.active ? 'Nonaktifkan' : 'Setujui'}</button>}</article>)}</div></section>
}

export default App
