import { useState, useEffect } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { searchService } from '@/src/services/searchService';
import { useAppStore } from '@/src/stores/useAppStore';
import type { SearchResults, SearchType } from '@/src/types/search';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 350;
const PAGE_SIZE = 20;

const emptyResults: SearchResults = { users: [], posts: [], tribes: [] };
const categories = ['users', 'posts', 'tribes'] as const;

function mergePages(pages: SearchResults[]): SearchResults {
  const users: SearchResults['users'] = [];
  const posts: SearchResults['posts'] = [];
  const tribes: SearchResults['tribes'] = [];
  const seen = { users: new Set<string>(), posts: new Set<string>(), tribes: new Set<string>() };
  for (const page of pages) {
    for (const user of page.users) {
      if (!seen.users.has(user.id)) { seen.users.add(user.id); users.push(user); }
    }
    for (const post of page.posts) {
      if (!seen.posts.has(post.id)) { seen.posts.add(post.id); posts.push(post); }
    }
    for (const tribe of page.tribes) {
      if (!seen.tribes.has(tribe.id)) { seen.tribes.add(tribe.id); tribes.push(tribe); }
    }
  }
  return { users, posts, tribes };
}

export function useSearch(query: string, type: SearchType = 'all') {
  const [debouncedQuery, setDebouncedQuery] = useState(query.trim());

  useEffect(() => {
    const trimmed = query.trim();
    const timer = setTimeout(() => setDebouncedQuery(trimmed), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const enabled = isAuthenticated && debouncedQuery.length >= MIN_QUERY_LENGTH;

  const result = useInfiniteQuery<SearchResults>({
    queryKey: ['search', debouncedQuery, type],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => searchService.search(
      debouncedQuery,
      type,
      PAGE_SIZE,
      typeof pageParam === 'number' ? pageParam : 0,
    ),
    getNextPageParam: (lastPage, pages) => (
      categories.some((key) => lastPage[key].length >= PAGE_SIZE)
        ? pages.length * PAGE_SIZE
        : undefined
    ),
    enabled,
    staleTime: 1000 * 60,
  });

  const data = result.data ? mergePages(result.data.pages) : emptyResults;

  return {
    data,
    query: debouncedQuery,
    hasQuery: enabled,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    error: result.error,
    hasNextPage: result.hasNextPage,
    fetchNextPage: result.fetchNextPage,
    isFetchingNextPage: result.isFetchingNextPage,
    refetch: result.refetch,
  };
}
