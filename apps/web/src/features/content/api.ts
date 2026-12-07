"use client";

import type { ContentResource } from "@typinglab/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { apiPage, apiRequest, apiSend } from "@/lib/api-client";

import { resourceById, type OptionSource } from "./lib/resources";

/** Admin content queries. Every write refreshes the admin lists and the public academy. */
export const contentKeys = {
  root: ["admin-content"] as const,
  list: (resource: ContentResource, page: number, q: string, courseId: string) =>
    ["admin-content", resource, page, q, courseId] as const,
  options: (source: OptionSource) => ["admin-content", "options", source] as const,
};

const PAGE_SIZE = 20;
type Item = Record<string, unknown>;

export function useContentList(
  resource: ContentResource,
  { page, q, courseId }: { page: number; q: string; courseId: string },
) {
  const def = resourceById(resource);
  return useQuery({
    queryKey: contentKeys.list(resource, page, q, courseId),
    queryFn: async ({ signal }) => {
      if (!def.paged) {
        const items = await apiRequest(`/admin/content/${resource}`, z.array(def.schema), {
          signal,
        });
        return { items, pagination: null };
      }
      return apiPage(`/admin/content/${resource}`, def.schema, {
        signal,
        query: {
          page,
          pageSize: PAGE_SIZE,
          ...(q ? { q } : {}),
          ...(courseId && resource === "lessons" ? { courseId } : {}),
        },
      });
    },
    placeholderData: keepPreviousData,
  });
}

/** Choices for reference fields (language, course, fixed passage). */
export function useContentOptions(source: OptionSource) {
  return useQuery({
    queryKey: contentKeys.options(source),
    queryFn: async ({ signal }): Promise<{ value: string; label: string }[]> => {
      const def = resourceById(source);
      const items: Item[] = def.paged
        ? (
            await apiPage(`/admin/content/${source}`, def.schema, {
              signal,
              query: { pageSize: 100 },
            })
          ).items
        : await apiRequest(`/admin/content/${source}`, z.array(def.schema), { signal });
      return items.map((item) => ({ value: def.key(item), label: def.title(item) }));
    },
    staleTime: 60_000,
  });
}

export function useSaveContent(resource: ContentResource) {
  const queryClient = useQueryClient();
  const def = resourceById(resource);
  return useMutation({
    mutationFn: ({ key, body }: { key: string | null; body: Item }) =>
      key === null
        ? apiRequest(`/admin/content/${resource}`, def.schema, { method: "POST", body })
        : apiRequest(`/admin/content/${resource}/${key}`, def.schema, { method: "PATCH", body }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: contentKeys.root });
      // Public academy and exam pages show the change at once.
      await queryClient.invalidateQueries();
    },
  });
}

export function useDeleteContent(resource: ContentResource) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => apiSend(`/admin/content/${resource}/${key}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
