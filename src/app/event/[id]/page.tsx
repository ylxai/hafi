'use client';

import { useParams } from "next/navigation";
import { useMemo, useState, useCallback } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import PhotoLightbox from "@/components/photo-lightbox";
import { EventPageSkeleton } from "@/components/ui/enhanced-skeleton";

// Custom hooks
import { useEventData } from "@/hooks/use-event-data";
import { useEventActions } from "@/hooks/use-event-actions";
import { generateEventUrl } from "@/lib/app-config";

// Event components
import EventHeader from "@/components/event/EventHeader";
import PhotoTab from "@/components/event/PhotoTab";
import GuestbookSection from "@/components/event/GuestbookSection";
import QRCodeModal from "@/components/event/QRCodeModal";

// Error boundaries
import { EventErrorBoundary } from "@/components/error";

// Types
import type { 
  EventData, 
  PhotoData, 
  MessageData, 
  EventDataHookReturn, 
  EventActionsHookReturn,
  PhotoClickHandler,
  MessageLikeHandler,
  PhotoLikeHandler,
  PhotoDeleteHandler,
  ShareHandler,
  QRShowHandler,
  ReactionHandler
} from "@/types/event";

export default function EventPage() {
  const params = useParams();
  const id = params?.id as string;
  const isMobile = useIsMobile();

  // State management
  const [selectedTab, setSelectedTab] = useState("Photos");
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const [showQRModal, setShowQRModal] = useState(false);

  // Custom hooks with proper typing
  const {
    event,
    photos,
    messages,
    eventLoading,
    photosLoading,
    messagesLoading,
  }: EventDataHookReturn = useEventData(id) as EventDataHookReturn;

  const {
    addMessageMutation,
    likeMessageMutation,
    likePhotoMutation,
    addReactionMutation,
    copyToClipboard,
  }: EventActionsHookReturn = useEventActions(id) as EventActionsHookReturn;

  // Photo filtering for lightbox (now only showing "Official" photos)
  const filteredPhotos = useMemo(() => {
    return photos.filter((p: PhotoData) => p.album_name === "Official");
  }, [photos]);

  // Event handlers with useCallback for performance optimization
  const handlePhotoClick: PhotoClickHandler = useCallback((photoIndexInAlbum: number) => {
    setSelectedPhotoIndex(photoIndexInAlbum);
    setIsLightboxOpen(true);
  }, []);

  const handleLikeMessage: MessageLikeHandler = useCallback((messageId: string) => {
    likeMessageMutation.mutate(messageId);
  }, [likeMessageMutation]);

  const handleAddReaction: ReactionHandler = useCallback((messageId: string, reactionType: string) => {
    addReactionMutation.mutate({ messageId, reactionType });
  }, [addReactionMutation]);

  const handleLikePhoto: PhotoLikeHandler = useCallback((photoId: string) => {
    likePhotoMutation.mutate(photoId);
  }, [likePhotoMutation]);

  const handleDeletePhoto: PhotoDeleteHandler = useCallback((photoId: string) => {
    // TODO: Implement delete functionality if needed
    console.warn('Delete photo not implemented:', photoId);
  }, []);

  const handleShare: ShareHandler = useCallback(() => {
    if (event?.id && event?.access_code) {
      // Always generate fresh URL using correct base URL
      const shareableUrl = generateEventUrl(event.id, event.access_code);
      copyToClipboard(shareableUrl);
    }
  }, [event?.id, event?.access_code, copyToClipboard]);

  const handleShowQR: QRShowHandler = useCallback(() => {
    setShowQRModal(true);
  }, []);

  // Declarative tab configuration for cleaner code structure
  const TABS_CONFIG = useMemo(() => [
    {
      value: "Photos",
      label: "Photos",
      content: (
        <PhotoTab
          albumName="Official"
          eventId={id}
          photos={photos}
          isLoading={photosLoading}
          needsAccessCode={false}
          onPhotoClick={handlePhotoClick}
        />
      ),
    },
    {
      value: "Guestbook",
      label: "Guestbook", 
      content: (
        <GuestbookSection
          messages={messages}
          isLoading={messagesLoading}
          addMessageMutation={addMessageMutation}
          likeMessageMutation={likeMessageMutation}
          addReactionMutation={addReactionMutation}
          onLikeMessage={handleLikeMessage}
          onAddReaction={handleAddReaction}
        />
      ),
    },
  ], [
    id, 
    photos, 
    photosLoading, 
    messages, 
    messagesLoading, 
    addMessageMutation, 
    likeMessageMutation, 
    addReactionMutation, 
    handlePhotoClick, 
    handleLikeMessage, 
    handleAddReaction
  ]);

  // Loading state with skeleton
  if (eventLoading) {
    return <EventPageSkeleton />;
  }

  // Error state
  if (!event) {
    return (
      <div className="min-h-screen bg-wedding-ivory flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Acara Tidak Ditemukan</h1>
          <p className="text-gray-600">Acara yang Anda cari tidak ada atau telah dihapus.</p>
        </div>
      </div>
    );
  }


  return (
    <EventErrorBoundary eventId={id}>
      <div className="min-h-screen bg-wedding-ivory">
        {/* Header */}
        <EventHeader
          event={event}
          onShare={handleShare}
          onShowQR={handleShowQR}
        />

        <div className="mobile-container mobile-spacing">
          {/* Main Tabs - Declarative structure for better maintainability */}
          <Tabs value={selectedTab} onValueChange={setSelectedTab} className="w-full">
            <div className={isMobile ? 'mobile-tabs-container' : ''}>
              <TabsList className={`${
                isMobile 
                  ? 'mobile-tabs-list grid grid-cols-2 h-auto p-1' 
                  : 'grid w-full grid-cols-2'
              }`}>
                {TABS_CONFIG.map((tab) => (
                  <TabsTrigger 
                    key={tab.value}
                    value={tab.value} 
                    className={isMobile ? 'mobile-tab text-xs py-3' : ''}
                  >
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            {/* Dynamic Tab Content */}
            {TABS_CONFIG.map((tab) => (
              <TabsContent key={tab.value} value={tab.value}>
                {tab.content}
              </TabsContent>
            ))}
          </Tabs>

          {/* Photo Lightbox */}
          {isLightboxOpen && selectedPhotoIndex !== null && (
            <PhotoLightbox
              photos={filteredPhotos} 
              currentIndex={selectedPhotoIndex}
              onClose={() => setIsLightboxOpen(false)}
              onDelete={handleDeletePhoto}
              onLike={handleLikePhoto}
              onUnlike={handleLikePhoto}
            />
          )}

          {/* QR Code Modal */}
          <QRCodeModal
            event={event}
            isOpen={showQRModal}
            onClose={() => setShowQRModal(false)}
            onCopyLink={copyToClipboard}
          />
        </div>
      </div>
    </EventErrorBoundary>
  );
}