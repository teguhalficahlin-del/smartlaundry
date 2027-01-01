import { useEffect, useState } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { addDoc, collection, deleteField, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch, type Timestamp as FirestoreTimestamp } from 'firebase/firestore'
import { auth, db, firebaseConfigured } from './firebase'

type Role = 'owner' | 'employee'
type Profile = { displayName?: string; email?: string; role: Role; active: boolean }
type Service = { id: string; name: string; unit: string; price: number; durationHours: number; workflowSteps?: string[]; active: boolean }
type Customer = { id: string; name: string; phone: string; notes?: string }
type Order = { id: string; customerId?: string; customerName: string; serviceId?: string; serviceName: string; serviceUnit?: string; workflowSteps?: string[]; weightKg?: number; quantity?: number; total: number; status: string; paid?: boolean; paidAt?: FirestoreTimestamp; paidBy?: string; notes?: string; createdAt?: FirestoreTimestamp; createdBy?: string }
type Expense = { id: string; category: string; description: string; amount: number; actorUid: string; actorName: string; createdAt?: FirestoreTimestamp }
type Activity = { id: string; actorUid: string; actorName: string; action: string; orderId?: string; expenseId?: string; customerId?: string; customerName?: string; detail: string; createdAt?: Timestamp }
type Page = 'Ringkasan' | 'Pesanan' | 'Pelanggan' | 'Pengeluaran' | 'Layanan' | 'Laporan' | 'Karyawan' | 'Tim & Aktivitas'
const ownerPages: Page[] = ['Ringkasan', 'Pesanan', 'Pelanggan', 'Pengeluaran', 'Layanan', 'Laporan', 'Karyawan', 'Tim & Aktivitas']
const employeePages: Page[] = ['Ringkasan', 'Pesanan', 'Pelanggan', 'Pengeluaran', 'Tim & Aktivitas']
const icons: Record<Page, string> = { Ringkasan: '▦', Pesanan: '◷', Pelanggan: '♙', Pengeluaran: '↘', Layanan: '▤', Laporan: '▥', Karyawan: '♧', 'Tim & Aktivitas': '◉' }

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
    <main className="main-area"><header className="topbar"><div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{activePage}</strong></div><div className="top-actions"><div className="today-pill"><span className="calendar-icon">▦</span> {today}</div><span className="role-badge">{roleLabel}</span></div></header><div className="content">{activePage === 'Ringkasan' ? <Dashboard role={profile.role} name={profile.displayName || roleLabel} onPage={setPage} /> : activePage === 'Pesanan' ? <Orders actorName={profile.displayName || roleLabel} /> : activePage === 'Pelanggan' ? <Customers actorName={profile.displayName || roleLabel} /> : activePage === 'Pengeluaran' ? <Expenses actorName={profile.displayName || roleLabel} /> : activePage === 'Layanan' && profile.role === 'owner' ? <Services /> : activePage === 'Laporan' && profile.role === 'owner' ? <FinancialReport /> : activePage === 'Karyawan' && profile.role === 'owner' ? <EmployeeManagement /> : activePage === 'Tim & Aktivitas' ? <TeamActivity /> : <EmptySection page={activePage} role={profile.role} />}</div></main>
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
  const [orders, setOrders] = useState<Order[]>([])
  const [paymentsToday, setPaymentsToday] = useState<Order[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [notice, setNotice] = useState('Memuat data operasional…')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!db) return
    return onSnapshot(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(500)), result => {
      setOrders(result.docs.map(item => ({ id: item.id, ...item.data() } as Order)))
      setNotice(''); setFailed(false)
    }, () => { setNotice('Data Ringkasan gagal dimuat. Periksa koneksi dan akses Firestore.'); setFailed(true) })
  }, [])
  useEffect(() => {
    if (!db) return
    return onSnapshot(query(collection(db, 'expenses'), orderBy('createdAt', 'desc'), limit(500)), result => setExpenses(result.docs.map(item => ({ id: item.id, ...item.data() } as Expense))), () => { setNotice('Data pengeluaran gagal dimuat. Periksa koneksi dan akses Firestore.'); setFailed(true) })
  }, [])
  useEffect(() => {
    if (!db) return
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const end = new Date(start); end.setDate(end.getDate() + 1)
    return onSnapshot(query(collection(db, 'orders'), where('paidAt', '>=', Timestamp.fromDate(start)), where('paidAt', '<', Timestamp.fromDate(end))), result => setPaymentsToday(result.docs.map(item => ({ id: item.id, ...item.data() } as Order))), () => { setNotice('Pembayaran hari ini gagal dimuat. Periksa akses Firestore.'); setFailed(true) })
  }, [])
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0)
  const todayOrders = orders.filter(order => (order.createdAt?.toDate().getTime() || 0) >= todayStart.getTime())
  const processing = orders.filter(order => order.workflowSteps?.length ? order.status !== order.workflowSteps[0] && order.status !== order.workflowSteps[order.workflowSteps.length - 1] && !['completed','cancelled'].includes(order.status) : ['washing','drying'].includes(order.status)).length
  const ready = orders.filter(order => (order.workflowSteps?.[order.workflowSteps.length - 1] || 'ready') === order.status && (!order.workflowSteps?.length || !['completed','cancelled'].includes(order.status))).length
  const incomeOrders = new Map([...orders, ...paymentsToday].filter(order => order.paid && (((order.paidAt || order.createdAt)?.toDate().getTime() || 0) >= todayStart.getTime())).map(order => [order.id, order]))
  const income = [...incomeOrders.values()].reduce((total, order) => total + order.total, 0)
  const todayExpenses = expenses.filter(item => (item.createdAt?.toDate().getTime() || 0) >= todayStart.getTime())
  const expenseTotal = todayExpenses.reduce((total, item) => total + item.amount, 0)
  const stageCounts = new Map<string, number>()
  orders.filter(order => !['completed','cancelled'].includes(order.status)).forEach(order => stageCounts.set(statusNames[order.status] || order.status, (stageCounts.get(statusNames[order.status] || order.status) || 0) + 1))
  const formatCount = (value: number) => new Intl.NumberFormat('id-ID').format(value)
  return <><section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-dot"/> DASHBOARD {owner ? 'OWNER' : 'KARYAWAN'}</div><h1>Selamat datang, {name} <span className="wave">✳</span></h1><p>{owner ? 'Pantau operasional outlet dan kelola akses tim Anda.' : 'Lihat pekerjaan dan bantu pantau pesanan outlet hari ini.'}</p></div><div className="welcome-actions"><button className="secondary-button" onClick={() => onPage('Pengeluaran')}>＋ Catat pengeluaran</button><button className="primary-button" onClick={() => onPage('Pesanan')}><span>＋</span> Buat pesanan</button></div></section>{notice && <DataNotice text={notice} error={failed}/>}<section className="metrics-grid" aria-label="Ringkasan operasional"><Metric title="Pesanan hari ini" value={formatCount(todayOrders.length)} suffix="pesanan" icon="◷" tone="blue" note="Data pesanan outlet"/><Metric title="Sedang diproses" value={formatCount(processing)} suffix="pesanan" icon="◌" tone="orange" note="Pantau tahapan aktif"/><Metric title="Siap diambil" value={formatCount(ready)} suffix="pesanan" icon="✓" tone="green" note="Pelanggan menunggu"/>{owner && <><Metric title="Pemasukan hari ini" value={money(income)} suffix="" icon="↗" tone="purple" note="Pembayaran lunas hari ini"/><Metric title="Pengeluaran hari ini" value={money(expenseTotal)} suffix="" icon="↘" tone="orange" note="Belanja operasional outlet"/><Metric title="Selisih hari ini" value={money(income - expenseTotal)} suffix="" icon="＝" tone="green" note="Pemasukan dikurangi pengeluaran"/></>}</section><section className="work-grid"><div className="panel orders-panel"><div className="panel-heading"><div><h2>Pesanan terbaru</h2><p>Aktivitas order di outlet Anda</p></div><button className="text-button" onClick={() => onPage('Pesanan')}>Lihat pesanan <span>→</span></button></div>{todayOrders.length ? <div className="records-list dashboard-orders">{todayOrders.slice(0, 5).map(order => <article className="order-row" key={order.id}><div className="record-main"><strong>{order.customerName} <span className="order-number">#{order.id.slice(0,6).toUpperCase()}</span></strong><span>{order.serviceName} · {order.weightKg ?? order.quantity ?? 1} {order.serviceUnit || (order.weightKg !== undefined ? 'kg' : 'item')} · {money(order.total)}</span></div><span className={`record-tag ${order.paid ? 'good' : 'muted'}`}>{order.paid ? 'Lunas' : 'Belum lunas'}</span><span className={`record-tag status-${order.status}`}>{statusNames[order.status] || order.status}</span></article>)}</div> : <div className="empty-state"><div className="empty-illustration"><span>▤</span><i>✦</i></div><strong>{notice ? 'Memuat pesanan…' : 'Belum ada pesanan hari ini'}</strong><span>Pesanan outlet akan tampil di sini.</span><button className="secondary-button" onClick={() => onPage('Pesanan')}>＋ Buat pesanan pertama</button></div>}</div><div className="panel workflow-panel"><div className="panel-heading"><div><h2>Tahapan pengerjaan</h2><p>Status pesanan aktif dari seluruh layanan</p></div></div><div className="workflow-list">{[...stageCounts].map(([label,count],index) => <Workflow key={label} label={label} value={formatCount(count)} color={['blue','orange','purple','green'][index % 4]} icon={['◷','◌','⌁','✓'][index % 4]}/>)}</div>{stageCounts.size === 0 && <div className="workflow-foot">Belum ada pesanan yang sedang dikerjakan</div>}<div className="workflow-foot"><span className="live-dot"/> Data diperbarui realtime</div></div></section>{owner && <div className="setup-note"><span>i</span><div><strong>Kontrol owner</strong><p>Ringkasan keuangan realtime dengan pemasukan, pengeluaran, dan selisih.</p></div><button onClick={() => onPage('Laporan')}>Lihat laporan <span>→</span></button></div>}<footer className="page-footer"><span>SmartLaundry <b>·</b> Operasional outlet</span><span>Ringkasan tersinkron realtime</span></footer></>
}
function Metric({ title, value, suffix, icon, tone, note }: { title: string; value: string; suffix: string; icon: string; tone: string; note: string }) { return <article className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><span className="metric-title">{title}</span><div className="metric-value">{value} <small>{suffix}</small></div><div className="metric-note"><span className={`mini-dot ${tone}`}/>{note}</div></article> }
function Workflow({ label, value, color, icon }: { label: string; value: string; color: string; icon: string }) { return <div className="workflow-row"><span className={`workflow-icon ${color}`}>{icon}</span><span className="workflow-label">{label}</span><div className="workflow-track"><i className={color}/></div><strong>{value}</strong></div> }

