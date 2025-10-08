import { NextResponse } from 'next/server';
import { database } from '@/lib/database';
import { directR2Uploader } from '@/lib/direct-r2-uploader';
import { handleApiError, successResponse, ErrorType, createValidationError, validateRequiredFields } from '@/lib/api-error-handler';

// Configure API route for large file uploads  
export const runtime = 'nodejs';
export const maxDuration = 30; // 30 seconds timeout
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const photos = await database.getHomepagePhotos();
    return NextResponse.json(photos, {
      headers: {
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600', // 30 minutes cache untuk homepage
        // ETag removed for homepage - Cache-Control is sufficient for static content
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/photos/homepage');
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return createValidationError(['file']);
    }

    // Upload homepage photo directly to Cloudflare R2
    const photo = await directR2Uploader.uploadHomepagePhoto({
      file,
      compression: {
        quality: 95, // High quality for homepage
        maxWidth: 3000
      }
    });
    return successResponse(photo, 201);
  } catch (error) {
    return handleApiError(error, 'POST /api/photos/homepage');
  }
} 