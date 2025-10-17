/**
 * Direct Cloudflare R2 Uploader - Simple & Fast
 * Replaces Smart Storage Manager for reliable single-tier storage
 */

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { supabaseAdmin } from '@/lib/supabase';
import { ImageFormatValidator } from './image-format-validator';
const GoogleDriveStorage = require('./google-drive-storage.js');

interface UploadOptions {
  eventId: string;
  file: File;
  uploaderName: string;
  albumName: string;
  compression?: {
    quality: number;
    maxWidth: number;
  };
}

interface UploadResult {
  id: string;
  url: string;
  thumbnail_url: string;
  original_name: string;
  uploader_name: string;
  album_name: string;
  file_size: number;
  storage_provider: string;
}

export class DirectR2Uploader {
  private s3Client: S3Client;
  private bucketName: string;
  private publicUrl: string;
  private googleDrive: { uploadFile: (file: File, options: Record<string, unknown>) => Promise<{ id: string; webViewLink: string }> } | null;

  constructor() {
    // Validate R2 credentials
    const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
    const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
    
    if (!accountId || !accessKeyId || !secretAccessKey) {
      throw new Error('Cloudflare R2 credentials not configured. Check environment variables.');
    }

    this.bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME || 'hafiportrait-photos';
    this.publicUrl = process.env.CLOUDFLARE_R2_PUBLIC_URL || 'https://photos.hafiportrait.photography';

    // Initialize S3 client for R2
    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    // Initialize Google Drive for original backup (defer to first use)
    this.googleDrive = null;
    console.log('📦 Google Drive backup will be initialized on first use');
  }

