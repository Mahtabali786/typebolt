"use client";

import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { LoadError, SaveStatus, SettingsPage, SettingsSkeleton } from "./settings-ui";

/**
 * Shell for auto-saving settings pages: loading and error states, the save indicator,
 * and a typed `save(partial)` for the controls.
 */
export function AutoSavePage<TData, TInput>({
  title,
  description,
  query,
  mutation,
  children,
}: {
  title: string;
  description: string;
  query: UseQueryResult<TData>;
  mutation: UseMutationResult<TData, Error, TInput>;
  children: (data: TData, save: (input: TInput) => void) => ReactNode;
}) {
  return (
    <SettingsPage
      title={title}
      description={description}
      status={
        query.data !== undefined && (
          <SaveStatus
            isPending={mutation.isPending}
            isSuccess={mutation.isSuccess}
            error={mutation.error}
          />
        )
      }
    >
      {query.isPending ? (
        <SettingsSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        children(query.data, (input) => {
          mutation.mutate(input);
        })
      )}
    </SettingsPage>
  );
}
