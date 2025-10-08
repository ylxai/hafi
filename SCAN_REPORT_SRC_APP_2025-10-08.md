# Laporan Pemindaian Penuh Direktori `src/app`

**Tanggal Analisis:** 8 Oktober 2025

Laporan ini merangkum temuan dari analisis mendalam pada direktori `src/app`, termasuk hasil linting dan tinjauan kode manual, dengan fokus pada keamanan, kualitas kode, dan struktur.

---

### 🔴 Kategori: Kritis (Keamanan API)

Masalah ini harus menjadi prioritas utama karena mengekspos fungsionalitas admin ke publik.

**1. Endpoint Admin Tanpa Otorisasi yang Memadai**
- **Masalah:** Sejumlah besar *endpoint* di bawah direktori `src/app/api/admin/` tidak memiliki atau tidak secara konsisten menerapkan pemeriksaan hak akses (otorisasi). Banyak di antaranya dapat diakses secara publik tanpa memerlukan token otentikasi admin.
- **Dampak:** **Sangat Kritis.** Data sensitif dapat bocor, dan fungsi administratif (seperti mengarsipkan event) dapat dieksekusi oleh siapa saja yang mengetahui URL-nya.
- **Contoh Endpoint Bermasalah:**
  - `api/admin/stats/route.ts`
  - `api/admin/events/[id]/archive/route.ts`
- **Rekomendasi Segera:**
  1.  Buat sebuah fungsi *middleware* atau *helper* terpusat (misalnya, `withAdminAuth`) yang bertugas memverifikasi token JWT dari *header* `Authorization` dan memastikan pengguna memiliki peran `admin`.
  2.  Terapkan *middleware* ini pada **semua** *handler* rute API di bawah `src/app/api/admin/` untuk memblokir akses tidak sah.

---

### 🟡 Kategori: Kualitas Kode & Praktik Terbaik (Risiko Sedang)

Masalah ini mempengaruhi kebersihan, keterbacaan, dan kemudahan pemeliharaan kode.

**1. Kode Tidak Terpakai (`Unused Variables/Imports`)**
- **Masalah:** Linter menemukan banyak sekali variabel, fungsi, dan komponen yang diimpor tetapi tidak pernah digunakan. Ini terjadi di hampir semua file, baik di komponen UI maupun di rute API.
- **Dampak:** Kode menjadi "kotor", membingungkan, dan lebih sulit untuk dinavigasi.
- **Contoh:**
  - `src/app/page.tsx`: Mengimpor `PricingSection` yang tidak digunakan.
  - `src/app/api/health/route.ts`: Mengimpor `NextResponse` yang tidak digunakan.
- **Rekomendasi:** Lakukan pembersihan dengan menghapus semua impor dan deklarasi yang tidak perlu. Ini adalah perbaikan yang aman dan berdampak langsung pada kualitas kode.

**2. Penggunaan Tipe `any` yang Luas di API**
- **Masalah:** Hampir semua *handler* rute API menggunakan tipe `any`, yang menghilangkan keamanan tipe dari TypeScript.
- **Dampak:** Meningkatkan risiko bug dan menyulitkan pemeliharaan jangka panjang.
- **Rekomendasi:** Definisikan `interface` atau `type` untuk *request body* dan data respons, lalu gunakan tipe tersebut untuk menggantikan `any`.

**3. Optimasi Frontend (Gambar & Font)**
- **Masalah:**
  - Penggunaan tag `<img>` standar di `src/app/admin/page-desktop.tsx` daripada komponen `<Image>` dari Next.js.
  - Cara memuat *custom font* di `src/app/layout.tsx` tidak sesuai dengan praktik terbaik Next.js App Router.
- **Dampak:** Performa frontend kurang optimal (waktu muat lebih lama, potensi *layout shift*).
- **Rekomendasi:**
  - Ganti semua tag `<img>` dengan komponen `<Image>`.
  - Gunakan utilitas `next/font` untuk memuat font secara global dan efisien di `layout.tsx`.

---

### ✅ Hal-hal yang Sudah Baik

- **Struktur Halaman Admin:** Pemecahan UI admin menjadi banyak komponen kecil di `src/app/admin/page.tsx` adalah praktik yang sangat baik.
- **Pengambilan Data di Halaman Utama:** Penggunaan `fetch` dengan `revalidate` di `src/app/page.tsx` menunjukkan implementasi SSR dan caching yang solid.

### Prioritas Perbaikan

1.  **Keamanan API:** Amankan semua endpoint di `src/app/api/admin/` dengan otorisasi yang ketat. **Ini adalah prioritas tertinggi.**
2.  **Pembersihan Kode:** Hapus semua variabel dan impor yang tidak terpakai yang dilaporkan oleh linter.
3.  **Perbaikan Tipe:** Mulai ganti penggunaan `any` di rute API dengan tipe yang lebih spesifik.
4.  **Optimasi Frontend:** Perbaiki cara memuat gambar dan font.
