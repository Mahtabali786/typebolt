"use client";

import type { ContentResource } from "@typinglab/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useContentList, useContentOptions } from "../api";
import { RESOURCES, resourceById } from "../lib/resources";
import { ContentEditor } from "./content-editor";

type Selection =
  { mode: "none" } | { mode: "new" } | { mode: "edit"; item: Record<string, unknown> };

function ResourcePanel({ resource }: { resource: ContentResource }) {
  const def = resourceById(resource);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [courseId, setCourseId] = useState("");
  const [selection, setSelection] = useState<Selection>({ mode: "none" });
  const list = useContentList(resource, { page, q, courseId });
  const courses = useContentOptions("courses");

  const pagination = list.data?.pagination ?? null;
  const selectedKey = selection.mode === "edit" ? def.key(selection.item) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section aria-label={def.label} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {def.paged && (
            <input
              type="search"
              placeholder={`Search ${def.label.toLowerCase()}`}
              aria-label={`Search ${def.label.toLowerCase()}`}
              className="h-9 min-w-40 flex-1 rounded-lg border border-border bg-surface px-3 text-sm"
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
            />
          )}
          {resource === "lessons" && (
            <select
              aria-label="Course"
              className="h-9 rounded-lg border border-border bg-surface px-2.5 text-sm"
              value={courseId}
              onChange={(event) => {
                setCourseId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All courses</option>
              {courses.data?.map((course) => (
                <option key={course.value} value={course.value}>
                  {course.label}
                </option>
              ))}
            </select>
          )}
          <Button
            className="h-9"
            onClick={() => {
              setSelection({ mode: "new" });
            }}
          >
            New {def.singular}
          </Button>
        </div>

        {list.isPending ? (
          <p className="flex items-center gap-2 text-sm text-fg-muted">
            <Spinner /> Loading…
          </p>
        ) : list.isError ? (
          <p className="text-sm text-error">{errorMessage(list.error)}</p>
        ) : list.data.items.length === 0 ? (
          <p className="text-sm text-fg-muted">Nothing here yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-(--radius-card) border border-border bg-surface">
            {list.data.items.map((item) => {
              const key = def.key(item);
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={cx(
                      "flex w-full flex-col items-start px-4 py-2.5 text-start hover:bg-surface-muted",
                      key === selectedKey && "bg-accent-soft",
                    )}
                    onClick={() => {
                      setSelection({ mode: "edit", item });
                    }}
                  >
                    <span className="text-sm font-medium">{def.title(item)}</span>
                    <span className="text-xs text-fg-muted">{def.subtitle(item)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-fg-muted">
            <Button
              variant="ghost"
              className="h-8"
              disabled={page <= 1}
              onClick={() => {
                setPage(page - 1);
              }}
            >
              ← Previous
            </Button>
            <span>
              Page {pagination.page} of {pagination.totalPages} · {pagination.totalItems} items
            </span>
            <Button
              variant="ghost"
              className="h-8"
              disabled={page >= pagination.totalPages}
              onClick={() => {
                setPage(page + 1);
              }}
            >
              Next →
            </Button>
          </div>
        )}
      </section>

      <section
        aria-label="Editor"
        className="rounded-(--radius-card) border border-border bg-surface p-5"
      >
        {selection.mode === "none" ? (
          <p className="text-sm text-fg-muted">
            Choose an item to edit, or create a new {def.singular}. Every change is validated,
            recorded in the audit log and visible to learners immediately.
          </p>
        ) : (
          <ContentEditor
            key={selection.mode === "edit" ? def.key(selection.item) : "new"}
            def={def}
            item={selection.mode === "edit" ? selection.item : null}
            onDone={() => {
              setSelection({ mode: "none" });
            }}
          />
        )}
      </section>
    </div>
  );
}

/** Admin-only management of courses, lessons, passages, word sets, exams and languages. */
export function ContentManager() {
  const [resource, setResource] = useState<ContentResource>("courses");
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Content management</h1>
          <p className="text-sm text-fg-muted">
            Academy lessons, passages, word sets, difficulty, languages and examination templates.
          </p>
        </div>
        <div className="overflow-x-auto">
          <SegmentedControl
            label="Content type"
            value={resource}
            options={RESOURCES.map((def) => ({ value: def.id, label: def.label }))}
            onChange={setResource}
          />
        </div>
      </header>
      <ResourcePanel key={resource} resource={resource} />
    </div>
  );
}
