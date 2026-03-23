/**
 * TanStack Query Client Setup
 */

import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes - data doesn't change frequently
      gcTime: 1000 * 60 * 30, // 30 minutes cache
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});
