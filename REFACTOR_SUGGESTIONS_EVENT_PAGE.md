# Rekomendasi Refactor untuk `src/app/event/[id]/page.tsx`

Dokumen ini berisi saran konkret untuk membuat komponen `EventPage` lebih terstruktur, mudah dibaca, dan efisien, berdasarkan analisis kode sebelumnya.

---

### 1. Hilangkan `as any` dengan Mendefinisikan Tipe Data

Ini adalah langkah paling penting untuk meningkatkan keterbacaan dan keamanan kode. Dengan tipe yang jelas, Anda bisa langsung tahu data apa yang tersedia dan mendapatkan *autocomplete* dari editor.

**Masalah Saat Ini:**
Kode saat ini mematikan pemeriksaan tipe TypeScript, yang berisiko menimbulkan error saat runtime.
```typescript
const { event, photos, messages, ... } = useEventData(id) as any;
```

**Solusi yang Disarankan:**
Definisikan `interface` atau `type` untuk data yang dikembalikan oleh *hooks*.

**Contoh Implementasi:**

1.  **Buat file tipe terpusat (misal: `src/types/event.ts`):**
    ```typescript
    // src/types/event.ts
    export interface EventData {
      id: string;
      name: string;
      event_date: string;
      access_code: string;
      // ...properti event lainnya
    }

    export interface PhotoData {
      id: string;
      url: string;
      album_name: string;
      // ...properti foto lainnya
    }
    ```

2.  **Gunakan tipe tersebut di dalam *custom hook* Anda:**
    ```typescript
    // Di dalam hook useEventData.ts
    import { EventData, PhotoData } from '@/types/event';

    export function useEventData(id: string) {
      // ...logika fetching data

      // Pastikan data yang dikembalikan sesuai dengan tipe
      return {
        event: data.event as EventData | null,
        photos: data.photos as PhotoData[],
        // ...
      };
    }
    ```

3.  **Gunakan di komponen `EventPage` tanpa `as any`:**
    ```typescript
    // Di dalam EventPage
    // Sekarang tidak perlu 'as any' dan Anda akan mendapatkan autocomplete!
    const { event, photos, messages, ... } = useEventData(id);
    ```

---

### 2. Gunakan `useCallback` untuk Efisiensi Render

`useCallback` mencegah pembuatan fungsi baru pada setiap render, sehingga komponen anak yang menerima fungsi ini sebagai *props* tidak ikut dirender ulang secara tidak perlu.

**Masalah Saat Ini:**
Fungsi `handleLikePhoto` dibuat ulang setiap kali `EventPage` dirender.
```typescript
const handleLikePhoto = (photoId: string) => {
  likePhotoMutation.mutate(photoId);
};
```

**Solusi yang Disarankan:**
Bungkus fungsi *handler* dengan `useCallback` dan sertakan dependensinya.

**Contoh Implementasi:**
```typescript
import { useCallback } from 'react';

// ...

const handleLikePhoto = useCallback((photoId: string) => {
  likePhotoMutation.mutate(photoId);
}, [likePhotoMutation]); // Fungsi ini hanya akan dibuat ulang jika `likePhotoMutation` berubah

// ...
<PhotoLightbox
  // ...
  onLike={handleLikePhoto} // Meneruskan fungsi dengan referensi yang stabil
/>
```
*Lakukan ini untuk semua fungsi handler (`handlePhotoClick`, `handleShare`, dll.) yang diteruskan sebagai props.*

---

### 3. Buat Struktur Tab Lebih Deklaratif (Declarative UI)

Menggunakan array konfigurasi untuk mengelola UI yang berulang (seperti tab) membuat kode lebih bersih, lebih mudah dibaca, dan lebih mudah dimodifikasi.

**Masalah Saat Ini:**
Logika untuk `TabsList` dan `TabsContent` ditulis secara terpisah dan berulang, sehingga sulit untuk dikelola.

**Solusi yang Disarankan:**
Gunakan satu array untuk mendefinisikan semua properti dan konten tab.

**Contoh Implementasi:**
```jsx
const TABS_CONFIG = [
  {
    value: "Official",
    content: (
      <PhotoTab albumName="Official" eventId={id} photos={photos} isLoading={photosLoading} onPhotoClick={handlePhotoClick} needsAccessCode={needsAccessCode} />
    ),
  },
  {
    value: "Tamu",
    content: (
      <PhotoTab albumName="Tamu" eventId={id} photos={photos} isLoading={photosLoading} onPhotoClick={handlePhotoClick} needsAccessCode={needsAccessCode} />
    ),
  },
  {
    value: "Bridesmaid",
    content: (
      <PhotoTab albumName="Bridesmaid" eventId={id} photos={photos} isLoading={photosLoading} onPhotoClick={handlePhotoClick} needsAccessCode={needsAccessCode} />
    ),
  },
  {
    value: "Guestbook",
    content: (
      <GuestbookSection messages={messages} isLoading={messagesLoading} addMessageMutation={addMessageMutation} onLikeMessage={handleLikeMessage} onAddReaction={handleAddReaction} />
    ),
  },
];

// ... di dalam JSX

<Tabs value={selectedAlbum} onValueChange={setSelectedAlbum}>
  <TabsList>
    {TABS_CONFIG.map((tab) => (
      <TabsTrigger key={tab.value} value={tab.value}>
        {tab.value}
      </TabsTrigger>
    ))}
  </TabsList>

  {TABS_CONFIG.map((tab) => (
    <TabsContent key={tab.value} value={tab.value}>
      {tab.content}
    </TabsContent>
  ))}
</Tabs>
```
Dengan pendekatan ini, untuk menambah atau mengubah tab, Anda hanya perlu memodifikasi array `TABS_CONFIG`.
