import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database';
import { directR2Uploader } from '@/lib/direct-r2-uploader';

// Configure API route for large file uploads
export const runtime = 'nodejs';
export const maxDuration = 30; // 30 seconds timeout
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;

  if (!eventId) {
    return NextResponse.json({ error: "Event ID is required" }, { status: 400 });
  }

  try {
    const photos = await database.getEventPhotos(eventId);
    return NextResponse.json(photos);
  } catch (error: Error) {
    console.error("Get photos error:", error);
    return NextResponse.json(
      { error: "Failed to fetch event photos", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: eventId } = await params;
    const formData = await request.formData();
    const file = formData.get('file') as File || formData.get('photo') as File;
    const uploaderName = formData.get('uploaderName') as string || 'Anonymous';
    const albumName = formData.get('albumName') as string || 'Photos';

    if (!eventId) {
      return NextResponse.json({ message: 'Event ID is required' }, { status: 400 });
    }

    if (!file) {
      return NextResponse.json({ message: 'No file uploaded' }, { status: 400 });
    }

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
      return NextResponse.json({ 
        message: 'RAW format not supported. Supported: NEF (Nikon), JPEG, PNG, WebP, HEIC, GIF, BMP.',
        details: `Unsupported RAW file: ${file.name}. Only Nikon NEF files are supported.`
      }, { status: 400 });
    }

    // Handle Nikon RAW files
    const isNikonRAW = fileExtension === 'nef' || file.type === 'image/x-nikon-nef';
    if (isNikonRAW) {
      console.log(`📸 Nikon RAW detected: ${file.name}`);
      // NEF will be processed by Sharp.js (if supported) or fallback to original
    }

    if (!isValidType) {
      return NextResponse.json({ 
        message: 'Invalid file type. Supported: JPEG, PNG, WebP, HEIC, GIF, BMP, NEF (Nikon RAW)',
        details: `File type: ${file.type}, Extension: ${fileExtension}`
      }, { status: 400 });
    }

    // Validate file size (50MB max)
    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ message: 'File size must be less than 50MB' }, { status: 400 });
    }

    // Validate album name - only Photos allowed
    if (albumName !== 'Photos') {
      return NextResponse.json({ message: 'Only Photos album is supported' }, { status: 400 });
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

    return NextResponse.json(photo, { status: 201 });
  } catch (error) {
    // Always log errors for debugging (can be filtered later)
    console.error('Error uploading event photo:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return NextResponse.json({ 
      message: `Failed to upload photo: ${errorMessage}`,
      details: errorMessage
    }, { status: 500 });
  }
} 