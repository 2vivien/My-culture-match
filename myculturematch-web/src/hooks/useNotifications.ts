import { useState, useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { notificationService } from '@/src/services/notificationService';
import type { NotificationItem } from '@/src/types/notification';
import { useUIStore } from '@/src/stores/useUIStore';
import { followKeys } from '@/src/hooks/useFollows';

type NotificationsPage = { notifications: NotificationItem[]; nextCursor: string | null };
type NotificationsData = InfiniteData<NotificationsPage, string | undefined>;

export function useNotifications() {
  const setNotificationsCount = useUIStore((s) => s.setNotificationsCount);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<NotificationsPage>({
    queryKey: ['notifications'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => notificationService.getNotifications(
      typeof pageParam === 'string' ? pageParam : undefined,
    ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 1000 * 60 * 2,
  });

  // Les pages peuvent se chevaucher ; on dédoublonne par identifiant.
  const notifications = [...new Map(
    (data?.pages.flatMap((page) => page.notifications) ?? []).map((n) => [n.id, n]),
  ).values()];

  // Sync unread count to global UI store — uniquement si la valeur change,
  // sinon zustand persist re-déclenche les abonnés et boucle infiniment.
  const unreadCount = notifications.filter((n) => n.isUnread).length;
  useEffect(() => {
    setNotificationsCount((prev: number) => {
      if (prev === unreadCount) return prev;
      return unreadCount;
    });
  }, [unreadCount, setNotificationsCount]);

  const displayedNotifications = notifications.filter((n) =>
    filter === 'unread' ? n.isUnread : true
  );

  /**
   * Met à jour une notification déjà chargée sans invalider la requête :
   * un simple refetch ne rechargerait que la première page et perdrait les
   * pages suivantes (#295).
   */
  const patchCachedNotification = (
    id: string,
    patch: (item: NotificationItem) => NotificationItem,
  ) => {
    queryClient.setQueryData<NotificationsData>(['notifications'], (old) => {
      if (!old) return old;
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          notifications: page.notifications.map((item) => (item.id === id ? patch(item) : item)),
        })),
      };
    });
  };

  const patchAllCachedNotifications = (patch: (item: NotificationItem) => NotificationItem) => {
    queryClient.setQueryData<NotificationsData>(['notifications'], (old) => {
      if (!old) return old;
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          notifications: page.notifications.map(patch),
        })),
      };
    });
  };

  const handleAction = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'accept' | 'decline' }) =>
      notificationService.handleInviteAction(id, action),
    onSuccess: (_data, { id }) => {
      // L'action n'est plus rejouable et la notification est traitée.
      patchCachedNotification(id, (item) => ({ ...item, isUnread: false, actionable: false }));
      void queryClient.invalidateQueries({ queryKey: followKeys.all });
    },
  });

  const markAllRead = useMutation({
    mutationFn: notificationService.markAllAsRead,
    onSuccess: () => {
      patchAllCachedNotifications((item) => ({ ...item, isUnread: false }));
    },
  });

  const toggleReadState = useMutation({
    mutationFn: ({ id, isUnread }: { id: string; isUnread: boolean }) =>
      notificationService.updateReadStatus(id, isUnread),
    onSuccess: (_data, { id, isUnread }) => {
      patchCachedNotification(id, (item) => ({ ...item, isUnread }));
    },
  });

  return {
    filter,
    setFilter,
    displayedNotifications,
    isLoading,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    handleAction: (id: string, action: 'accept' | 'decline') =>
      handleAction.mutate({ id, action }),
    markAllRead: () => markAllRead.mutate(),
    toggleReadState: (id: string) => {
      const target = notifications.find((n) => n.id === id);
      if (target) {
        toggleReadState.mutate({ id, isUnread: !target.isUnread });
      }
    },
  };
}