const statusNames: Record<string, string> = { queued: 'Antrean', washing: 'Pencucian', drying: 'Pengeringan & setrika', ready: 'Siap diambil', completed: 'Selesai', cancelled: 'Dibatalkan' }
const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
function DataNotice({ text, error = false }: { text: string; error?: boolean }) { return <div className={`data-notice ${error ? 'error' : ''}`} role={error ? 'alert' : 'status'}>{text}</div> }

function Services() {
  const [items, setItems] = useState<Service[]>([])
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('kg')
  const [workflow, setWorkflow] = useState('Antrean\nPengerjaan\nPemeriksaan\nSiap diambil')
  const [price, setPrice] = useState('')
  const [duration, setDuration] = useState('24')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('Memuat layanan…')
  const [error, setError] = useState(false)
  async function load() {
    if (!db) return
    try { const result = await getDocs(query(collection(db, 'services'), orderBy('name'))); setItems(result.docs.map(d => ({ id: d.id, ...d.data() } as Service))); setNotice(result.empty ? 'Belum ada layanan. Tambahkan layanan pertama untuk mulai menerima pesanan.' : ''); setError(false) }
    catch { setNotice('Layanan gagal dimuat. Pastikan koneksi dan akses owner aktif.'); setError(true) }
  }
  useEffect(() => { void load() }, [])
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!db) return
    const cleanName = name.trim(); const parsedPrice = Number(price); const parsedDuration = Number(duration)
    const steps = workflow.split(/\r?\n/).map(step => step.trim()).filter(Boolean)
    if (!cleanName || !unit.trim() || unit.trim().length > 30 || steps.length < 2 || steps.length > 12 || steps.some(step => step.length > 40) || new Set(steps).size !== steps.length || !Number.isSafeInteger(parsedPrice) || parsedPrice < 0 || !Number.isSafeInteger(parsedDuration) || parsedDuration < 0) { setNotice('Isi layanan dan satuan. Alur harus berisi 2–12 tahap unik, masing-masing maksimal 40 karakter.'); setError(true); return }
    setBusy(true); setNotice('')
    try { const data = { name: cleanName, unit: unit.trim(), price: parsedPrice, durationHours: parsedDuration, workflowSteps: steps, updatedAt: serverTimestamp() }; if (editingId) await updateDoc(doc(db, 'services', editingId), data); else await addDoc(collection(db, 'services'), { ...data, active: true }); resetForm(); await load() }
    catch { setNotice('Layanan gagal disimpan. Periksa hak akses owner dan coba lagi.'); setError(true) }
    finally { setBusy(false) }
  }
  async function toggle(item: Service) {
    if (!db) return
    setBusy(true)
    try { await updateDoc(doc(db, 'services', item.id), { active: !item.active, updatedAt: serverTimestamp() }); await load() }
    catch { setNotice('Status layanan gagal diubah.'); setError(true) }
    finally { setBusy(false) }
  }
  function resetForm() { setEditingId(null); setName(''); setUnit('kg'); setPrice(''); setDuration('24'); setWorkflow('Antrean\nPengerjaan\nPemeriksaan\nSiap diambil') }
  function edit(item: Service) { setEditingId(item.id); setName(item.name); setUnit(item.unit); setPrice(String(item.price)); setDuration(String(item.durationHours)); setWorkflow((item.workflowSteps || ['Antrean','Pencucian','Pengeringan & setrika','Siap diambil']).join('\n')); setNotice('Ubah data layanan dan simpan. Pesanan yang sudah dibuat tetap memakai alur lama.'); setError(false) }
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> PENGATURAN OUTLET</div><h1>Layanan & tarif</h1><p>Buat layanan laundry apa pun dengan satuan tarif dan tahap kerja yang dapat disesuaikan.</p><form className="data-form service-form" onSubmit={save}><label>Nama layanan<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Contoh: Cuci sepatu, setrika saja, karpet"/></label><label>Satuan harga<input required maxLength={30} value={unit} onChange={e => setUnit(e.target.value)} placeholder="kg, item, pasang, m², set"/></label><label>Tarif per satuan (Rp)<input required min="0" max="100000000" step="1" type="number" value={price} onChange={e => setPrice(e.target.value)} placeholder="7000"/></label><label>Estimasi (jam)<input required min="0" max="720" step="1" type="number" value={duration} onChange={e => setDuration(e.target.value)}/></label><label className="service-workflow-field">Tahapan pengerjaan, satu tahap per baris<textarea required rows={4} maxLength={500} value={workflow} onChange={e => setWorkflow(e.target.value)} placeholder={'Antrean\nPengerjaan\nPemeriksaan\nSiap diambil'}/><small>Gunakan alur yang cocok untuk layanan ini. Contoh setrika saja, cuci sepatu, reparasi, atau antar-jemput.</small></label><button className="primary-button" disabled={busy}>{editingId ? 'Simpan perubahan layanan' : '＋ Tambah layanan'}</button>{editingId && <button type="button" className="secondary-button" disabled={busy} onClick={resetForm}>Batal edit</button>}</form>{notice && <DataNotice text={notice} error={error}/>}<div className="records-list">{items.map(item => <article className="record-row" key={item.id}><div className="record-main"><strong>{item.name}</strong><span>{money(item.price)} / {item.unit || 'unit'} · estimasi {item.durationHours} jam · {(item.workflowSteps || ['Antrean','Pencucian','Pengeringan & setrika','Siap diambil']).join(' → ')}</span></div><span className={`record-tag ${item.active ? 'good' : 'muted'}`}>{item.active ? 'Aktif' : 'Nonaktif'}</span><button className="secondary-button" disabled={busy} onClick={() => edit(item)}>Edit layanan</button><button className="secondary-button" disabled={busy} onClick={() => void toggle(item)}>{item.active ? 'Nonaktifkan' : 'Aktifkan'}</button></article>)}</div></section>
}

