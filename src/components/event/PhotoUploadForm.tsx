'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Camera, Upload } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useUnifiedNotifications } from '@/hooks/use-unified-notifications';
import { apiRequest } from '@/lib/queryClient';
import { useIsMobile } from '@/hooks/use-mobile';

interface PhotoUploadFormProps {
  eventId: string;
  albumName: string;
  disabled?: boolean;
}

interface UploadResult {
  file: string;
  result: {
    id: string;
    url: string;
    storage_tier?: string;
    tier?: string;
    [key: string]: unknown;
  };
}

interface UploadError {
  file: string;
  error: string;
}

interface BatchUploadResponse {
  success: boolean;
  results: UploadResult[];
  errors: UploadError[];
  summary: {
    total: number;
    successful: number;
    failed: number;
    eventId: string;
    albumName: string;
    uploaderName: string;
  };
}

export default function PhotoUploadForm({ eventId, albumName, disabled = false }: PhotoUploadFormProps) {
  const { toast } = useToast();
  const notifications = useUnifiedNotifications();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  
  // Upload states
  const [uploaderName, setUploaderName] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<{[key: string]: number}>({});

  // Multiple photo upload mutation with batch API
  const uploadPhotosMutation = useMutation({
    mutationFn: async (files: File[]) => {
      // Pre-validate files
      const maxSize = isMobile ? 30 * 1024 * 1024 : 50 * 1024 * 1024;
      const validFiles = [];
      const preErrors = [];

      files.forEach((file, index) => {
        const fileKey = `${file.name}-${index}`;
        
        // Validasi file
        if (!file.type.startsWith('image/')) {
          preErrors.push({ file: file.name, error: 'Hanya file gambar yang diperbolehkan' });
          setUploadProgress(prev => ({ ...prev, [fileKey]: -1 }));
          return;
        }

        // Mobile-specific file size limit
        if (file.size > maxSize) {
          const maxSizeText = isMobile ? '30MB' : '50MB';
          preErrors.push({ file: file.name, error: `Ukuran file maksimal ${maxSizeText}` });
          setUploadProgress(prev => ({ ...prev, [fileKey]: -1 }));
          return;
        }

        validFiles.push(file);
        // Set initial progress
        setUploadProgress(prev => ({ ...prev, [fileKey]: 10 }));
      });

      if (validFiles.length === 0) {
        return { results: [], errors: preErrors } as { results: UploadResult[]; errors: UploadError[] };
      }

      // Prepare FormData for batch upload
      const formData = new FormData();
      formData.append('uploaderName', uploaderName.trim() || 'Anonim');
      formData.append('albumName', albumName);

      // Add all valid files to FormData
      validFiles.forEach((file, index) => {
        formData.append(`file${index}`, file);
        const fileKey = `${file.name}-${index}`;
        setUploadProgress(prev => ({ ...prev, [fileKey]: 30 }));
      });

      // Mobile optimization: Add connection quality detection
      if (isMobile) {
        const connection = (navigator as never).connection;
        if (connection) {
          formData.append('connectionType', connection.effectiveType || 'unknown');
          formData.append('downlink', connection.downlink?.toString() || '0');
        }
      }

      // Update progress to 50% for all files
      validFiles.forEach((file, index) => {
        const fileKey = `${file.name}-${index}`;
        setUploadProgress(prev => ({ ...prev, [fileKey]: 50 }));
      });

      const response = await apiRequest(
        'POST',
        `/api/events/${eventId}/photos/batch`,
        formData
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        // Mark all files as failed
        validFiles.forEach((file, index) => {
          const fileKey = `${file.name}-${index}`;
          setUploadProgress(prev => ({ ...prev, [fileKey]: -1 }));
        });
        throw new Error(errorData.message || 'Batch upload gagal');
      }

      const batchResult = await response.json() as BatchUploadResponse;
      
      // Update progress based on API results
      validFiles.forEach((file, index) => {
        const fileKey = `${file.name}-${index}`;
        const wasSuccessful = batchResult.results?.some((result) => result.file === file.name);
        setUploadProgress(prev => ({ 
          ...prev, 
          [fileKey]: wasSuccessful ? 100 : -1 
        }));
      });

      return {
        results: batchResult.results || [],
        errors: [...preErrors, ...(batchResult.errors || [])]
      } as { results: UploadResult[]; errors: UploadError[] };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/events', eventId, 'photos'] });
      
      const { results, errors } = data;
      const uploaderDisplayName = uploaderName.trim() || 'Anonim';
      
      // Show success notifications for uploaded files
      results.forEach(({ file, result }) => {
        const tier = result?.storage_tier || result?.tier;
        notifications.upload.success(file, tier);
      });
      
      // Show error notifications for failed files
      errors.forEach(({ file, error }) => {
        if (error.includes('terlalu besar') || error.includes('50MB')) {
          notifications.upload.fileTooLarge(file, '50MB');
        } else if (error.includes('format') || error.includes('gambar')) {
          notifications.upload.invalidFileType(file);
        } else {
          notifications.upload.failed(file, error);
        }
      });
      
      // Show summary notification
      if (results.length > 0) {
        notifications.success(
          `Upload Selesai`,
          `${results.length} foto berhasil diupload${errors.length > 0 ? `, ${errors.length} gagal` : ''}`
        );
      }
      
      // Reset selected files dan preview
      handleRemoveSelectedFiles();
    },
    onError: (error) => {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat upload";
      notifications.upload.failed('Multiple files', errorMessage);
      
      // Clear progress on error
      setUploadProgress({});
    },
  });

  // Fungsi untuk handle multiple file selection
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const maxFiles = 10; // Batasan maksimal 10 files

    if (files.length > maxFiles) {
      notifications.warning("Terlalu Banyak File", `Maksimal ${maxFiles} foto per upload. ${files.length - maxFiles} file akan diabaikan.`);
      files.splice(maxFiles);
    }

    // Validasi format file yang lebih lengkap
    const allowedTypes = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 
      'image/heic', 'image/heif', 'image/gif', 'image/bmp',
      // RAW formats
      'image/x-nikon-nef', 'image/x-canon-cr2', 'image/x-sony-arw',
      'image/x-adobe-dng', 'image/x-fuji-raf'
    ];

    const validFiles = [];
    const invalidFiles = [];
    const maxSize = isMobile ? 30 * 1024 * 1024 : 50 * 1024 * 1024;
    const maxSizeText = isMobile ? '30MB' : '50MB';

    files.forEach(file => {
      // Validasi format
      if (!allowedTypes.includes(file.type) && !file.name.toLowerCase().match(/\.(nef|cr2|arw|dng|raf)$/)) {
        invalidFiles.push({ file: file.name, reason: 'Format tidak didukung' });
        return;
      }

      // Validasi ukuran
      if (file.size > maxSize) {
        invalidFiles.push({ file: file.name, reason: `Ukuran melebihi ${maxSizeText}` });
        return;
      }

      validFiles.push(file);
    });

    // Show warnings for invalid files
    if (invalidFiles.length > 0) {
      invalidFiles.forEach(({ file, reason }) => {
        notifications.warning("File Diabaikan", `${file}: ${reason}`);
      });
    }

    if (validFiles.length === 0) {
      notifications.error("Tidak Ada File Valid", "Semua file yang dipilih tidak memenuhi kriteria");
      return;
    }

    // Set selected files dan buat preview URLs
    setSelectedFiles(validFiles);
    
    // Buat preview URLs untuk gambar
    const urls = validFiles.map(file => {
      if (file.type.startsWith('image/')) {
        return URL.createObjectURL(file);
      }
      return '';
    }).filter(url => url !== '');
    
    setPreviewUrls(urls);

    notifications.success(
      "File Dipilih", 
      `${validFiles.length} foto siap untuk diupload${invalidFiles.length > 0 ? ` (${invalidFiles.length} diabaikan)` : ''}`
    );
  };

  // Fungsi untuk upload foto yang sudah dipilih
  const handleUploadSelectedFiles = () => {
    if (selectedFiles.length === 0) return;
    
    // Clear any existing progress
    setUploadProgress({});
    
    uploadPhotosMutation.mutate(selectedFiles);
  };

  // Fungsi untuk hapus semua file yang dipilih
  const handleRemoveSelectedFiles = () => {
    setSelectedFiles([]);
    
    // Cleanup preview URLs
    previewUrls.forEach(url => {
      if (url) URL.revokeObjectURL(url);
    });
    setPreviewUrls([]);
    
    // Clear upload progress
    setUploadProgress({});
    
    // Reset input file
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  };

  // Fungsi untuk hapus file individual
  const handleRemoveFile = (index: number) => {
    const newFiles = [...selectedFiles];
    const newUrls = [...previewUrls];
    
    // Cleanup preview URL
    if (newUrls[index]) {
      URL.revokeObjectURL(newUrls[index]);
    }
    
    newFiles.splice(index, 1);
    newUrls.splice(index, 1);
    
    setSelectedFiles(newFiles);
    setPreviewUrls(newUrls);
    
    // Clear progress for removed file
    const fileName = selectedFiles[index]?.name;
    if (fileName) {
      setUploadProgress(prev => {
        const newProgress = { ...prev };
        delete newProgress[`${fileName}-${index}`];
        return newProgress;
      });
    }
  };

  return (
    <div className={`space-y-4 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {/* Nama Input - Di atas */}
      <div className={`flex ${isMobile ? 'gap-2' : 'gap-2'}`}>
        <Input
          type="text"
          placeholder="Nama Anda (opsional)"
          value={uploaderName}
          onChange={(e) => setUploaderName(e.target.value)}
          className={`flex-1 ${
            isMobile 
              ? 'h-10 px-3 text-base' 
              : 'text-base'
          }`}
          disabled={uploadPhotosMutation.isPending || disabled}
        />
        {uploaderName.trim() && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setUploaderName("")}
            disabled={uploadPhotosMutation.isPending || disabled}
            className="px-3 h-10"
          >
            ✕
          </Button>
        )}
      </div>

      {/* File Selection Button */}
      <label className={`
        block w-full border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200
        ${uploadPhotosMutation.isPending || disabled
          ? 'border-gray-200 bg-gray-50 cursor-not-allowed' 
          : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
        }
        ${isMobile ? 'h-24' : 'h-20'}
      `}>
        <div className={`flex flex-col items-center justify-center text-center ${
          isMobile ? 'px-4 py-4' : 'pt-3 pb-3'
        }`}>
          <Camera 
            className={`mb-2 transition-colors ${
              isMobile ? 'w-6 h-6' : 'w-5 h-5'
            } ${
              uploadPhotosMutation.isPending || disabled
                ? 'text-gray-400' 
                : albumName === 'Tamu' ? 'text-wedding-rose' : 'text-wedding-sage'
            }`} 
          />
          <p className={`font-medium ${
            isMobile ? 'text-sm' : 'text-xs'
          } ${
            uploadPhotosMutation.isPending || disabled ? 'text-gray-400' : 'text-gray-700'
          }`}>
            Pilih Foto (Multiple)
          </p>
          <p className="text-xs text-gray-500">
            JPG, PNG, WEBP, HEIC, RAW (maks. {isMobile ? '30MB' : '50MB'}) - Maksimal 10 foto
            {isMobile && <span className="block mt-1 text-blue-600">📱 Mobile: Optimized for better upload</span>}
          </p>
        </div>
        <input
          type="file"
          accept="image/*,.nef,.cr2,.arw,.dng,.raf"
          onChange={handleFileSelect}
          className="hidden"
          disabled={uploadPhotosMutation.isPending || disabled}
          multiple
        />
      </label>

      {/* Preview dan Upload Button */}
      {selectedFiles.length > 0 && (
        <div className={`border rounded-lg p-3 bg-white ${isMobile ? 'space-y-3' : 'space-y-2'}`}>
          {/* File List Header */}
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-gray-800">
              {selectedFiles.length} foto dipilih
            </h4>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRemoveSelectedFiles}
              disabled={uploadPhotosMutation.isPending}
              className="text-gray-400 hover:text-gray-600 h-6 text-xs"
            >
              Hapus Semua
            </Button>
          </div>

          {/* Files Preview List */}
          <div className="max-h-40 overflow-y-auto space-y-2">
            {selectedFiles.map((file, index) => {
              const fileKey = `${file.name}-${index}`;
              const progress = uploadProgress[fileKey] || 0;
              
              return (
                <div key={index} className="flex items-start gap-3 p-2 bg-gray-50 rounded">
                  {/* Thumbnail Preview */}
                  {previewUrls[index] && (
                    <div className="flex-shrink-0">
                      <img 
                        src={previewUrls[index]} 
                        alt="Preview" 
                        className={`rounded object-cover ${
                          isMobile ? 'w-12 h-12' : 'w-10 h-10'
                        }`}
                      />
                    </div>
                  )}
                  
                  {/* File Info */}
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium text-gray-800 truncate ${
                      isMobile ? 'text-sm' : 'text-xs'
                    }`}>
                      {file.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {(file.size / (1024 * 1024)).toFixed(1)} MB
                    </p>
                    
                    {/* Progress Bar */}
                    {uploadPhotosMutation.isPending && progress > 0 && (
                      <div className="mt-1">
                        <div className="w-full bg-gray-200 rounded-full h-1.5">
                          <div 
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              progress === -1 ? 'bg-red-500' : 
                              progress === 100 ? 'bg-green-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${Math.max(0, progress)}%` }}
                          />
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                          {progress === -1 ? 'Error' : 
                           progress === 100 ? 'Selesai' : `${progress}%`}
                        </p>
                      </div>
                    )}
                  </div>
                  
                  {/* Remove Individual File Button */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveFile(index)}
                    disabled={uploadPhotosMutation.isPending}
                    className="flex-shrink-0 h-6 w-6 p-0 text-gray-400 hover:text-gray-600"
                  >
                    ✕
                  </Button>
                </div>
              );
            })}
          </div>
          
          {/* Upload Button */}
          <Button
            onClick={handleUploadSelectedFiles}
            disabled={uploadPhotosMutation.isPending}
            className={`w-full ${
              albumName === 'Tamu' 
                ? 'bg-rose-500 hover:bg-rose-600' 
                : 'bg-emerald-500 hover:bg-emerald-600'
            } text-white ${isMobile ? 'h-11' : 'h-10'}`}
          >
            {uploadPhotosMutation.isPending ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>Mengupload {selectedFiles.length} foto...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                <span>Upload {selectedFiles.length} Foto</span>
              </div>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}