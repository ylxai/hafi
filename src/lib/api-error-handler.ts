/**
 * Standardized API Error Handler for HafiPortrait Photography
 * Provides consistent error handling patterns across all API routes
 */

import { NextResponse } from 'next/server';

export interface ApiError {
  message: string;
  code?: string;
  statusCode: number;
  details?: Record<string, unknown>;
  timestamp: string;
  requestId?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
  timestamp: string;
}

// Error types
export enum ErrorType {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  NOT_FOUND_ERROR = 'NOT_FOUND_ERROR',
  UPLOAD_ERROR = 'UPLOAD_ERROR',
  EXTERNAL_API_ERROR = 'EXTERNAL_API_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR'
}

// Standard error messages
export const ERROR_MESSAGES = {
  [ErrorType.VALIDATION_ERROR]: 'Data yang diberikan tidak valid',
  [ErrorType.DATABASE_ERROR]: 'Terjadi kesalahan pada database',
  [ErrorType.AUTHENTICATION_ERROR]: 'Autentikasi diperlukan',
  [ErrorType.AUTHORIZATION_ERROR]: 'Tidak memiliki akses untuk operasi ini',
  [ErrorType.NOT_FOUND_ERROR]: 'Resource tidak ditemukan',
  [ErrorType.UPLOAD_ERROR]: 'Gagal mengunggah file',
  [ErrorType.EXTERNAL_API_ERROR]: 'Terjadi kesalahan pada layanan eksternal',
  [ErrorType.INTERNAL_SERVER_ERROR]: 'Terjadi kesalahan internal server',
  [ErrorType.RATE_LIMIT_ERROR]: 'Terlalu banyak permintaan, coba lagi nanti'
};

// Status code mapping
export const STATUS_CODES = {
  [ErrorType.VALIDATION_ERROR]: 400,
  [ErrorType.DATABASE_ERROR]: 500,
  [ErrorType.AUTHENTICATION_ERROR]: 401,
  [ErrorType.AUTHORIZATION_ERROR]: 403,
  [ErrorType.NOT_FOUND_ERROR]: 404,
  [ErrorType.UPLOAD_ERROR]: 422,
  [ErrorType.EXTERNAL_API_ERROR]: 502,
  [ErrorType.INTERNAL_SERVER_ERROR]: 500,
  [ErrorType.RATE_LIMIT_ERROR]: 429
};

/**
 * Create standardized API error response
 */
export function createApiError(
  type: ErrorType,
  customMessage?: string,
  details?: Record<string, unknown>,
  requestId?: string
): ApiError {
  return {
    message: customMessage || ERROR_MESSAGES[type],
    code: type,
    statusCode: STATUS_CODES[type],
    details: process.env.NODE_ENV === 'development' ? details : undefined,
    timestamp: new Date().toISOString(),
    requestId
  };
}

/**
 * Create standardized success response
 */
export function createApiSuccess<T>(data: T): ApiResponse<T> {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString()
  };
}

/**
 * Create standardized error response
 */
export function createApiErrorResponse(error: ApiError): ApiResponse {
  return {
    success: false,
    error,
    timestamp: new Date().toISOString()
  };
}

/**
 * Handle and log errors consistently
 */
export function handleApiError(
  error: unknown,
  context: string,
  requestId?: string
): NextResponse {
  // Generate request ID if not provided
  const id = requestId || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  let apiError: ApiError;

  if (error instanceof Error) {
    // Determine error type based on error message/properties
    let errorType = ErrorType.INTERNAL_SERVER_ERROR;
    
    if (error.message.includes('validation') || error.message.includes('required')) {
      errorType = ErrorType.VALIDATION_ERROR;
    } else if (error.message.includes('database') || error.message.includes('supabase')) {
      errorType = ErrorType.DATABASE_ERROR;
    } else if (error.message.includes('auth') || error.message.includes('unauthorized')) {
      errorType = ErrorType.AUTHENTICATION_ERROR;
    } else if (error.message.includes('not found') || error.message.includes('404')) {
      errorType = ErrorType.NOT_FOUND_ERROR;
    } else if (error.message.includes('upload') || error.message.includes('file')) {
      errorType = ErrorType.UPLOAD_ERROR;
    }

    apiError = createApiError(errorType, error.message, error.stack, id);
  } else {
    // Handle non-Error objects
    apiError = createApiError(
      ErrorType.INTERNAL_SERVER_ERROR,
      'An unexpected error occurred',
      error,
      id
    );
  }

  // Log error with context
  console.error(`🚨 API Error [${context}] [${id}]:`, {
    error: apiError,
    originalError: error,
    timestamp: new Date().toISOString()
  });

  // Return standardized error response
  return NextResponse.json(
    createApiErrorResponse(apiError),
    { status: apiError.statusCode }
  );
}

/**
 * Validation helper
 */
export function validateRequiredFields(
  data: Record<string, unknown>,
  requiredFields: string[]
): { isValid: boolean; missingFields: string[] } {
  const missingFields = requiredFields.filter(field => {
    const value = data[field];
    return value === undefined || value === null || value === '';
  });

  return {
    isValid: missingFields.length === 0,
    missingFields
  };
}

/**
 * Create validation error for missing fields
 */
export function createValidationError(missingFields: string[], requestId?: string): NextResponse {
  const error = createApiError(
    ErrorType.VALIDATION_ERROR,
    `Missing required fields: ${missingFields.join(', ')}`,
    { missingFields },
    requestId
  );

  return NextResponse.json(
    createApiErrorResponse(error),
    { status: error.statusCode }
  );
}

/**
 * Success response helper
 */
export function successResponse<T>(data: T, status: number = 200): NextResponse {
  return NextResponse.json(createApiSuccess(data), { status });
}

/**
 * Async error wrapper for API routes
 */
export function asyncErrorHandler(
  handler: (request: Request, context?: { params: Record<string, string> }) => Promise<NextResponse>,
  context: string
) {
  return async (request: Request, routeContext?: { params: Record<string, string> }): Promise<NextResponse> => {
    try {
      return await handler(request, routeContext);
    } catch (error) {
      return handleApiError(error, context);
    }
  };
}