function Customers({ actorName }: { actorName: string }) {
  const [items, setItems] = useState<Customer[]>([])
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [notes, setNotes] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState('Memuat pelanggan…'); const [error, setError] = useState(false)
  async function load() {
    if (!db) return
    try { const result = await getDocs(query(collection(db, 'customers'), orderBy('name'))); setItems(result.docs.map(d => ({ id: d.id, ...d.data() } as Customer))); setNotice(result.empty ? 'Belum ada pelanggan terdaftar.' : ''); setError(false) }
    catch { setNotice('Pelanggan gagal dimuat. Periksa koneksi atau hak akses akun.'); setError(true) }
  }
  useEffect(() => { void load() }, [])
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!db) return
    const cleanName = name.trim(); const cleanPhone = phone.trim(); const cleanNotes = notes.trim()
    if (!cleanName || cleanName.length > 120 || cleanPhone.length > 30 || cleanNotes.length > 500) { setNotice('Periksa kembali nama, nomor telepon, dan catatan pelanggan.'); setError(true); return }
    const previous = editingId ? items.find(item => item.id === editingId) : undefined
    if (previous && previous.name === cleanName && (previous.phone || '') === cleanPhone && (previous.notes || '') === cleanNotes) { setNotice('Tidak ada perubahan untuk disimpan.'); setError(false); return }
    setBusy(true); setNotice('')
    try {
      const customerData = { name: cleanName, phone: cleanPhone, notes: cleanNotes, updatedAt: serverTimestamp() }
      if (editingId && auth?.currentUser) {
        const batch = writeBatch(db)
        batch.update(doc(db, 'customers', editingId), customerData)
        batch.set(doc(collection(db, 'activities')), { actorUid: auth.currentUser.uid, actorName, action: 'customer_updated', customerId: editingId, detail: 'Memperbarui data pelanggan', createdAt: serverTimestamp() })
        await batch.commit()
      } else await addDoc(collection(db, 'customers'), { ...customerData, createdAt: serverTimestamp() })
      setName(''); setPhone(''); setNotes(''); setEditingId(null); await load()
    }
    catch { setNotice('Pelanggan gagal disimpan. Pastikan nama dan nomor telepon valid.'); setError(true) }
    finally { setBusy(false) }
  }
  function beginEdit(item: Customer) { setEditingId(item.id); setName(item.name); setPhone(item.phone || ''); setNotes(item.notes || ''); setNotice(''); setError(false) }
  function cancelEdit() { setEditingId(null); setName(''); setPhone(''); setNotes(''); setNotice('') }
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> DATA OUTLET</div><h1>Pelanggan</h1><p>Simpan kontak pelanggan untuk mempercepat pembuatan dan pencarian pesanan.</p><form className="data-form customer-form" onSubmit={save}><label>Nama pelanggan<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="Nama lengkap"/></label><label>Nomor telepon<input maxLength={30} value={phone} onChange={e => setPhone(e.target.value)} placeholder="08xxxxxxxxxx"/></label><label>Catatan singkat<input maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Opsional"/></label><button className="primary-button" disabled={busy}>{editingId ? 'Simpan perubahan pelanggan' : '＋ Simpan pelanggan'}</button>{editingId && <button type="button" className="secondary-button" disabled={busy} onClick={cancelEdit}>Batal edit</button>}</form>{notice && <DataNotice text={notice} error={error}/>}<div className="records-list">{items.map(item => <article className="record-row" key={item.id}><span className="avatar">{item.name.slice(0, 2).toUpperCase()}</span><div className="record-main"><strong>{item.name}</strong><span>{item.phone || 'Nomor telepon belum diisi'}{item.notes ? ` · ${item.notes}` : ''}</span></div><button className="secondary-button" disabled={busy} onClick={() => beginEdit(item)}>Edit</button></article>)}</div></section>
}

