import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database';
import { directR2Uploader } from '@/lib/direct-r2-uploader';

// Configure API route for large file uploads
export const runtime = 'nodejs';
export const maxDuration = 60; // 60 seconds timeout for batch uploads
export const dynamic = 'force-dynamic';

interface UploadedPhoto {
  id: string;
  url: string;
  thumbnail_url?: string;
  original_name: string;
  file_size: number;
  storage_tier: string;
  storage_provider: string;
  event_id: string;
  album_name: string;
  uploader_name: string;
  uploaded_at: string;
  [key: string]: unknown;
}

interface BatchUploadResult {
  results: Array<{
    file: string;
    result: UploadedPhoto;
  }>;
  errors: Array<{
    file: string;
    error: string;
  }>;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: eventId } = await params;
    const formData = await request.formData();
    
    if (!eventId) {
      return NextResponse.json({ message: 'Event ID is required' }, { status: 400 });
    }

    // Get all files from FormData
    const files: File[] = [];
    const uploaderName = formData.get('uploaderName') as string || 'Anonymous';
    const albumName = formData.get('albumName') as string || 'Photos';

    // Extract all files from FormData (supports multiple files with same key)
    for (const [key, value] of formData.entries()) {
      if (key.startsWith('file') && value instanceof File) {
        files.push(value);
      }
    }

    if (files.length === 0) {
      return NextResponse.json({ message: 'No files uploaded' }, { status: 400 });
    }

    // Limit batch size to prevent timeout
    const maxBatchSize = 10;
    if (files.length > maxBatchSize) {
      return NextResponse.json({ 
        message: `Maximum ${maxBatchSize} files per batch upload` 
      }, { status: 400 });
    }

    console.log(`📸 Starting batch upload: ${files.length} files for event ${eventId}`);

    // Validate album name - only Photos allowed
    if (albumName !== 'Photos') {
      return NextResponse.json({ message: 'Only Photos album is supported' }, { status: 400 });
    }

    const results: BatchUploadResult['results'] = [];
    const errors: BatchUploadResult['errors'] = [];

    // Process each file
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      try {
        console.log(`📤 Uploading file ${i + 1}/${files.length}: ${file.name}`);

        // Validate file type (focus on Sharp-supported formats)
        const allowedTypes = [
          'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 
          'image/heic', 'image/heif', 'image/gif', 'image/bmp'
        ];

        const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'bmp', 'nef'];
        const fileExtension = file.name.toLowerCase().split('.').pop() || '';

        const isValidType = allowedTypes.includes(file.type) || allowedExtensions.includes(fileExtension);

        // Check for unsupported RAW formats (support Nikon NEF, reject others)
        const unsupportedRawExtensions = ['cr2', 'arw', 'dng', 'raf'];
        const unsupportedRawMimeTypes = ['image/x-canon-cr2', 'image/x-sony-arw', 'image/x-adobe-dng', 'image/x-fuji-raf'];
        
        if (unsupportedRawExtensions.includes(fileExtension) || unsupportedRawMimeTypes.includes(file.type)) {
          errors.push({
            file: file.name,
            error: 'RAW format not supported. Supported: NEF (Nikon), JPEG, PNG, WebP, HEIC, GIF, BMP.'
          });
          continue;
        }

        // Add NEF support to allowed types
        const isNikonRAW = fileExtension === 'nef' || file.type === 'image/x-nikon-nef';
        if (isNikonRAW) {
          console.log(`📸 Nikon RAW detected: ${file.name}`);
          // NEF will be processed by Sharp.js (if supported) or fallback to original
        }

        if (!isValidType) {
          errors.push({
            file: file.name,
            error: `Invalid file type. Supported: JPEG, PNG, WebP, HEIC, GIF, BMP, NEF (Nikon RAW)`
          });
          continue;
        }

        // Validate file size (50MB max)
        if (file.size > 50 * 1024 * 1024) {
          errors.push({
            file: file.name,
            error: 'File size must be less than 50MB'
          });
          continue;
        }

        // Upload photo directly to Cloudflare R2
        const photo = await directR2Uploader.uploadPhoto({
          eventId,
          file,
          uploaderName,
          albumName,
          compression: {
            quality: 98,      // High quality for Photos album (minimal compression)
            maxWidth: 2400    // Optimized for web display
          }
        });

        results.push({
          file: file.name,
          result: photo
        });

        console.log(`✅ Successfully uploaded: ${file.name}`);

      } catch (error) {
        console.error(`❌ Error uploading ${file.name}:`, error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        errors.push({
          file: file.name,
          error: errorMessage
        });
      }

      // Small delay between uploads to prevent overwhelming the system
      if (i < files.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    console.log(`📊 Batch upload completed: ${results.length} success, ${errors.length} errors`);

    // Return comprehensive result
    return NextResponse.json({
      success: true,
      results,
      errors,
      summary: {
        total: files.length,
        successful: results.length,
        failed: errors.length,
        eventId,
        albumName,
        uploaderName
      }
    }, { status: 201 });

  } catch (error) {
    console.error('❌ Error in batch upload:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return NextResponse.json({ 
      message: `Failed to process batch upload: ${errorMessage}`,
      details: errorMessage
    }, { status: 500 });
  }
}