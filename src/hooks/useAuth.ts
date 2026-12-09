import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ApiResponse, AuthUser } from '@/types/api';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;

export function useAuth() {
  const queryClient = useQueryClient();

  const { data: user, isLoading, isError } = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ user: AuthUser }>>('/auth/me');
      return res.data.data.user;
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const hasPermission = (permission: string): boolean => {
    return user?.permissions.includes(permission) ?? false;
  };

  const logout = async (): Promise<void> => {
    await api.post('/auth/logout');
    queryClient.setQueryData(AUTH_QUERY_KEY, null);
    await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
  };

  return {
    user: isError ? null : (user ?? null),
    isLoading,
    isAuthenticated: Boolean(user && !isError),
    hasPermission,
    logout,
  };
}