function Orders({ actorName }: { actorName: string }) {
  const [orders, setOrders] = useState<Order[]>([]); const [customers, setCustomers] = useState<Customer[]>([]); const [services, setServices] = useState<Service[]>([])
  const [customerId, setCustomerId] = useState(''); const [serviceId, setServiceId] = useState(''); const [amount, setAmount] = useState('1'); const [notes, setNotes] = useState('')
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null); const [editCustomerId, setEditCustomerId] = useState(''); const [editAmount, setEditAmount] = useState('1'); const [editNotes, setEditNotes] = useState('')
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState('Memuat pesanan…'); const [error, setError] = useState(false)
  async function load() {
    if (!db) return
    try {
      const [orderResult, customerResult, serviceResult] = await Promise.all([getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))), getDocs(query(collection(db, 'customers'), orderBy('name'))), getDocs(query(collection(db, 'services'), orderBy('name')))])
      setOrders(orderResult.docs.map(d => ({ id: d.id, ...d.data() } as Order))); setCustomers(customerResult.docs.map(d => ({ id: d.id, ...d.data() } as Customer))); setServices(serviceResult.docs.map(d => ({ id: d.id, ...d.data() } as Service))); setNotice(orderResult.empty ? 'Belum ada pesanan. Pilih pelanggan dan layanan untuk membuat order.' : ''); setError(false)
    } catch { setNotice('Data pesanan gagal dimuat. Pastikan akun aktif dan indeks Firestore tersedia.'); setError(true) }
  }
  useEffect(() => { void load() }, [])
  const selected = services.find(s => s.id === serviceId && s.active); const quantity = Number(amount); const total = selected && Number.isFinite(quantity) ? Math.round(selected.price * quantity) : 0
  async function create(event: React.FormEvent) {
    event.preventDefault(); if (!db || !auth?.currentUser) return
    const customer = customers.find(c => c.id === customerId); const service = services.find(s => s.id === serviceId)
    if (!customer || !service || !Number.isFinite(quantity) || quantity <= 0 || quantity > 10000 || (['item','pasang'].includes(service.unit.toLowerCase()) && !Number.isInteger(quantity)) || total > 100000000) { setNotice('Pilih pelanggan dan layanan, lalu masukkan jumlah yang valid.'); setError(true); return }
    setBusy(true); setNotice('')
    try {
      const batch = writeBatch(db)
      const orderRef = doc(collection(db, 'orders'))
      const activityRef = doc(collection(db, 'activities'))
      const steps = service.workflowSteps?.length ? service.workflowSteps : ['Antrean','Pencucian','Pengeringan & setrika','Siap diambil']
      batch.set(orderRef, { customerId: customer.id, customerName: customer.name, serviceId: service.id, serviceName: service.name, serviceUnit: service.unit, workflowSteps: steps, ...(service.unit === 'kg' ? { weightKg: quantity } : { quantity }), total, status: steps[0], notes: notes.trim(), paid: false, createdAt: serverTimestamp(), createdBy: auth.currentUser.uid })
      batch.set(activityRef, { actorUid: auth.currentUser.uid, actorName, action: 'order_created', orderId: orderRef.id, customerName: customer.name, detail: `Membuat pesanan ${service.name} · ${money(total)}`, createdAt: serverTimestamp() })
      await batch.commit()
      setAmount('1'); setNotes(''); await load()
    } catch { setNotice('Pesanan gagal disimpan. Pastikan layanan dan akun masih aktif.'); setError(true) }
    finally { setBusy(false) }
  }
  async function changeStatus(order: Order, status: string) {
    if (!db) return
    setBusy(true)
    try {
      if (!auth?.currentUser) throw new Error('Sesi berakhir')
      const batch = writeBatch(db)
      batch.update(doc(db, 'orders', order.id), { status, updatedAt: serverTimestamp() })
      batch.set(doc(collection(db, 'activities')), { actorUid: auth.currentUser.uid, actorName, action: 'status_changed', orderId: order.id, customerName: order.customerName, detail: `Mengubah status menjadi ${statusNames[status] || status}`, createdAt: serverTimestamp() })
      await batch.commit(); await load()
    }
    catch { setNotice('Status pesanan gagal diperbarui.'); setError(true) }
    finally { setBusy(false) }
  }
  async function togglePaid(order: Order) {
    if (!db) return
    setBusy(true)
    try {
      if (!auth?.currentUser) throw new Error('Sesi berakhir')
      const paid = !order.paid
      const batch = writeBatch(db)
      batch.update(doc(db, 'orders', order.id), { paid, ...(paid ? { paidAt: serverTimestamp(), paidBy: auth.currentUser.uid } : { paidAt: deleteField(), paidBy: deleteField() }), updatedAt: serverTimestamp() })
      batch.set(doc(collection(db, 'activities')), { actorUid: auth.currentUser.uid, actorName, action: 'payment_changed', orderId: order.id, customerName: order.customerName, detail: paid ? 'Menandai pembayaran lunas' : 'Mengubah pembayaran menjadi belum lunas', createdAt: serverTimestamp() })
      await batch.commit(); await load()
    }
    catch { setNotice('Status pembayaran gagal diperbarui.'); setError(true) }
    finally { setBusy(false) }
  }
  function beginEditOrder(order: Order) { setEditingOrderId(order.id); setEditCustomerId(order.customerId || customers.find(c => c.name === order.customerName)?.id || ''); setEditAmount(String(order.weightKg ?? order.quantity ?? 1)); setEditNotes(order.notes || ''); setNotice(''); setError(false) }
  function cancelEditOrder() { setEditingOrderId(null); setEditCustomerId(''); setEditAmount('1'); setEditNotes('') }
  async function saveOrderEdit(event: React.FormEvent, order: Order) {
    event.preventDefault(); if (!db || !auth?.currentUser) return
    const customer = customers.find(c => c.id === editCustomerId); const service = services.find(s => s.id === order.serviceId)
    const parsedAmount = Number(editAmount); const unit = service?.unit || (order.weightKg !== undefined ? 'kg' : 'item')
    if (!customer || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 10000 || (['item','pasang'].includes(unit.toLowerCase()) && !Number.isInteger(parsedAmount)) || editNotes.trim().length > 500) { setNotice('Periksa pelanggan, jumlah, dan catatan pesanan.'); setError(true); return }
    const nextTotal = service ? Math.round(service.price * parsedAmount) : order.total
    if (!Number.isSafeInteger(nextTotal) || nextTotal < 0 || nextTotal > 100000000) { setNotice('Total pesanan di luar batas yang diperbolehkan.'); setError(true); return }
    if (customer.id === (order.customerId || customers.find(c => c.name === order.customerName)?.id) && parsedAmount === Number(order.weightKg ?? order.quantity ?? 1) && nextTotal === order.total && editNotes.trim() === (order.notes || '')) { setNotice('Tidak ada perubahan untuk disimpan.'); setError(false); return }
    setBusy(true); setNotice('')
    try {
      const batch = writeBatch(db)
      batch.update(doc(db, 'orders', order.id), { customerId: customer.id, customerName: customer.name, ...(unit === 'kg' ? { weightKg: parsedAmount, quantity: deleteField() } : { quantity: parsedAmount, weightKg: deleteField() }), total: nextTotal, notes: editNotes.trim(), updatedAt: serverTimestamp() })
      batch.set(doc(collection(db, 'activities')), { actorUid: auth.currentUser.uid, actorName, action: 'order_updated', orderId: order.id, customerName: customer.name, detail: 'Memperbarui detail pesanan', createdAt: serverTimestamp() })
      await batch.commit(); cancelEditOrder(); await load()
    } catch { setNotice('Detail pesanan gagal diperbarui. Pastikan hak akses dan aturan Firestore tersedia.'); setError(true) }
    finally { setBusy(false) }
  }
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> OPERASIONAL OUTLET</div><h1>Pesanan</h1><p>Buat order baru dan perbarui tahap pengerjaan laundry.</p><form className="data-form order-form" onSubmit={create}><label>Pelanggan<select required value={customerId} onChange={e => setCustomerId(e.target.value)}><option value="">Pilih pelanggan</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} · {c.phone || 'tanpa nomor'}</option>)}</select></label><label>Layanan<select required value={serviceId} onChange={e => setServiceId(e.target.value)}><option value="">Pilih layanan aktif</option>{services.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.name} · {money(s.price)}/{s.unit}</option>)}</select></label><label>Jumlah ({selected?.unit || 'unit'})<input required min="0.01" max="10000" step={selected?.unit === 'item' || selected?.unit === 'pasang' ? '1' : '0.01'} type="number" value={amount} onChange={e => setAmount(e.target.value)}/></label><label>Catatan<input maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Opsional"/></label><button className="primary-button" disabled={busy || !customers.length || !services.some(s => s.active)}>＋ Buat pesanan · {money(total)}</button></form>{(!customers.length || !services.some(s => s.active)) && <DataNotice text={!services.some(s => s.active) ? 'Owner perlu menambahkan layanan aktif di menu Layanan.' : 'Tambahkan pelanggan terlebih dahulu di menu Pelanggan.'}/ >}{notice && <DataNotice text={notice} error={error}/>}<div className="records-list">{orders.map(order => <article className="order-row" key={order.id}><div className="record-main"><strong>{order.customerName} <span className="order-number">#{order.id.slice(0, 6).toUpperCase()}</span></strong><span>{order.serviceName} · {order.weightKg ?? order.quantity ?? 1} {order.serviceUnit || (order.weightKg !== undefined ? 'kg' : 'item')} · {money(order.total)}</span></div><select aria-label={`Status ${order.customerName}`} className={`status-select status-${order.status}`} disabled={busy} value={order.status} onChange={e => void changeStatus(order, e.target.value)}>{(order.workflowSteps?.length ? order.workflowSteps.map(step => [step, step] as [string,string]) : Object.entries(statusNames)).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><span className={`record-tag ${order.paid ? 'good' : 'muted'}`}>{order.paid ? 'Lunas' : 'Belum lunas'}</span><button className="secondary-button" disabled={busy} onClick={() => void togglePaid(order)}>{order.paid ? 'Batalkan lunas' : 'Tandai lunas'}</button><button className="secondary-button" disabled={busy} onClick={() => beginEditOrder(order)}>Edit detail</button>{editingOrderId === order.id && <form className="data-form order-form" onSubmit={event => void saveOrderEdit(event, order)}><label>Pelanggan<select required value={editCustomerId} onChange={e => setEditCustomerId(e.target.value)}>{customers.map(c => <option key={c.id} value={c.id}>{c.name} · {c.phone || 'tanpa nomor'}</option>)}</select></label><label>Jumlah ({order.serviceUnit || (order.weightKg !== undefined ? 'kg' : 'item')})<input required min="0.01" max="10000" step={order.serviceUnit === 'item' || order.serviceUnit === 'pasang' ? '1' : '0.01'} type="number" value={editAmount} onChange={e => setEditAmount(e.target.value)}/></label><label>Catatan pesanan<input maxLength={500} value={editNotes} onChange={e => setEditNotes(e.target.value)} placeholder="Opsional"/></label><div><strong>Total baru {money(Math.round((services.find(s => s.id === order.serviceId)?.price || 0) * Number(editAmount)))}</strong></div><button className="primary-button" disabled={busy}>Simpan perubahan</button><button type="button" className="secondary-button" disabled={busy} onClick={cancelEditOrder}>Batal edit</button></form>}</article>)}</div></section>
}

