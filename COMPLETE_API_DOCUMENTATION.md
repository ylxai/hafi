# 📚 HafiPortrait Photography - Complete API Documentation

> **Focus:** Photos Album Only | Production Ready | Full Integration Guide

---

## 🎯 **IMPORTANT CHANGES NEEDED**

**CRITICAL:** Kode masih menggunakan multiple albums. Perlu update untuk hanya "Photos":

### **Current Issues Found:**
- ❌ Line 47: `albumName = formData.get('albumName') as string || 'Tamu';` 
- ❌ Line 71: `if (!['Photos', 'Official', 'Tamu', 'Bridesmaid'].includes(albumName))`
- ❌ Line 37: `const albumName = formData.get('albumName') as string || 'Tamu';`
- ❌ Line 82: `if (!['Photos', 'Official', 'Tamu', 'Bridesmaid'].includes(albumName))`

**Need to update both files to:**
```typescript
const albumName = formData.get('albumName') as string || 'Photos';
if (albumName !== 'Photos') {
  return NextResponse.json({ message: 'Only Photos album is supported' }, { status: 400 });
}
```

---

## 📋 **ENDPOINTS**

### **1. Single Upload**
```
POST https://hafiportrait.photography/api/events/{eventId}/photos
```

### **2. Batch Upload**
```
POST https://hafiportrait.photography/api/events/{eventId}/photos/batch
```

### **3. Get Event Photos**
```
GET https://hafiportrait.photography/api/events/{eventId}/photos
```

### **4. Get Events List**
```
GET https://hafiportrait.photography/api/events
```

---

## 🔐 **AUTHENTICATION**

### **JWT Authentication System**
- ✅ **JWT Implementation:** Full JWT system available
- ✅ **Environment:** `JWT_SECRET` configured
- ✅ **Functions:** `generateToken()`, `verifyToken()`, `authenticateUser()`
- ❌ **API Protection:** Endpoints are currently **NOT protected**

### **Authentication Details:**
```typescript
// From src/lib/auth.ts
interface AuthSession {
  userId: number;
  username: string;
  sessionId: string;
  expiresAt: Date;
}

// Generate JWT token
export function generateToken(payload: { userId: number; username: string }): string
// Verify JWT token  
export function verifyToken(token: string): { userId: number; username: string } | null
```

### **Question:** Apakah perlu menambahkan JWT authentication ke API endpoints?

---

## 📤 **REQUEST FORMATS**

### **Single Upload Request**
```bash
curl -X POST \
  -F "uploaderName=Photographer Name" \
  -F "albumName=Photos" \
  -F "file=@photo.jpg" \
  "https://hafiportrait.photography/api/events/{eventId}/photos"
```

### **Batch Upload Request**
```bash
curl -X POST \
  -F "uploaderName=Photographer Name" \
  -F "albumName=Photos" \
  -F "file0=@photo1.jpg" \
  -F "file1=@photo2.jpg" \
  -F "file2=@photo3.jpg" \
  "https://hafiportrait.photography/api/events/{eventId}/photos/batch"
```

---

## 📥 **RESPONSE FORMATS**

### **Single Upload Response**
```json
{
  "id": "uuid-string",
  "event_id": "event-uuid",
  "filename": "2025-01-10T12-30-45-123Z_photo.jpg",
  "original_name": "photo.jpg",
  "url": "https://photos.hafiportrait.photography/events/{eventId}/Photos/filename.jpg",
  "thumbnail_url": "https://photos.hafiportrait.photography/events/{eventId}/Photos/thumbnails/filename.jpg",
  "uploader_name": "Photographer Name",
  "uploaded_at": "2025-01-10T12:30:45.123Z",
  "album_name": "Photos",
  "likes": 0,
  "storage_provider": "cloudflare-r2",
  "file_size": 512000,
  "original_file_size": 15728640,
  "is_homepage": false,
  "is_slideshow": false,
  "slideshow_active": true,
  "is_archived": false
}
```

### **Batch Upload Response**
```json
{
  "success": true,
  "results": [
    {
      "file": "photo1.jpg",
      "result": {
        "id": "uuid-string",
        "url": "https://photos.hafiportrait.photography/...",
        "thumbnail_url": "https://photos.hafiportrait.photography/...",
        "file_size": 512000,
        "original_file_size": 15728640
      }
    }
  ],
  "errors": [
    {
      "file": "photo2.jpg", 
      "error": "File size must be less than 50MB"
    }
  ],
  "summary": {
    "total": 2,
    "successful": 1,
    "failed": 1,
    "eventId": "event-uuid",
    "albumName": "Photos",
    "uploaderName": "Photographer Name"
  }
}
```

---

## 📁 **FILE HANDLING**

### **Supported Formats**
```typescript
// Allowed MIME types
const allowedTypes = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp',
  'image/heic', 'image/heif', 'image/gif', 'image/bmp'
];

// Allowed extensions
const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'bmp'];
```

### **File Constraints**
- **Max File Size:** 50MB per file
- **Max Batch Size:** 10 files per batch request
- **Timeout:** 30s (single), 60s (batch)
- **RAW Formats:** ❌ Not supported (NEF, CR2, ARW, DNG, RAF)

### **File Validation Process**
1. **MIME Type Check:** Validate against allowed types
2. **Extension Check:** Validate file extension
3. **RAW Detection:** Reject RAW formats with clear message
4. **Size Validation:** Ensure under 50MB limit
5. **Sharp Processing:** Validate processable by Sharp.js

---

