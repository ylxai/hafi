# Laporan Kode Tidak Terpakai (Unused Code)

**Tanggal Analisis:** 8 Oktober 2025

Laporan ini dibuat berdasarkan hasil `bun run lint` dan secara spesifik merangkum semua file yang mengandung variabel, fungsi, atau impor yang dideklarasikan tetapi tidak pernah digunakan (aturan `@typescript-eslint/no-unused-vars`).

**Penting:** Laporan ini tidak menyatakan bahwa *seluruh file* tidak digunakan, melainkan bahwa di dalam file-file ini terdapat "kode mati" yang aman untuk dihapus. Membersihkan kode ini adalah langkah awal yang baik untuk meningkatkan kebersihan dan keterbacaan codebase.

---

### File dengan Kode yang Tidak Digunakan

Berikut adalah daftar file yang teridentifikasi memiliki kode yang tidak terpakai:

#### Direktori `src/components/`

- `admin/alert-dashboard.tsx`
- `admin/auto-status-manager.tsx`
- `admin/backup-status-monitor.tsx`
- `admin/enhanced-notification-center.tsx`
- `admin/event-status-manager.tsx`
- `admin/file-manager.tsx`
- `admin/mobile-bottom-nav.tsx`
- `admin/mobile-data-table.tsx`
- `admin/modern-admin-layout.tsx`
- `admin/modern-dashboard-sections.tsx`
- `admin/monitoring-dashboard.tsx`
- `admin/notification-manager.tsx`
- `admin/package-reorder-helper.tsx`
- `admin/performance-monitor.tsx`
- `admin/photo-bulk-actions.tsx`
- `admin/photo-selector.tsx`
- `admin/pricing-packages-manager.tsx`
- `admin/quick-action-buttons.tsx`
- `admin/real-time-monitor.tsx`
- `admin/realtime-provider-switcher.tsx`
- `admin/session-monitoring-dashboard.tsx`
- `admin/slideshow-panel.tsx`
- `admin/smart-notification-manager.tsx`
- `admin/socketio-integration-test.tsx`
- `admin/system-monitor.tsx`
- `admin/websocket-connection-test.tsx`
- `contact-section.tsx`
- `desktop-header.tsx`
- `error/AdminErrorBoundary.tsx`
- `error/GuestbookErrorBoundary.tsx`
- `error/PhotoErrorBoundary.tsx`
- `error/UploadErrorBoundary.tsx`
- `event/GuestbookSection.tsx`
- `event/PhotoGallery.tsx`
- `event/PhotoUploadForm.tsx`
- `events-section.tsx`
- `gallery-section.tsx`
- `hero-section.tsx`
- `hero-slideshow.tsx`
- `logo.tsx`
- `mobile-header.tsx`
- `modern-header.tsx`
- `photo-lightbox.tsx`
- `pricing-section-dynamic.tsx`
- `pricing-section.tsx`
- `reactbits/animations/SplashCursor.tsx`
- `reactbits/backgrounds/Aurora.tsx`
- `reactbits/backgrounds/Particles.tsx`
- `ui/color-palette-switcher.tsx`
- `ui/enhanced-lightbox.tsx`
- `ui/enhanced-notification-bell.tsx`
- `ui/notification-bell.tsx`
- `ui/notification-center.tsx`
- `ui/optimized-image.tsx`
- `ui/qr-code-display.tsx`
- `ui/simple-lightbox.tsx`
- `ui/whatsapp-contact-modal.tsx`

#### Direktori `src/hooks/`

- `use-auth.ts`
- `use-event-actions.ts`
- `use-event-data.ts`
- `use-mobile-error-handler.ts`
- `use-socketio-realtime.ts`
- `use-status-notifications.ts`
- `use-toast.ts`

#### Direktori `src/lib/`

- `alert-manager.ts`
- `auth.ts`
- `cloudflare-r2-storage.js`
- `database-optimized.ts`
- `database.ts`
- `dslr-config-manager.js`
- `dslr-notification-integration.js`
- `enhanced-polling-config.ts`
- `event-storage-manager.js`
- `fallback-compression.js`
- `google-drive-storage.js`
- `health-monitor.ts`
- `image-optimizer-server.ts`
- `production-websocket-config.ts`
- `queryClient.ts`
- `smart-storage-manager.js`
- `socketio-client.ts`
- `socketio-server.ts`
- `storage-adapter.ts`
- `watermark-processor.js`
- `websocket-client.ts`
- `websocket-server.ts`
- `zip-generator.ts`

#### Direktori `src/middleware/`

- `event-access-control.ts`

---

### Rekomendasi

Sangat disarankan untuk memeriksa file-file ini satu per satu dan menghapus impor atau variabel yang tidak diperlukan. Tindakan ini akan secara signifikan meningkatkan kebersihan dan keterbacaan kode Anda tanpa mempengaruhi fungsionalitas.