function TeamActivity() {
  const [items, setItems] = useState<Activity[]>([])
  const [notice, setNotice] = useState('Memuat aktivitas tim…')
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!db) return
    return onSnapshot(query(collection(db, 'activities'), orderBy('createdAt', 'desc'), limit(100)), result => {
      setItems(result.docs.map(item => ({ id: item.id, ...item.data() } as Activity)))
      setNotice(result.empty ? 'Belum ada aktivitas yang tercatat.' : '')
      setError(false)
    }, () => { setNotice('Aktivitas gagal dimuat. Periksa koneksi atau aturan akses Firestore.'); setError(true) })
  }, [])
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> PEMANTAUAN OUTLET</div><h1>Tim & Aktivitas</h1><p>Catatan realtime tentang siapa mengerjakan apa di outlet.</p><div className="activity-live-note"><span className="live-dot"/> Aktivitas terbaru tersinkron realtime · menampilkan hingga 100 kejadian</div>{notice && <DataNotice text={notice} error={error}/>}<div className="activity-list">{items.map(item => <article className="activity-row" key={item.id}><span className="avatar">{item.actorName.slice(0,2).toUpperCase()}</span><div className="activity-copy"><strong>{item.actorName}</strong><span>{item.detail}</span><small>{item.action === 'expense_created' ? `Pengeluaran · Referensi #${item.expenseId?.slice(0,6).toUpperCase()}` : item.action === 'customer_updated' ? `Pelanggan · Referensi #${item.customerId?.slice(0,6).toUpperCase()}` : `${item.customerName} · Pesanan #${item.orderId?.slice(0,6).toUpperCase()}`}</small></div><time>{item.createdAt ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(item.createdAt.toDate()) : 'Baru saja'}</time></article>)}</div></section>
}