## 🖼️ **SHARP.JS PROCESSING**

### **Compression Settings**
```typescript
// ✅ Current implementation - Photos only
const compression = {
  quality: 90,        // Standard quality for Photos album
  maxWidth: 2400      // Optimized for web display
};

// ✅ Simplified from previous multi-album logic:
// - Removed Official vs others logic
// - Single quality setting for all uploads
// - Optimized for web display performance
```

### **Processing Pipeline**
1. **Buffer Reading:** Convert File to Buffer
2. **Format Detection:** Sharp metadata analysis
3. **Auto-Rotation:** EXIF orientation correction
4. **Resizing:** Maintain aspect ratio, max width constraint
5. **Compression:** JPEG quality + progressive encoding
6. **Thumbnail Generation:** 400x300 cropped thumbnail
7. **Output:** Optimized JPEG + thumbnail

### **Actual Sharp Code**
```typescript
// Auto-rotate based on EXIF
if (metadata.orientation) {
  sharpProcessor = sharpProcessor.rotate();
}

// Resize if needed
if (settings.maxWidth && metadata.width && metadata.width > settings.maxWidth) {
  sharpProcessor = sharpProcessor.resize(settings.maxWidth, null, { 
    withoutEnlargement: true,
    fit: 'inside'
  });
}

// JPEG compression
sharpProcessor = sharpProcessor.jpeg({ 
  quality: settings.quality,
  progressive: true,
  mozjpeg: true
});
```

---

## 🗄️ **DATABASE SCHEMA**

### **Events Table**
```sql
-- From API response
{
  "id": "uuid",
  "name": "string",
  "date": "date",
  "status": "string", 
  "access_code": "string",
  "qr_code": "string",
  "shareable_link": "string",
  "is_premium": "boolean"
}
```

### **Photos Table** (Inferred from response)
```sql
CREATE TABLE photos (
  id UUID PRIMARY KEY,
  event_id UUID REFERENCES events(id),
  filename VARCHAR NOT NULL,
  original_name VARCHAR NOT NULL,
  url VARCHAR NOT NULL,
  thumbnail_url VARCHAR,
  uploader_name VARCHAR NOT NULL,
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  album_name VARCHAR DEFAULT 'Photos',
  likes INTEGER DEFAULT 0,
  storage_provider VARCHAR DEFAULT 'cloudflare-r2',
  file_size BIGINT,
  original_file_size BIGINT,
  is_homepage BOOLEAN DEFAULT false,
  is_slideshow BOOLEAN DEFAULT false,
  slideshow_active BOOLEAN DEFAULT true,
  is_archived BOOLEAN DEFAULT false
);
```

---

## ❌ **ERROR HANDLING**

### **HTTP Status Codes**
| Code | Description | Example |
|------|-------------|---------|
| `200` | Success | GET requests successful |
| `201` | Created | Photo uploaded successfully |
| `400` | Bad Request | Invalid file type, missing eventId |
| `500` | Server Error | Sharp processing failed, database error |

### **Error Response Format**
```json
{
  "message": "Error description",
  "details": "Detailed error information"
}
```

### **Common Errors**
```json
// File size error
{
  "message": "File size must be less than 50MB"
}

// Invalid file type
{
  "message": "Invalid file type. Supported: JPEG, PNG, WebP, HEIC, GIF, BMP",
  "details": "File type: application/pdf, Extension: pdf"
}

// RAW format error  
{
  "message": "RAW format not supported. Please convert to JPEG, PNG, or WebP first.",
  "details": "RAW file detected: IMG_1234.NEF. Use photo editing software to export as JPEG/PNG."
}

// Album validation (needs update)
{
  "message": "Only Photos album is supported"
}
```

---

## 🎯 **IMPLEMENTATION STATUS**

### **✅ COMPLETED:**
1. **Album Restriction:** ✅ API endpoints hanya accept "Photos" album
2. **Default Values:** ✅ Default albumName = "Photos" (was "Tamu")  
3. **Compression:** ✅ Single quality setting (90, maxWidth: 2400)
4. **Database:** ✅ Default parameter updated to "Photos"

### **❓ PENDING DECISIONS:**

#### **1. Authentication**
**Current:** JWT system available but endpoints NOT protected  
**Question:** Haruskah API endpoints dilindungi dengan JWT authentication untuk external access?

#### **2. Admin Dashboard Multi-Album Support**
**Found:** Admin components masih support multi-album operations:
- `modern-dashboard-sections.tsx` - Album selector (Official, Tamu, Bridesmaid)
- `photo-bulk-actions.tsx` - Bulk operations untuk existing photos
- `admin/photos/move/route.ts` - Move photos antar albums

**Questions:**
- Haruskah admin bisa manage existing photos dari album lain?
- Atau simplify admin juga jadi Photos-only?
- Migrate existing photos ke "Photos" album?

#### **3. Legacy Data Handling**
**Current:** Production hanya ada album "Photos"
**But:** Code masih support legacy albums untuk admin operations
**Question:** Apakah perlu maintain backward compatibility atau full migration?

---

## 🚨 **YANG MASIH PERLU DIPUTUSKAN:**

### **Prioritas 1: Authentication**
- Apakah external API access perlu JWT protection?
- Atau tetap open untuk external integrations?

### **Prioritas 2: Admin Dashboard**
- Keep multi-album support untuk admin management?
- Atau simplify semua jadi Photos-only?

**Silakan berikan keputusan untuk 2 poin di atas agar implementasi dapat diselesaikan 100%.**