  /**
   * Upload photo directly to Cloudflare R2
   */
  async uploadPhoto(options: UploadOptions): Promise<UploadResult> {
    const { eventId, file, uploaderName, albumName } = options;

    try {
      // Convert File to Buffer
      const arrayBuffer = await file.arrayBuffer();
      const originalBuffer = Buffer.from(arrayBuffer);

      // Validate image format before processing
      const validation = await ImageFormatValidator.validateBuffer(originalBuffer, file.name, file.type);
      
      if (!validation.isValid) {
        throw new Error(ImageFormatValidator.getErrorMessage(validation, file.name));
      }

      if (!validation.canProcessWithSharp) {
        throw new Error(`Unsupported format: ${validation.format}. ${ImageFormatValidator.getErrorMessage(validation, file.name)}`);
      }

      console.log(`✅ Image validation passed: ${file.name} (${validation.format})`);

      // Process image with Sharp
      const { processedBuffer, finalSize } = await this.processImage(originalBuffer, file.name, options.compression);

      // Generate file paths
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
      const fileName = `${timestamp}_${sanitizedName}`;
      
      const imagePath = `events/${eventId}/${albumName}/${fileName}`;
      const thumbnailPath = `events/${eventId}/${albumName}/thumbnails/${fileName}`;

      // Upload main image to R2
      await this.uploadToR2(processedBuffer, imagePath, file.type);

      // Generate and upload thumbnail
      const thumbnailBuffer = await this.generateThumbnail(processedBuffer);
      await this.uploadToR2(thumbnailBuffer, thumbnailPath, 'image/jpeg');

      // Construct public URLs
      const imageUrl = `${this.publicUrl}/${imagePath}`;
      const thumbnailUrl = `${this.publicUrl}/${thumbnailPath}`;

      // Save to database
      const photoData = {
        event_id: eventId,
        url: imageUrl,
        thumbnail_url: thumbnailUrl,
        original_name: file.name,
        uploader_name: uploaderName,
        album_name: albumName,
        file_size: finalSize,
        original_file_size: originalBuffer.length,
        storage_provider: 'cloudflare-r2',
        is_homepage: false,
        filename: fileName,
      };

      const photo = await this.saveToDatabase(photoData);
      
      // Backup original to Google Drive (async, non-blocking)
      // Always try backup - initialization happens inside backupOriginalToGoogleDrive
      this.backupOriginalToGoogleDrive(originalBuffer, fileName, eventId, albumName, photo.id)
        .catch(error => console.warn('⚠️ Google Drive backup failed:', error));
      
      console.log(`✅ Photo uploaded successfully: ${fileName} (${(finalSize / 1024).toFixed(1)}KB)`);
      
      return photo;

    } catch (error) {
      console.error('❌ Direct R2 upload failed:', error);
      throw new Error(`Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Process image with compression
   */
  private async processImage(
    buffer: Buffer, 
    fileName: string, 
    compression?: { quality: number; maxWidth: number }
  ): Promise<{ processedBuffer: Buffer; finalSize: number }> {
    try {
      // Default compression settings (high quality, minimal compression)
      const settings = compression || {
        quality: 98,
        maxWidth: 2400
      };

      // First, get image metadata to validate Sharp can read it
      let metadata;
      try {
        metadata = await sharp(buffer).metadata();
        console.log(`📊 Image metadata: ${metadata.format} ${metadata.width}x${metadata.height}`);
      } catch (metadataError) {
        throw new Error(`Cannot read image metadata: ${metadataError instanceof Error ? metadataError.message : 'Unknown error'}`);
      }

      // Check if format is supported
      if (!metadata.format) {
        throw new Error('Unknown image format detected by Sharp');
      }

      // Process based on detected format
      let sharpProcessor = sharp(buffer);

      // AUTO-ROTATE: Handle EXIF orientation (fixes portrait/landscape issues)
      if (metadata.orientation && metadata.orientation > 1) {
        console.log(`🔄 Auto-rotating image: orientation ${metadata.orientation}`);
        sharpProcessor = sharpProcessor.rotate(); // Auto-rotate based on EXIF
      }

      // Apply resize if needed
      if (settings.maxWidth && metadata.width && metadata.width > settings.maxWidth) {
        sharpProcessor = sharpProcessor.resize(settings.maxWidth, null, { 
          withoutEnlargement: true,
          fit: 'inside'
        });
      }

      // Convert to JPEG for consistent output (except for PNG with transparency)
      if (metadata.format === 'png' && metadata.channels === 4) {
        // Keep PNG format for transparency
        sharpProcessor = sharpProcessor.png({ 
          quality: settings.quality,
          progressive: true
        });
      } else {
        // Convert to JPEG with high quality (minimal compression)
        sharpProcessor = sharpProcessor.jpeg({ 
          quality: settings.quality,
          progressive: true,
          mozjpeg: true
        });
      }

      const processedBuffer = await sharpProcessor.toBuffer();

      console.log(`✅ Image processed: ${metadata.format} → JPEG, ${buffer.length} → ${processedBuffer.length} bytes`);

      return {
        processedBuffer,
        finalSize: processedBuffer.length
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown processing error';
      console.error('❌ Image processing failed:', errorMessage);
      
      // Don't fallback to original if Sharp explicitly failed - this means format is unsupported
      if (errorMessage.includes('Input buffer contains unsupported image format') || 
          errorMessage.includes('Cannot read image metadata')) {
        throw new Error(`Image processing failed: ${errorMessage}. Please use a standard image format (JPEG, PNG, WebP).`);
      }
      
      // For other errors, fallback to original
      console.warn('⚠️ Using original file due to processing error');
      return {
        processedBuffer: buffer,
        finalSize: buffer.length
      };
    }
  }

  /**
   * Generate thumbnail
   */
  private async generateThumbnail(buffer: Buffer): Promise<Buffer> {
    try {
      return await sharp(buffer)
        .rotate() // Auto-rotate thumbnail based on EXIF too
        .resize(400, 300, { 
          fit: 'cover',
          position: 'center'
        })
        .jpeg({ 
          quality: 90,
          progressive: true
        })
        .toBuffer();
    } catch (error) {
      console.warn('⚠️ Thumbnail generation failed:', error);
      // Return smaller version of original as fallback
      return await sharp(buffer)
        .resize(400, null, { withoutEnlargement: true })
        .toBuffer();
    }
  }

  /**
   * Upload buffer to R2
   */
  private async uploadToR2(buffer: Buffer, key: string, contentType: string): Promise<void> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000', // 1 year cache
    });

    await this.s3Client.send(command);
  }

  /**
   * Save photo data to database
   */
  private async saveToDatabase(photoData: { fileName: string; fileSize: number; eventId: string; url: string; mimeType?: string }): Promise<UploadResult> {
    try {
      // Use Supabase admin client
      const { data: photo, error } = await supabaseAdmin
        .from('photos')
        .insert(photoData)
        .select()
        .single();

      if (error) {
        throw new Error(`Database save failed: ${error.message}`);
      }

      return photo;
    } catch (error) {
      console.error('❌ Database save failed:', error);
      throw error;
    }
  }

  /**
   * Upload homepage photo
   */
  async uploadHomepagePhoto(options: { 
    file: File; 
    compression?: { quality: number; maxWidth: number } 
  }): Promise<UploadResult> {
    try {
      // Convert File to Buffer
      const arrayBuffer = await options.file.arrayBuffer();
      const originalBuffer = Buffer.from(arrayBuffer);

      // Validate image format before processing
      const validation = await ImageFormatValidator.validateBuffer(originalBuffer, options.file.name, options.file.type);
      
      if (!validation.isValid) {
        throw new Error(ImageFormatValidator.getErrorMessage(validation, options.file.name));
      }

      if (!validation.canProcessWithSharp) {
        throw new Error(`Unsupported format: ${validation.format}. ${ImageFormatValidator.getErrorMessage(validation, options.file.name)}`);
      }

      console.log(`✅ Homepage image validation passed: ${options.file.name} (${validation.format})`);

      // Process image with Sharp
      const { processedBuffer, finalSize } = await this.processImage(originalBuffer, options.file.name, options.compression);

      // Generate file paths for homepage
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const sanitizedName = options.file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
      const fileName = `${timestamp}_${sanitizedName}`;
      
      const imagePath = `homepage/${fileName}`;
      const thumbnailPath = `homepage/thumbnails/${fileName}`;

      // Upload main image to R2
      await this.uploadToR2(processedBuffer, imagePath, options.file.type);

      // Generate and upload thumbnail
      const thumbnailBuffer = await this.generateThumbnail(processedBuffer);
      await this.uploadToR2(thumbnailBuffer, thumbnailPath, 'image/jpeg');

      // Construct public URLs
      const imageUrl = `${this.publicUrl}/${imagePath}`;
      const thumbnailUrl = `${this.publicUrl}/${thumbnailPath}`;

      // Save to database
      const photoData = {
        url: imageUrl,
        thumbnail_url: thumbnailUrl,
        original_name: options.file.name,
        uploader_name: 'Admin',
        album_name: 'Homepage',
        file_size: finalSize,
        storage_provider: 'cloudflare-r2',
        is_homepage: true,
        filename: fileName,
      };

      const photo = await this.saveToDatabase(photoData);
      
      console.log(`✅ Homepage photo uploaded successfully: ${fileName} (${(finalSize / 1024).toFixed(1)}KB)`);
      
      return photo;

    } catch (error) {
      console.error('❌ Homepage photo upload failed:', error);
      throw new Error(`Homepage upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Test R2 connection
   */
  async testConnection(): Promise<boolean> {
    try {
      // Test with a small upload
      const testBuffer = Buffer.from('test-connection');
      const testKey = 'test/connection-test.txt';
      
      await this.uploadToR2(testBuffer, testKey, 'text/plain');
      
      console.log('✅ Cloudflare R2 connection test successful');
      return true;
    } catch (error) {
      console.error('❌ Cloudflare R2 connection test failed:', error);
      return false;
    }
  }

  /**
   * Backup original photo to Google Drive (async)
   */
  private async backupOriginalToGoogleDrive(
    originalBuffer: Buffer, 
    fileName: string, 
    eventId: string, 
    albumName: string, 
    photoId: string
  ): Promise<void> {
    try {
      console.log(`📤 Starting Google Drive backup for: ${fileName}`);
      
      // Ensure Google Drive is initialized before proceeding
      if (!this.googleDrive) {
        console.log('🔄 Initializing Google Drive for backup...');
        const GoogleDriveStorage = require('./google-drive-storage.js');
        this.googleDrive = new GoogleDriveStorage();
        
        // Proper async initialization
        const initSuccess = await this.googleDrive.initialize();
        if (!initSuccess) {
          throw new Error('Google Drive initialization failed');
        }
        
        console.log('✅ Google Drive initialized for backup');
      }
      
      // Double check that drive property exists after initialization
      if (!this.googleDrive.drive) {
        console.log('🔄 Google Drive API client not ready, reinitializing...');
        const initSuccess = await this.googleDrive.initialize();
        if (!initSuccess || !this.googleDrive.drive) {
          throw new Error('Google Drive API client initialization failed');
        }
      }
      
      // First, ensure event folder exists and get main folder ID
      const eventFolderId = await this.ensureEventFolder(eventId);
      
      // Create or find "originals" subfolder within the event folder
      let originalsFolderId;
      try {
        // Search for existing "originals" subfolder
        const query = `name='originals' and mimeType='application/vnd.google-apps.folder' and '${eventFolderId}' in parents and trashed=false`;
        const response = await this.googleDrive.drive.files.list({
          q: query,
          fields: 'files(id, name)',
          pageSize: 10
        });

        if (response && response.data && response.data.files && response.data.files.length > 0) {
          originalsFolderId = response.data.files[0].id;
          console.log('✅ Found existing originals folder');
        } else {
          // Create originals subfolder
          const originalsFolder = await this.googleDrive.createFolder('originals', eventFolderId);
          if (originalsFolder && originalsFolder.id) {
            originalsFolderId = originalsFolder.id;
            console.log('✅ Created originals subfolder');
          } else {
            throw new Error('Failed to create originals subfolder');
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.warn('⚠️ Failed to create/find originals folder, using event folder:', errorMessage);
        originalsFolderId = eventFolderId;
      }

      // Upload original file to the originals subfolder with short timestamp
      const now = new Date();
      const dateStr = now.getFullYear().toString() + 
                      (now.getMonth() + 1).toString().padStart(2, '0') + 
                      now.getDate().toString().padStart(2, '0');
      const timeStr = now.getHours().toString().padStart(2, '0') + 
                      now.getMinutes().toString().padStart(2, '0') + 
                      now.getSeconds().toString().padStart(2, '0');
      const shortTimestamp = `${dateStr}_${timeStr}`;
      
      // Format: YYYYMMDD_HHMMSS_originalfilename.jpg
      const backupFileName = `${shortTimestamp}_${fileName}`;
      
      const uploadResult = await this.googleDrive.uploadToFolder(
        originalBuffer,
        backupFileName,
        originalsFolderId,
        {
          description: `Original backup for event ${eventId} - Album: ${albumName} - Uploaded: ${now.toISOString()}`,
          mimeType: 'image/jpeg'
        }
      );
      
      if (uploadResult && uploadResult.webViewLink) {
        // Update database with Google Drive backup URL and file ID
        await this.updatePhotoBackupUrl(photoId, uploadResult.webViewLink, uploadResult.fileId);
        console.log(`✅ Google Drive backup completed: ${backupFileName}`);
        console.log(`📁 Saved to: Event_${eventId}/originals/${backupFileName}`);
        console.log(`🔑 File ID: ${uploadResult.fileId} (for original download)`);
      } else {
        throw new Error('No backup URL returned from Google Drive');
      }
      
    } catch (error) {
      console.error(`❌ Google Drive backup failed for ${fileName}:`, error);
      // Don't throw error - backup failure should not affect main upload
    }
  }

  /**
   * Ensure event folder exists, create if not found
   */
  private async ensureEventFolder(eventId: string): Promise<string> {
    try {
      // Check if Google Drive is properly initialized
      if (!this.googleDrive || !this.googleDrive.drive) {
        throw new Error('Google Drive not properly initialized');
      }

      // Search for existing event folder by eventId
      const query = `name contains '${eventId}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
      const response = await this.googleDrive.drive.files.list({
        q: query,
        fields: 'files(id, name)',
        pageSize: 10
      });

      // Check if response and data exist
      if (response && response.data && response.data.files) {
        if (response.data.files.length > 0) {
          const folder = response.data.files.find(f => f.name && f.name.includes(eventId));
          if (folder && folder.id) {
            console.log(`✅ Found existing event folder: ${folder.name}`);
            return folder.id;
          }
        }
      } else {
        console.warn('⚠️ Google Drive API returned null response, proceeding to create new folder');
      }

      // Create new event folder if not found or API issue
      const folderName = `Event_${eventId}_${Date.now()}`;
      console.log(`📁 Creating new event folder: ${folderName}`);
      
      const newFolder = await this.googleDrive.createFolder(folderName, null); // null = root folder
      if (newFolder && newFolder.id) {
        console.log(`✅ Created new event folder: ${newFolder.name || folderName}`);
        return newFolder.id;
      } else {
        throw new Error('Failed to create folder - no ID returned');
      }
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ Failed to ensure event folder for ${eventId}:`, errorMessage);
      
      // For now, skip Google Drive backup if folder creation fails
      console.warn('⚠️ Skipping Google Drive backup due to folder creation failure');
      throw new Error(`Google Drive folder creation failed: ${errorMessage}`);
    }
  }

  /**
   * Update photo with Google Drive backup URL and file ID
   */
  private async updatePhotoBackupUrl(photoId: string, backupUrl: string, fileId?: string): Promise<void> {
    try {
      const updateData: { google_drive_backup_url: string; original_backup_file_id?: string } = {
        google_drive_backup_url: backupUrl
      };
      
      // Add file ID if available (for downloading original)
      if (fileId) {
        updateData.original_backup_file_id = fileId;
      }
      
      const { error } = await supabaseAdmin
        .from('photos')
        .update(updateData)
        .eq('id', photoId);

      if (error) {
        throw error;
      }
    } catch (error) {
      console.error('❌ Failed to update photo backup URL:', error);
    }
  }
}

// Export singleton instance
export const directR2Uploader = new DirectR2Uploader();