const expenseCategories = ['Gas', 'Listrik', 'Air', 'Deterjen & bahan', 'Perawatan alat', 'Transportasi', 'Lainnya']
function Expenses({ actorName }: { actorName: string }) {
  const [items, setItems] = useState<Expense[]>([])
  const [category, setCategory] = useState(expenseCategories[0])
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('Memuat pengeluaran…')
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!db) return
    return onSnapshot(query(collection(db, 'expenses'), orderBy('createdAt', 'desc'), limit(500)), result => {
      setItems(result.docs.map(item => ({ id: item.id, ...item.data() } as Expense)))
      setNotice(result.empty ? 'Belum ada pengeluaran yang dicatat.' : ''); setError(false)
    }, () => { setNotice('Pengeluaran gagal dimuat. Periksa koneksi atau aturan akses Firestore.'); setError(true) })
  }, [])
  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!db || !auth?.currentUser) return
    const parsed = Number(amount); const cleanDescription = description.trim()
    if (!expenseCategories.includes(category) || !Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 100000000 || !cleanDescription) {
      setNotice('Isi kategori, keterangan, dan jumlah pengeluaran dengan benar.'); setError(true); return
    }
    setBusy(true); setNotice('')
    try {
      const batch = writeBatch(db)
      const expenseRef = doc(collection(db, 'expenses'))
      batch.set(expenseRef, { category, description: cleanDescription, amount: parsed, actorUid: auth.currentUser.uid, actorName, createdAt: serverTimestamp() })
      batch.set(doc(collection(db, 'activities')), { actorUid: auth.currentUser.uid, actorName, action: 'expense_created', expenseId: expenseRef.id, detail: `Mencatat pengeluaran ${category} · ${money(parsed)}`, createdAt: serverTimestamp() })
      await batch.commit()
      setDescription(''); setAmount(''); setNotice('Pengeluaran berhasil dicatat.'); setError(false)
    } catch { setNotice('Pengeluaran gagal disimpan. Pastikan akun aktif dan coba lagi.'); setError(true) }
    finally { setBusy(false) }
  }
  const total = items.reduce((sum, item) => sum + item.amount, 0)
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> KEUANGAN OUTLET</div><h1>Pengeluaran</h1><p>Catat pembelian dan biaya operasional. Setiap catatan menyimpan akun pencatat dan waktu secara otomatis.</p><form className="data-form expense-form" onSubmit={save}><label>Kategori<select value={category} onChange={event => setCategory(event.target.value)}>{expenseCategories.map(item => <option key={item}>{item}</option>)}</select></label><label>Keterangan<input required maxLength={160} value={description} onChange={event => setDescription(event.target.value)} placeholder="Contoh: Isi ulang gas untuk pengering"/></label><label>Jumlah (Rp)<input required min="1" max="100000000" step="1" type="number" value={amount} onChange={event => setAmount(event.target.value)} placeholder="150000"/></label><button className="primary-button" disabled={busy}>＋ Simpan pengeluaran</button></form><div className="activity-live-note"><span className="live-dot"/> Total tercatat {money(total)} · daftar diperbarui realtime</div>{notice && <DataNotice text={notice} error={error}/>}<div className="records-list">{items.map(item => <article className="record-row expense-row" key={item.id}><span className="expense-icon">↘</span><div className="record-main"><strong>{item.category} · {item.description}</strong><span>Dicatat oleh {item.actorName} · {item.createdAt ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(item.createdAt.toDate()) : 'Baru saja'}</span></div><strong className="expense-amount">− {money(item.amount)}</strong></article>)}</div></section>
}

