/**
 * Event-related TypeScript type definitions
 * Centralized types for event page components and data structures
 */

export interface EventData {
  id: string;
  name: string;
  event_date: string;
  access_code: string;
  is_premium?: boolean;
  description?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PhotoData {
  id: string;
  url: string;
  thumbnail_url?: string;
  album_name: string;
  event_id: string;
  file_name?: string;
  file_size?: number;
  upload_date?: string;
  likes_count?: number;
  is_liked?: boolean;
  metadata?: {
    width?: number;
    height?: number;
    format?: string;
  };
}

export interface MessageData {
  id: string;
  event_id: string;
  name: string;
  message: string;
  created_at: string;
  likes_count?: number;
  is_liked?: boolean;
  reactions?: ReactionData[];
}

export interface ReactionData {
  id: string;
  message_id: string;
  reaction_type: string;
  count: number;
}

export interface EventDataHookReturn {
  event: EventData | null;
  photos: PhotoData[];
  messages: MessageData[];
  eventLoading: boolean;
  photosLoading: boolean;
  messagesLoading: boolean;
}

export interface EventActionsHookReturn {
  addMessageMutation: {
    mutate: (data: { name: string; message: string }) => void;
    isLoading: boolean;
  };
  likeMessageMutation: {
    mutate: (messageId: string) => void;
    isLoading: boolean;
  };
  likePhotoMutation: {
    mutate: (photoId: string) => void;
    isLoading: boolean;
  };
  addReactionMutation: {
    mutate: (data: { messageId: string; reactionType: string }) => void;
    isLoading: boolean;
  };
  copyToClipboard: (text: string) => void;
}

// Event handler types
export type PhotoClickHandler = (photoIndex: number) => void;
export type MessageLikeHandler = (messageId: string) => void;
export type PhotoLikeHandler = (photoId: string) => void;
export type PhotoDeleteHandler = (photoId: string) => void;
export type ShareHandler = () => void;
export type QRShowHandler = () => void;
export type ReactionHandler = (messageId: string, reactionType: string) => void;