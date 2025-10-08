# Laporan Hasil Linting Proyek

**Tanggal Analisis:** 8 Oktober 2025

Laporan ini merangkum temuan dari eksekusi `pnpm run lint`. Ditemukan ratusan error dan warning yang tersebar di seluruh proyek. Laporan ini mengkategorikan masalah-masalah tersebut berdasarkan jenis dan tingkat keparahannya untuk mempermudah proses perbaikan.

---

### Kategori 1: Penggunaan Tipe `any` (Sangat Kritis)

**Aturan:** `@typescript-eslint/no-explicit-any`

- **Masalah:** Ini adalah masalah yang paling dominan di seluruh codebase. Penggunaan tipe `any` secara eksplisit menghilangkan jaminan keamanan tipe yang menjadi keunggulan utama TypeScript.
- **Dampak:** **Sangat Tinggi.** Ini adalah sumber utama potensi bug, membuat refactoring menjadi berisiko, dan menyulitkan pemahaman alur data dalam aplikasi. Setiap `any` adalah "lubang" dalam sistem tipe Anda.
- **Contoh Lokasi:**
  - `src/lib/socketio-server.ts`
  - `src/lib/database.ts`
  - `src/hooks/use-socketio-realtime.ts`
  - Hampir di setiap file di dalam `src/lib` dan `src/hooks`.
- **Rekomendasi:**
  1.  Prioritaskan untuk mengganti `any` dengan tipe yang lebih spesifik. Buat `interface` atau `type` untuk objek yang kompleks.
  2.  Jika tipe benar-benar tidak diketahui, gunakan `unknown` daripada `any` dan lakukan pemeriksaan tipe sebelum menggunakannya. Ini adalah alternatif yang lebih aman.

---

### Kategori 2: Pelanggaran Aturan React Hooks (Kritis)

**Aturan:** `react-hooks/exhaustive-deps`, `react-hooks/rules-of-hooks`

- **Masalah:**
  1.  **Dependensi Tidak Lengkap (`exhaustive-deps`):** Banyak `useEffect`, `useCallback`, dan `useMemo` yang tidak menyertakan semua nilai dari *scope* luar yang mereka gunakan dalam *dependency array*.
  2.  **Pemanggilan Bersyarat (`rules-of-hooks`):** Ditemukan pemanggilan `useState` di dalam blok `if` pada file `src/components/ui/whatsapp-contact-modal.tsx` dan pemanggilan *custom hooks* di `src/lib/realtime-provider.ts`.
- **Dampak:** **Tinggi.** Pelanggaran ini dapat menyebabkan bug yang sangat sulit dilacak, seperti:
  - Data yang tidak sinkron antara state dan UI (*stale state*).
  - Fungsi yang menggunakan nilai state lama.
  - Render yang tidak konsisten dan error "Rendered more hooks than during the previous render".
- **Rekomendasi:**
  1.  **Selalu patuhi saran dari `exhaustive-deps`.** Tambahkan semua dependensi yang diminta oleh linter. Jika ini menyebabkan loop render, maka struktur kode Anda perlu di-refactor (misalnya dengan `useCallback` untuk fungsi).
  2.  **Pindahkan semua pemanggilan Hooks ke level atas (top level) dari komponen Anda.** Jangan pernah memanggil Hooks di dalam loop, kondisi, atau fungsi bersarang.

---

### Kategori 3: Variabel & Impor Tidak Digunakan (Sedang)

**Aturan:** `@typescript-eslint/no-unused-vars`

- **Masalah:** Sejumlah besar variabel, fungsi, dan komponen diimpor atau didefinisikan tetapi tidak pernah dipakai.
- **Dampak:** **Sedang.** Ini tidak merusak fungsionalitas, tetapi membuat kode menjadi "berisik" dan sulit dibaca. Ini juga bisa sedikit meningkatkan ukuran *bundle* akhir.
- **Contoh Lokasi:** Sangat banyak, tersebar di hampir semua file komponen dan *hooks*.
- **Rekomendasi:** Hapus semua impor dan variabel yang tidak digunakan. Ini adalah perbaikan yang paling mudah dan aman untuk dilakukan dan akan langsung meningkatkan kebersihan kode.

---

### Kategori 4: Kinerja & Aksesibilitas Gambar (Sedang)

**Aturan:** `@next/next/no-img-element`, `jsx-a11y/alt-text`

- **Masalah:** Banyak penggunaan tag `<img>` standar, dan beberapa di antaranya tidak memiliki atribut `alt`.
- **Dampak:** **Sedang.**
  - **Kinerja:** Menggunakan `<img>` standar berarti Anda kehilangan semua fitur optimasi otomatis dari Next.js (kompresi, format WebP, *lazy loading*), yang menyebabkan waktu muat halaman lebih lambat.
  - **Aksesibilitas:** Tanpa `alt` text, pengguna dengan gangguan penglihatan yang menggunakan pembaca layar tidak akan tahu konten gambar tersebut.
- **Contoh Lokasi:** `src/components/admin/modern-dashboard-sections.tsx`, `src/components/gallery-section.tsx`, `src/components/hero-slideshow.tsx`.
- **Rekomendasi:**
  1.  Ganti semua tag `<img>` dengan komponen `<Image>` dari `next/image`.
  2.  Pastikan semua komponen `<Image>` (dan `<img>`) memiliki `alt` prop. Jika gambar hanya dekoratif, gunakan `alt=""`.

---

### Kesimpulan & Langkah Selanjutnya

Jumlah temuan linter sangat banyak, yang mengindikasikan adanya "utang teknis" yang signifikan. Memperbaiki semua ini akan membutuhkan usaha, tetapi akan sangat meningkatkan stabilitas, keamanan, dan kemudahan pemeliharaan proyek Anda.

**Prioritas Perbaikan yang Disarankan:**

1.  **Perbaiki Aturan Hooks:** Fokus pada `react-hooks/exhaustive-deps` dan `react-hooks/rules-of-hooks` terlebih dahulu, karena ini paling mungkin menyebabkan bug fungsional.
2.  **Hapus Kode yang Tidak Digunakan:** Lakukan pembersihan cepat dengan menghapus semua `no-unused-vars`. Ini adalah kemenangan mudah.
3.  **Mulai Ganti `any`:** Secara bertahap, mulailah mengganti tipe `any` dengan tipe yang lebih spesifik, dimulai dari file-file yang paling kritis (seperti di `src/lib`).
4.  **Optimalkan Gambar:** Ganti `<img>` dengan `<Image>` dari Next.js.