function FinancialReport() {
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [orders, setOrders] = useState<Order[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [notice, setNotice] = useState('Memuat laporan keuangan…')
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!db) return
    const [selectedYear, selectedMonth] = month.split('-').map(Number)
    const start = Timestamp.fromDate(new Date(selectedYear, selectedMonth - 1, 1))
    const end = Timestamp.fromDate(new Date(selectedYear, selectedMonth, 1))
    let paidByDate: Order[] = []; let legacyOrders: Order[] = []
    const refreshOrders = () => {
      const merged = new Map([...paidByDate, ...legacyOrders].map(order => [order.id, order]))
      setOrders([...merged.values()]); setNotice(''); setError(false)
    }
    const stopPaid = onSnapshot(query(collection(db, 'orders'), where('paidAt', '>=', start), where('paidAt', '<', end)), result => {
      paidByDate = result.docs.map(item => ({ id: item.id, ...item.data() } as Order)); refreshOrders()
    }, () => { setNotice('Pembayaran untuk laporan gagal dimuat.'); setError(true) })
    const stopLegacy = onSnapshot(query(collection(db, 'orders'), where('createdAt', '>=', start), where('createdAt', '<', end)), result => {
      legacyOrders = result.docs.map(item => ({ id: item.id, ...item.data() } as Order)).filter(order => order.paid && !order.paidAt); refreshOrders()
    }, () => { setNotice('Data pesanan lama untuk laporan gagal dimuat.'); setError(true) })
    const stopExpenses = onSnapshot(query(collection(db, 'expenses'), where('createdAt', '>=', start), where('createdAt', '<', end)), result => setExpenses(result.docs.map(item => ({ id: item.id, ...item.data() } as Expense))), () => { setNotice('Pengeluaran untuk laporan gagal dimuat.'); setError(true) })
    return () => { stopPaid(); stopLegacy(); stopExpenses() }
  }, [month])
  const [year, monthNumber] = month.split('-').map(Number)
  const start = new Date(year, monthNumber - 1, 1).getTime()
  const end = new Date(year, monthNumber, 1).getTime()
  const paidOrders = orders.filter(order => order.paid && (() => { const time = (order.paidAt || order.createdAt)?.toDate().getTime() || 0; return time >= start && time < end })())
  const monthlyExpenses = expenses.filter(item => { const time = item.createdAt?.toDate().getTime() || 0; return time >= start && time < end })
  const income = paidOrders.reduce((sum, item) => sum + item.total, 0)
  const expenseTotal = monthlyExpenses.reduce((sum, item) => sum + item.amount, 0)
  const difference = income - expenseTotal
  const grouped = monthlyExpenses.reduce<Record<string, number>>((result, item) => { result[item.category] = (result[item.category] || 0) + item.amount; return result }, {})
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> LAPORAN OWNER</div><h1>Laporan keuangan</h1><p>Ringkasan pemasukan dari pembayaran lunas, pengeluaran tercatat, dan selisih untuk periode pilihan.</p><div className="report-toolbar"><label>Bulan laporan<input type="month" value={month} onChange={event => setMonth(event.target.value)}/></label><span className="activity-live-note"><span className="live-dot"/> Data Firestore realtime</span></div>{notice && <DataNotice text={notice} error={error}/>}<section className="finance-grid"><Metric title="Pemasukan" value={money(income)} suffix={`${paidOrders.length} pembayaran`} icon="↗" tone="green" note="Order berstatus lunas"/><Metric title="Pengeluaran" value={money(expenseTotal)} suffix={`${monthlyExpenses.length} catatan`} icon="↘" tone="orange" note="Biaya operasional outlet"/><Metric title="Selisih" value={money(difference)} suffix={difference >= 0 ? 'surplus' : 'defisit'} icon="＝" tone={difference >= 0 ? 'purple' : 'orange'} note="Pemasukan dikurangi pengeluaran"/></section><div className="panel finance-detail"><div className="panel-heading"><div><h2>Rincian pengeluaran</h2><p>Jumlah per kategori pada periode terpilih</p></div></div>{Object.keys(grouped).length ? <div className="records-list">{Object.entries(grouped).sort((a,b) => b[1] - a[1]).map(([label, value]) => <article className="record-row" key={label}><div className="record-main"><strong>{label}</strong><span>{monthlyExpenses.filter(item => item.category === label).length} catatan</span></div><strong>{money(value)}</strong></article>)}</div> : <div className="empty-state"><strong>{notice ? 'Memuat laporan…' : 'Belum ada pengeluaran pada bulan ini'}</strong><span>Catatan baru akan langsung terlihat di laporan.</span></div>}</div><div className="report-footnote">Pemasukan lama tanpa waktu pembayaran memakai tanggal pesanan. Angka ini adalah selisih kas tercatat, belum memperhitungkan biaya yang belum dimasukkan.</div></section>
}

