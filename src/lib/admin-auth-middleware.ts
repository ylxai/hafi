/**
 * Admin Authentication Middleware
 * Protects admin API routes with session-based authentication
 */

import { NextRequest, NextResponse } from 'next/server';
import { validateSession, type AdminUser } from '@/lib/auth';

export interface AuthenticatedRequest extends NextRequest {
  user?: AdminUser;
}

export interface AuthResult {
  success: boolean;
  user?: AdminUser;
  error?: string;
  statusCode?: number;
}

/**
 * Extract session ID from request cookies or Authorization header
 */
function extractSessionId(request: NextRequest): string | null {
  // Try to get from cookie first
  const cookieSession = request.cookies.get('admin_session')?.value ||
                       request.cookies.get('admin_session_backup')?.value ||
                       request.cookies.get('admin_session_fallback')?.value ||
                       request.cookies.get('admin_session_simple')?.value;
  
  if (cookieSession) {
    return cookieSession;
  }

  // Fallback to Authorization header (Bearer token)
  const authHeader = request.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  return null;
}

/**
 * Authenticate admin request
 * Returns user data if authenticated, or error response if not
 */
export async function authenticateAdmin(
  request: NextRequest
): Promise<AuthResult> {
  try {
    // Extract session ID
    const sessionId = extractSessionId(request);
    
    if (!sessionId) {
      return {
        success: false,
        error: 'Unauthorized - No session found',
        statusCode: 401
      };
    }

    // Validate session
    const user = await validateSession(sessionId);
    
    if (!user) {
      return {
        success: false,
        error: 'Unauthorized - Invalid or expired session',
        statusCode: 401
      };
    }

    // Check if user is active
    if (!user.is_active) {
      return {
        success: false,
        error: 'Forbidden - Account is not active',
        statusCode: 403
      };
    }

    return {
      success: true,
      user
    };
  } catch (error) {
    console.error('Authentication error:', error);
    return {
      success: false,
      error: 'Internal server error during authentication',
      statusCode: 500
    };
  }
}

/**
 * Middleware wrapper for admin API routes
 * Usage in route handlers:
 * 
 * export async function GET(request: NextRequest) {
 *   const authResult = await requireAdminAuth(request);
 *   if (authResult instanceof NextResponse) {
 *     return authResult;
 *   }
 *   const user = authResult;
 *   // ... rest of your handler code
 * }
 */
export async function requireAdminAuth(
  request: NextRequest
): Promise<AdminUser | NextResponse> {
  const authResult = await authenticateAdmin(request);
  
  if (!authResult.success) {
    return NextResponse.json(
      { 
        success: false,
        message: authResult.error || 'Authentication failed',
        code: 'UNAUTHORIZED'
      },
      { status: authResult.statusCode || 401 }
    );
  }

  return authResult.user as AdminUser;
}

/**
 * Check if user has specific permission
 */
export function checkPermission(
  user: AdminUser,
  permission: string
): boolean {
  // Superadmin has all permissions
  if (user.role === 'superadmin') {
    return true;
  }

  // Add more granular permission checks here
  // For example:
  // if (user.role === 'editor' && permission === 'photos.edit') return true;
  
  return false;
}

/**
 * Require specific permission
 * Returns error response if permission is denied
 */
export function requirePermission(
  user: AdminUser,
  permission: string
): NextResponse | null {
  if (!checkPermission(user, permission)) {
    return NextResponse.json(
      {
        success: false,
        message: 'Forbidden - Insufficient permissions',
        code: 'FORBIDDEN',
        required_permission: permission
      },
      { status: 403 }
    );
  }
  
  return null;
}

/**
 * Get client IP address from request
 */
export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  
  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }
  
  return 'unknown';
}

/**
 * Get user agent from request
 */
export function getUserAgent(request: NextRequest): string {
  return request.headers.get('user-agent') || 'unknown';
}
