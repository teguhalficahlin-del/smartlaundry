import { useState } from 'react'

type Page = 'Ringkasan' | 'Pesanan' | 'Pelanggan' | 'Layanan' | 'Laporan'

const navigation: { label: Page; icon: string }[] = [
  { label: 'Ringkasan', icon: '▦' },
  { label: 'Pesanan', icon: '◷' },
  { label: 'Pelanggan', icon: '♙' },
  { label: 'Layanan', icon: '▤' },
  { label: 'Laporan', icon: '▥' },
]

function App() {
  const [page, setPage] = useState<Page>('Ringkasan')
  const today = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date())

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#ringkasan" onClick={() => setPage('Ringkasan')}>
          <span className="brand-mark">s<span>✳</span></span>
          <span className="brand-copy"><strong>smartlaundry</strong><small>OPERASIONAL OUTLET</small></span>
        </a>

        <div className="outlet-card">
          <div className="outlet-icon">SL</div>
          <div className="outlet-copy"><span>Outlet aktif</span><strong>Laundry Utama</strong></div>
          <span className="chevron">⌄</span>
        </div>

        <div className="nav-label">MENU UTAMA</div>
        <nav className="navigation" aria-label="Navigasi utama">
          {navigation.map((item) => (
            <button
              className={`nav-item ${page === item.label ? 'active' : ''}`}
              key={item.label}
              onClick={() => setPage(item.label)}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
              {item.label === 'Pesanan' && <span className="nav-count">0</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-bubble">?</div>
            <strong>Butuh bantuan?</strong>
            <span>Panduan penggunaan SmartLaundry</span>
            <span className="help-soon">Panduan segera hadir</span>
          </div>
          <button className="profile-button">
            <span className="avatar">OW</span>
            <span className="profile-copy"><strong>Owner</strong><small>Administrator</small></span>
            <span className="more">···</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{page}</strong></div>
          <div className="top-actions">
            <div className="today-pill"><span className="calendar-icon">▦</span> {today}</div>
            <button className="icon-button" aria-label="Notifikasi">♧<i /></button>
          </div>
        </header>

        <div className="content">
          {page === 'Ringkasan' ? <Dashboard onNewOrder={() => setPage('Pesanan')} onServices={() => setPage('Layanan')} /> : <EmptySection page={page} />}
        </div>
      </main>
    </div>
  )
}

function Dashboard({ onNewOrder, onServices }: { onNewOrder: () => void; onServices: () => void }) {
  return (
    <>
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> DASHBOARD OUTLET</div>
          <h1>Selamat pagi, Owner <span className="wave">✳</span></h1>
          <p>Ini ringkasan operasional laundry Anda hari ini.</p>
        </div>
        <button className="primary-button" onClick={onNewOrder}><span>＋</span> Buat pesanan</button>
      </section>

      <section className="metrics-grid" aria-label="Ringkasan operasional">
        <Metric title="Pesanan hari ini" value="0" suffix="pesanan" icon="◷" tone="blue" note="Belum ada pesanan masuk" />
        <Metric title="Sedang diproses" value="0" suffix="pesanan" icon="◌" tone="orange" note="Siap dipantau di sini" />
        <Metric title="Siap diambil" value="0" suffix="pesanan" icon="✓" tone="green" note="Pelanggan menunggu" />
        <Metric title="Pendapatan hari ini" value="Rp 0" suffix="" icon="↗" tone="purple" note="Dari transaksi tercatat" />
      </section>

      <section className="work-grid">
        <div className="panel orders-panel">
          <div className="panel-heading">
            <div><h2>Pesanan terbaru</h2><p>Aktivitas order di outlet Anda</p></div>
            <button className="text-button" onClick={onNewOrder}>Lihat pesanan <span>→</span></button>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>PELANGGAN</th><th>LAYANAN</th><th>TANGGAL SELESAI</th><th>STATUS</th><th>TOTAL</th></tr></thead>
            </table>
            <div className="empty-state">
              <div className="empty-illustration"><span>▤</span><i>✦</i></div>
              <strong>Belum ada pesanan hari ini</strong>
              <span>Pesanan yang dibuat kasir akan tampil di sini.</span>
              <button className="secondary-button" onClick={onNewOrder}>＋ Buat pesanan pertama</button>
            </div>
          </div>
        </div>

        <div className="panel workflow-panel">
          <div className="panel-heading"><div><h2>Alur cucian</h2><p>Status pesanan saat ini</p></div><button className="more-button" aria-label="Opsi alur">···</button></div>
          <div className="workflow-list">
            <Workflow label="Antrean" value="0" color="blue" icon="◷" />
            <Workflow label="Pencucian" value="0" color="orange" icon="◌" />
            <Workflow label="Pengeringan & setrika" value="0" color="purple" icon="⌁" />
            <Workflow label="Siap diambil" value="0" color="green" icon="✓" />
          </div>
          <div className="workflow-foot"><span className="live-dot" /> Data akan mengikuti pesanan outlet</div>
        </div>
      </section>

      <div className="setup-note"><span>i</span><div><strong>Langkah awal</strong><p>Daftarkan layanan dan tarif outlet sebelum menerima pesanan pertama.</p></div><button onClick={onServices}>Atur layanan <span>→</span></button></div>
      <footer className="page-footer"><span>SmartLaundry <b>·</b> Operasional outlet</span><span>Versi awal <b>·</b> Project Firebase terhubung setelah konfigurasi lokal</span></footer>
    </>
  )
}

function Metric({ title, value, suffix, icon, tone, note }: { title: string; value: string; suffix: string; icon: string; tone: string; note: string }) {
  return <article className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><span className="metric-title">{title}</span><div className="metric-value">{value} <small>{suffix}</small></div><div className="metric-note"><span className={`mini-dot ${tone}`} />{note}</div></article>
}

function Workflow({ label, value, color, icon }: { label: string; value: string; color: string; icon: string }) {
  return <div className="workflow-row"><span className={`workflow-icon ${color}`}>{icon}</span><span className="workflow-label">{label}</span><div className="workflow-track"><i className={color} /></div><strong>{value}</strong></div>
}

function EmptySection({ page }: { page: Page }) {
  const descriptions: Record<Page, string> = {
    Ringkasan: '',
    Pesanan: 'Buat dan pantau status cucian dari satu tempat.',
    Pelanggan: 'Simpan kontak dan riwayat transaksi pelanggan.',
    Layanan: 'Atur layanan kiloan, satuan, harga, dan durasi.',
    Laporan: 'Pantau pendapatan, pembayaran, dan pengeluaran outlet.',
  }
  return <section className="section-placeholder"><div className="eyebrow"><span className="eyebrow-dot" /> MODUL SMARTLAUNDRY</div><h1>{page}</h1><p>{descriptions[page]}</p><div className="placeholder-card"><span className="placeholder-icon">✳</span><strong>Modul {page.toLowerCase()} sedang disiapkan</strong><span>Struktur aplikasi sudah siap. Modul ini akan dihubungkan ke Firebase setelah layanan database dan autentikasi dikonfigurasi.</span></div></section>
}

export default App