function EmptySection({ page, role }: { page: Page; role: Role }) {
  const descriptions: Record<Page, string> = { Ringkasan: '', Pesanan: 'Buat pesanan dan pantau status cucian outlet.', Pelanggan: 'Simpan kontak dan riwayat transaksi pelanggan.', Pengeluaran: 'Catat biaya operasional harian outlet.', Layanan: 'Atur jenis layanan, tarif, dan estimasi selesai.', Laporan: 'Pantau pemasukan, pengeluaran, dan selisih.', Karyawan: 'Kelola akun kerja dan akses karyawan outlet.', 'Tim & Aktivitas': 'Pantau siapa mengerjakan apa di outlet.' }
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
      const loaded = result.docs.map(item => ({ id: item.id, displayName: item.data().displayName || 'Karyawan', email: item.data().email || '', active: item.data().active === true, role: item.data().role }))
      setStaff(loaded)
      setMessage(loaded.some(person => person.role === 'employee') ? '' : 'Belum ada akun karyawan yang mengajukan akses.')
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
  const employees = staff.filter(person => person.email && person.role === 'employee')
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot"/> AKSES OUTLET</div><h1>Persetujuan karyawan</h1><p>Akun Google baru harus disetujui sebelum dapat melihat data outlet.</p><div className="staff-card">{message && <div className="staff-message">{message}</div>}{employees.map(person => <article className="staff-row" key={person.id}><span className="avatar">{person.displayName.slice(0,2).toUpperCase()}</span><div className="staff-identity"><strong>{person.displayName}</strong><small>{person.email}</small></div><span className={`staff-status ${person.active ? 'approved' : 'pending'}`}>{person.active ? 'Disetujui' : 'Menunggu'}</span>{person.role !== 'owner' && <button className="secondary-button" disabled={busyId === person.id} onClick={() => void setApproval(person.id, !person.active)}>{person.active ? 'Nonaktifkan' : 'Setujui'}</button>}</article>)}</div></section>
}

export default App
