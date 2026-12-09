import { useEffect } from 'react';

export function useClampPage(
  page: number,
  setPage: (page: number) => void,
  totalPages: number | undefined,
) {
  useEffect(() => {
    if (totalPages !== undefined && page > totalPages) {
      setPage(Math.max(1, totalPages));
    }
  }, [page, setPage, totalPages]);
}
