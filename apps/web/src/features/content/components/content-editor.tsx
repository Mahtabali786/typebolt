"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Toggle } from "@/components/ui/toggle";
import { ApiError, errorMessage } from "@/lib/api-client";

import { useContentOptions, useDeleteContent, useSaveContent } from "../api";
import {
  FormError,
  toFormValues,
  toPayload,
  type FieldDef,
  type FormValues,
  type ResourceDef,
} from "../lib/resources";

const selectClasses =
  "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-fg hover:border-fg-subtle";

function SelectField({
  field,
  value,
  error,
  onChange,
}: {
  field: FieldDef;
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
}) {
  const loaded = useContentOptions(field.optionsFrom ?? "languages");
  const options = field.optionsFrom
    ? (loaded.data ?? [])
    : (field.options ?? []).map((option) => ({ value: option, label: option }));
  const id = `field-${field.name}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {field.label}
      </label>
      <select
        id={id}
        className={selectClasses}
        value={value}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        {(field.nullable === true || value === "") && (
          <option value="">{field.nullable ? "None" : "Choose…"}</option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      ) : (
        field.hint && <p className="text-xs text-fg-muted">{field.hint}</p>
      )}
    </div>
  );
}

/** First error per top-level field; nested paths (exercises.0.config) go to their field. */
function topLevelErrors(errors: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [path, message] of Object.entries(errors)) {
    const [field = "", ...rest] = path.split(".");
    if (!(field in result))
      result[field] = rest.length > 0 ? `${rest.join(".")}: ${message}` : message;
  }
  return result;
}

/** Creates or edits one content item; the server validates and audits every save. */
export function ContentEditor({
  def,
  item,
  onDone,
}: {
  def: ResourceDef;
  /** Null to create a new item. */
  item: Record<string, unknown> | null;
  onDone: () => void;
}) {
  const [values, setValues] = useState<FormValues>(() => toFormValues(def, item ?? def.blank));
  const [localError, setLocalError] = useState<FormError | null>(null);
  const save = useSaveContent(def.id);
  const remove = useDeleteContent(def.id);
  const key = item ? def.key(item) : null;

  const serverErrors =
    save.error instanceof ApiError ? topLevelErrors(save.error.fieldErrors()) : {};
  const errorFor = (name: string) =>
    localError?.field === name ? localError.message : serverErrors[name];

  const set = (name: string, value: string | boolean) => {
    setValues((current) => ({ ...current, [name]: value }));
  };

  const submit = () => {
    setLocalError(null);
    try {
      const body = toPayload(def, values, key === null ? "create" : "update");
      save.mutate({ key, body }, { onSuccess: onDone });
    } catch (error) {
      if (error instanceof FormError) setLocalError(error);
      else throw error;
    }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {key === null ? `New ${def.singular}` : `Edit ${def.singular}`}
        </h2>
        <Button variant="ghost" className="h-8 text-xs" onClick={onDone}>
          Close
        </Button>
      </div>

      {def.fields.map((field) => {
        const value = values[field.name];
        const error = errorFor(field.name);
        const disabled = key !== null && field.createOnly === true;
        switch (field.kind) {
          case "boolean":
            return (
              <div key={field.name} className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">{field.label}</span>
                <Toggle
                  label={field.label}
                  checked={value === true}
                  onChange={(checked) => {
                    set(field.name, checked);
                  }}
                />
              </div>
            );
          case "select":
            return (
              <SelectField
                key={field.name}
                field={field}
                value={typeof value === "string" ? value : ""}
                error={error}
                onChange={(next) => {
                  set(field.name, next);
                }}
              />
            );
          case "textarea":
          case "lines":
          case "json":
            return (
              <TextAreaField
                key={field.name}
                label={field.label}
                hint={field.hint}
                error={error}
                value={typeof value === "string" ? value : ""}
                rows={field.kind === "json" ? 14 : field.kind === "textarea" ? 6 : 4}
                className={field.kind === "json" ? "font-mono text-xs" : undefined}
                spellCheck={field.kind === "textarea"}
                onChange={(event) => {
                  set(field.name, event.target.value);
                }}
              />
            );
          default:
            return (
              <TextField
                key={field.name}
                label={field.label}
                hint={field.hint}
                error={error}
                disabled={disabled}
                inputMode={field.kind === "number" ? "decimal" : undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(event) => {
                  set(field.name, event.target.value);
                }}
              />
            );
        }
      })}

      {save.isError && <Alert tone="error">{errorMessage(save.error)}</Alert>}
      {remove.isError && <Alert tone="error">{errorMessage(remove.error)}</Alert>}

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="submit" pending={save.isPending}>
          {key === null ? `Create ${def.singular}` : "Save changes"}
        </Button>
        {key !== null && (
          <Button
            variant="danger"
            pending={remove.isPending}
            onClick={() => {
              if (window.confirm(`Delete this ${def.singular}? This can't be undone.`)) {
                remove.mutate(key, { onSuccess: onDone });
              }
            }}
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
