# Laporan Audit Bagian 2: Frontend & API

**Tanggal Audit:** 8 Oktober 2025

Laporan ini mencakup analisis pada halaman utama (`page.tsx`), halaman admin (`admin/page.tsx`), dan semua endpoint di dalam direktori `src/app/api/`.

---

### 🔴 Kategori: Kritis (Risiko Keamanan API)

**Tindakan Segera Diperlukan.** Masalah ini mengekspos data dan fungsionalitas admin ke publik.

#### 1. Endpoint Admin Tanpa Otentikasi
- **Masalah:** Beberapa endpoint API di bawah `/api/admin/` tidak memiliki mekanisme untuk memeriksa apakah permintaan datang dari pengguna yang terotentikasi sebagai admin. Ini adalah kerentanan keamanan yang sangat serius.
- **Dampak:** Siapa pun di internet dapat mengambil (GET) atau bahkan memodifikasi (POST, PUT, DELETE) data admin tanpa perlu login. Contohnya, data statistik dan daftar event dapat diakses secara publik.
- **Endpoint Terdampak (Contoh):**
  - `GET /api/admin/stats`
  - `GET /api/admin/events`
  - Dan beberapa endpoint lainnya yang tidak memiliki middleware otentikasi.
- **Rekomendasi:** **Segera implementasikan middleware otentikasi** pada semua endpoint admin untuk memverifikasi token JWT dan memastikan pengguna memiliki peran 'admin'.

#### 2. Validasi Input yang Tidak Memadai
- **Masalah:** Banyak endpoint (terutama `POST` dan `PUT`) tidak memvalidasi data yang dikirim oleh klien. Endpoint menerima dan mencoba memproses data apa pun yang dikirim.
- **Dampak:** Ini membuka celah untuk berbagai serangan, termasuk kerusakan data (jika data yang salah format disimpan) dan error server tak terduga (500 Internal Server Error) jika data yang tidak valid menyebabkan crash.
- **Rekomendasi:** Gunakan library seperti `zod` untuk mendefinisikan skema yang ketat untuk setiap *request body*. Tolak permintaan apa pun yang tidak sesuai dengan skema sebelum diproses lebih lanjut.

---

### 🟡 Kategori: Risiko Sedang (Praktik & Kualitas Kode)

#### 1. Duplikasi Kode di Seluruh API Routes
- **Masalah:** Logika untuk otentikasi, penanganan CORS, dan pembuatan format respons di-copy-paste di banyak file endpoint.
- **Dampak:** Membuat kode sulit dipelihara. Jika ada perubahan pada logika otentikasi, Anda harus mengubahnya di puluhan file. Ini juga meningkatkan risiko inkonsistensi.
- **Rekomendasi:** Buat fungsi *helper* atau *middleware* terpusat:
  - `withAdminAuth(handler)`: Fungsi tingkat tinggi yang membungkus *handler* API untuk mengurus otentikasi.
  - `createApiResponse(data, status)`: Fungsi untuk standardisasi format respons JSON.

#### 2. Hardcoded URL di Komponen Server
- **Masalah:** Halaman utama (`src/app/page.tsx`) menggunakan URL API yang di-hardcode (`http://127.0.0.1:3000`) untuk pengambilan data di sisi server.
- **Dampak:** Kurang fleksibel dan menyulitkan proses deployment jika port atau domain internal berubah.
- **Rekomendasi:** Gunakan *environment variable* (misalnya, `INTERNAL_API_URL`) untuk menyimpan URL ini.

---

### ✅ Hal-hal yang Sudah Baik

- **Halaman Admin (`admin/page.tsx`):** Strukturnya sangat baik. Penggunaan `react-query` untuk *state management* data server dan pemecahan komponen UI sudah sesuai dengan praktik terbaik modern. Ini membuat UI admin menjadi tangguh dan efisien.

- **Halaman Utama (`page.tsx`):** Implementasi *Server-Side Rendering* (SSR) dengan *caching* (`revalidate`) dan penanganan error yang baik menunjukkan pemahaman yang kuat tentang fitur-fitur Next.js App Router.

### Prioritas Perbaikan

1.  **Fokus Utama:** Amankan semua endpoint di `src/app/api/admin/` dengan menambahkan **pemeriksaan otentikasi yang ketat** di setiap *handler*.
2.  **Langkah Kedua:** Terapkan validasi input menggunakan `zod` pada semua endpoint yang menerima data.
3.  **Langkah Ketiga (Refactor):** Buat *helper* terpusat untuk mengurangi duplikasi kode di API.
