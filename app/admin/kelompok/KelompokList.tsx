"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { confirmDialog } from "@/app/src/components/ConfirmDialog"

interface Item {
  id: number
  nama: string
  keterangan: string | null
  tahun: string | null
  jumlahTim: number
  jumlahKriteria: number
  jumlahMahasiswa: number
}

export default function KelompokList() {
  const router = useRouter()
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [nama, setNama] = useState("")
  const [tahun, setTahun] = useState("")
  const [keterangan, setKeterangan] = useState("")
  const [copyFromId, setCopyFromId] = useState("")
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/kelompok")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setItems(data.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function duplicate(item: Item) {
    setNama(`Salinan ${item.nama}`)
    setTahun(item.tahun ?? "")
    setKeterangan(item.keterangan ? `Disalin dari ${item.nama}` : "")
    setCopyFromId(String(item.id))
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      const res = await fetch("/api/admin/kelompok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama,
          tahun,
          keterangan,
          copyFromId: copyFromId ? Number(copyFromId) : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      router.push(`/admin/kelompok/${data.item.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat penilaian")
      setSaving(false)
    }
  }

  async function remove(item: Item) {
    const confirmed = await confirmDialog({
      title: "Hapus penilaian?",
      message: `Hapus penilaian "${item.nama}" beserta semua kelompok dan nilainya?`,
      confirmText: "Hapus",
      danger: true,
    })
    if (!confirmed) return
    const res = await fetch(`/api/admin/kelompok/${item.id}`, { method: "DELETE" })
    if (res.ok) load()
    else setError("Gagal menghapus penilaian")
  }

  const totalTim = items.reduce((s, i) => s + i.jumlahTim, 0)
  const totalMahasiswa = items.reduce((s, i) => s + i.jumlahMahasiswa, 0)

  return (
    <>
      <div className="kp-head">
        <div>
          <h1 className="kp-title">Penilaian kelompok</h1>
          <p className="kp-sub">
            Bentuk kelompok mahasiswa, tentukan kriteria kelompok dan individu, lalu lihat nilai total
            tiap mahasiswa.
          </p>
        </div>
        <button
          id="btn-new-kelompok"
          type="button"
          className={`kp-btn${showForm ? " ghost" : ""}`}
          aria-expanded={showForm}
          onClick={() => {
            if (!showForm) {
              setNama("")
              setTahun("")
              setKeterangan("")
              setCopyFromId("")
            }
            setShowForm((v) => !v)
          }}
        >
          {showForm ? "Batal" : "Buat penilaian"}
        </button>
      </div>

      {error && <div className="kp-alert err" role="alert">{error}</div>}

      {showForm && (
        <form className="kp-card" onSubmit={create}>
          <h2>Penilaian baru</h2>
          <p className="hint">Kelompok dan kriteria diatur di halaman berikutnya.</p>
          <div className="kp-grid2">
            <div className="kp-field">
              <label className="kp-label" htmlFor="kp-nama">Nama penilaian</label>
              <input id="kp-nama" className="kp-input" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="mis. Proyek Akhir Basis Data" required />
            </div>
            <div className="kp-field">
              <label className="kp-label" htmlFor="kp-tahun">Tahun / semester</label>
              <input id="kp-tahun" className="kp-input" value={tahun} onChange={(e) => setTahun(e.target.value)} placeholder="mis. 2026 Ganjil" />
            </div>
          </div>
          <div className="kp-field">
            <label className="kp-label" htmlFor="kp-ket">Keterangan</label>
            <textarea id="kp-ket" className="kp-textarea" value={keterangan} onChange={(e) => setKeterangan(e.target.value)} />
          </div>
          <div className="kp-field">
            <label className="kp-label" htmlFor="kp-copy">Salin kelompok dari penilaian lain (opsional)</label>
            <select
              id="kp-copy"
              className="kp-select"
              value={copyFromId}
              onChange={(e) => setCopyFromId(e.target.value)}
              aria-describedby="kp-copy-hint"
            >
              <option value="">Tidak menyalin, mulai dengan kelompok kosong</option>
              {items
                .filter((i) => i.jumlahTim > 0)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nama} {i.tahun ? `(${i.tahun})` : ""}, {i.jumlahTim} kelompok, {i.jumlahMahasiswa} mahasiswa
                  </option>
                ))}
            </select>
            <p id="kp-copy-hint" className="hint" style={{ marginTop: 6, marginBottom: 0 }}>
              Semua kelompok dan anggotanya dari penilaian yang dipilih ikut disalin ke penilaian baru ini.
            </p>
          </div>
          <button id="btn-create-kelompok" className="kp-btn" disabled={saving || !nama.trim()}>
            {saving ? "Membuat…" : "Buat dan atur kelompok"}
          </button>
        </form>
      )}

      {!loading && items.length > 0 && (
        <div className="kp-summary">
          <span className="kp-summary-item">
            <span className="kp-summary-val">{items.length}</span>
            penilaian
          </span>
          <span className="kp-summary-item">
            <span className="kp-summary-val">{totalTim}</span>
            kelompok
          </span>
          <span className="kp-summary-item">
            <span className="kp-summary-val">{totalMahasiswa}</span>
            mahasiswa dinilai
          </span>
        </div>
      )}

      {loading ? (
        <p className="kp-empty" aria-live="polite">Memuat penilaian kelompok…</p>
      ) : items.length === 0 ? (
        <p className="kp-empty">
          Belum ada penilaian kelompok. Pilih Buat penilaian untuk membentuk kelompok dan menentukan kriterianya.
        </p>
      ) : (
        <div className="kp-list">
          {items.map((i) => (
            <section key={i.id} className="kp-list-item" aria-labelledby={`kp-item-${i.id}`}>
              <div className="kp-list-main">
                <h2 id={`kp-item-${i.id}`} style={{ margin: 0, font: "inherit" }}>
                  <Link href={`/admin/kelompok/${i.id}`} className="kp-list-name">
                    {i.nama}
                  </Link>
                </h2>
                <div className="kp-list-meta">
                  {i.tahun && <span>{i.tahun}</span>}
                  <span>{i.jumlahTim} kelompok</span>
                  <span>{i.jumlahMahasiswa} mahasiswa</span>
                  {i.jumlahKriteria > 0 ? (
                    <span>{i.jumlahKriteria} kriteria</span>
                  ) : (
                    <span className="kp-pill amber">Belum ada kriteria</span>
                  )}
                </div>
                {i.keterangan && <p className="kp-list-note">{i.keterangan}</p>}
              </div>
              <div className="kp-list-actions">
                {i.jumlahTim > 0 && (
                  <button
                    type="button"
                    className="kp-link"
                    onClick={() => duplicate(i)}
                    title="Buat penilaian baru dengan kelompok yang sama"
                  >
                    Salin kelompok
                  </button>
                )}
                <button type="button" className="kp-link danger" onClick={() => remove(i)}>
                  Hapus
                </button>
                <Link href={`/admin/kelompok/${i.id}`} className="kp-btn sm ghost">
                  Buka
                </Link>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
