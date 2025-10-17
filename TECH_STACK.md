# Rincian Teknologi Proyek HafiPortrait

Dokumen ini merinci framework, platform, dan versi library utama yang digunakan dalam proyek.

**Last Updated:** Januari 2025  
**Package Manager:** Bun 1.2.23 (migrasi dari pnpm)  
**Status:** ✅ Production Ready

---

## Framework & Platform

*   **Framework Utama:** **Next.js** versi **14.2.15**
*   **Lingkungan Runtime:** **Node.js** versi **v22.18.0**
*   **Package Manager:** **Bun** versi **1.2.23**
*   **Process Manager:** **PM2** (development & production)

## Teknologi API & Backend

*   **Database & Auth:** **Supabase**
    *   Library Klien: `@supabase/supabase-js` versi `^2.74.0` (latest stable)
*   **Server Real-time:** **Socket.IO** versi `^4.8.1` (latest stable)
    *   Framework Server: **Express** versi `^5.1.0` (stable)
    *   Port: **3001** (dedicated Socket.IO server)
*   **Penyimpanan File Eksternal:**
    *   **Cloudflare R2** (primary storage, diakses melalui `@aws-sdk/client-s3`)
    *   **Google Drive** (backup storage, diakses melalui `googleapis`)

## Versi Library Frontend Utama

*   **React:** versi `^18.3.1`
*   **TypeScript:** versi `^5.9.2`
*   **Styling:** **Tailwind CSS** versi `^3.4.17`

## Development Tools & Workflow

*   **Linting:** ESLint (⚠️ 807+ errors - dalam proses perbaikan sistematis)
*   **Type Checking:** TypeScript (`strict: false` - migrasi bertahap ke strict mode)
*   **Build:** Bun (build time ~45s vs npm ~2m)
*   **Deployment:** PM2 dengan zero-downtime restart

## Recent Changes

### ✅ Migrasi Bun (Completed)
- Migrasi dari **pnpm** ke **Bun** 1.2.23
- 19 file updated untuk kompatibilitas
- Performa build meningkat signifikan
- PM2 configs updated (dev & production)

### ✅ Dependencies Updated
- Supabase: 2.45.4 → 2.74.0
- Socket.IO: 4.7.x → 4.8.1
- Express: Verified stable (5.1.0, bukan beta)

### ✅ Security Improvements
- Hardcoded credentials dihapus
- Admin passwords → environment variables
- Production-ready authentication system

## Health Monitoring

*   **API Health:** `GET /api/health`
*   **Main App:** http://localhost:3000
*   **Socket.IO:** http://localhost:3001

## Known Issues & Roadmap

### ⚠️ Dalam Progress
1. **ESLint Fixes** - 807+ errors (systematic fix in progress)
2. **TypeScript Strict Mode** - Gradual migration to `strict: true`
3. **Performance Optimization** - Image loading & caching improvements

### 🎯 Next Priorities
1. Systematic ESLint error resolution
2. TypeScript strict mode adoption
3. Production deployment testing
4. Performance benchmarking
