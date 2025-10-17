'use client';

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useWebSocketRealtime } from "@/hooks/use-websocket-realtime";
import type { Event, Photo, Message, MessageReactions } from "@/lib/database";

export function useEventData(eventId: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch event details
  const { data: event, isLoading: eventLoading } = useQuery({
    queryKey: ['/api/events', eventId],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/events/${eventId}`);
      return response.json() as Promise<Event>;
    },
    enabled: !!eventId,
  });

  // Fetch event photos (initial load only, updates via WebSocket)
  const { data: photos = [], isLoading: photosLoading } = useQuery({
    queryKey: ['/api/events', eventId, 'photos'],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/events/${eventId}/photos`);
      return response.json() as Promise<Photo[]>;
    },
    enabled: !!eventId,
    staleTime: 30 * 1000, // 30 seconds - WebSocket handles real-time updates
    refetchOnWindowFocus: true, // Refetch when window gains focus
    refetchOnReconnect: true, // Refetch when reconnecting
    retry: 1, // Retry failed requests once
    retryDelay: 1000, // 1 second retry delay
  });

  // Fetch event messages (initial load only, updates via WebSocket)
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['/api/events', eventId, 'messages'],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/events/${eventId}/messages`);
      return response.json() as Promise<Message[]>;
    },
    enabled: !!eventId,
    staleTime: 30 * 1000, // 30 seconds - WebSocket handles real-time updates
    refetchOnWindowFocus: true, // Refetch when window gains focus
    refetchOnReconnect: true, // Refetch when reconnecting
  });

  // Verify access code mutation
  const verifyCodeMutation = useMutation({
    mutationFn: async (code: string) => {
      const response = await apiRequest("POST", `/api/events/${eventId}/verify-code`, { accessCode: code });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Kode Akses Benar!",
        description: "Anda sekarang dapat mengupload foto.",
      });
    },
    onError: () => {
      toast({
        title: "Kode Salah",
        description: "Silakan periksa kembali kode akses Anda.",
        variant: "destructive",
      });
    },
  });

  // Manual refresh functions
  const refreshPhotos = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/events', eventId, 'photos'] });
  };

  const refreshMessages = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/events', eventId, 'messages'] });
  };

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/events', eventId] });
    queryClient.invalidateQueries({ queryKey: ['/api/events', eventId, 'photos'] });
    queryClient.invalidateQueries({ queryKey: ['/api/events', eventId, 'messages'] });
  };

  // WebSocket real-time updates
  const { isConnected } = useWebSocketRealtime({
    channels: [`event:${eventId}`],
    autoConnect: true,
    onMessage: (message) => {
      console.log('📡 WebSocket message received:', message.type);
      
      switch (message.type) {
        case 'photo:uploaded':
        case 'photo:deleted':
        case 'photo:updated':
          console.log('📸 Photo update detected, refreshing photos...');
          queryClient.refetchQueries({ queryKey: ['/api/events', eventId, 'photos'] });
          break;
          
        case 'message:created':
        case 'message:liked':
        case 'message:reaction':
          console.log('💬 Message update detected, refreshing messages...');
          queryClient.refetchQueries({ queryKey: ['/api/events', eventId, 'messages'] });
          break;
          
        case 'event:updated':
          console.log('🎉 Event updated, refreshing event data...');
          queryClient.refetchQueries({ queryKey: ['/api/events', eventId] });
          break;
      }
    },
    onConnect: () => {
      console.log('✅ WebSocket connected for event:', eventId);
    },
    onDisconnect: () => {
      console.log('❌ WebSocket disconnected for event:', eventId);
    }
  });

  // Fallback: Listen for broadcast events from admin panel (legacy support)
  useEffect(() => {
    const handlePhotoDeleted = (event: CustomEvent) => {
      if (event.detail.eventId === eventId) {
        console.log('📡 Received photo deleted broadcast (fallback), refreshing...');
        queryClient.refetchQueries({ queryKey: ['/api/events', eventId, 'photos'] });
      }
    };

    const handlePhotoUploaded = (event: CustomEvent) => {
      if (event.detail.eventId === eventId) {
        console.log('📡 Received photo uploaded broadcast (fallback), refreshing...');
        queryClient.refetchQueries({ queryKey: ['/api/events', eventId, 'photos'] });
      }
    };

    window.addEventListener('photoDeleted', handlePhotoDeleted as EventListener);
    window.addEventListener('photoUploaded', handlePhotoUploaded as EventListener);

    return () => {
      window.removeEventListener('photoDeleted', handlePhotoDeleted as EventListener);
      window.removeEventListener('photoUploaded', handlePhotoUploaded as EventListener);
    };
  }, [eventId, queryClient]);

  return {
    event,
    photos,
    messages,
    eventLoading,
    photosLoading,
    messagesLoading,
    verifyCodeMutation,
    queryClient,
    refreshPhotos,
    refreshMessages,
    refreshAll,
    isWebSocketConnected: isConnected,
  };
}