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
// Current implementation (needs update for Photos only)
const compression = {
  quality: albumName === 'Official' ? 95 : 90,
  maxWidth: albumName === 'Official' ? 3000 : 2400
};

// Should be updated to:
const compression = {
  quality: 90,        // Standard quality for Photos album
  maxWidth: 2400      // Optimized for web display
};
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

## 🔧 **QUESTIONS UNTUK IMPLEMENTASI**

### **1. Album Restriction**
**Current:** Code supports ['Photos', 'Official', 'Tamu', 'Bridesmaid']  
**Wanted:** Only 'Photos'  
**Action needed:** Update both API files to restrict to Photos only?

### **2. Authentication**
**Current:** JWT system available but endpoints not protected  
**Question:** Haruskah API endpoints dilindungi dengan JWT authentication?

### **3. Default Values**
**Current:** Default albumName is 'Tamu'  
**Should be:** Default albumName should be 'Photos'?

### **4. Compression Settings**
**Current:** Different quality for Official vs others  
**Should be:** Single quality setting for Photos album only?

---

**Silakan konfirmasi perubahan yang diperlukan agar saya bisa update kode sesuai requirement Anda.**