"use client";

import { AVATAR_MAX_BYTES, AVATAR_MIME_TYPES, type CurrentUser } from "@typinglab/shared";
import { useRef, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";

import { useRemoveAvatar, useUploadAvatar } from "../api";

/** Client-side pre-checks mirror the server's (which re-validates the real file signature). */
function checkFile(file: File): string | null {
  if (!(AVATAR_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "Choose a PNG, JPEG or WebP image.";
  }
  if (file.size > AVATAR_MAX_BYTES) return "Images must be 1 MB or smaller.";
  return null;
}

export function AvatarUploader({ user }: { user: CurrentUser }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const [localError, setLocalError] = useState<string | null>(null);
  const error =
    localError ??
    (upload.error ? errorMessage(upload.error) : remove.error ? errorMessage(remove.error) : null);

  return (
    <div className="flex items-center gap-5 px-5 py-5">
      <Avatar name={user.profile.displayName} url={user.profile.avatarUrl} size="lg" />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept={AVATAR_MIME_TYPES.join(",")}
            className="sr-only"
            aria-label="Upload a profile photo"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const problem = checkFile(file);
              setLocalError(problem);
              if (!problem) upload.mutate(file);
            }}
          />
          <Button
            variant="secondary"
            pending={upload.isPending}
            onClick={() => {
              input.current?.click();
            }}
          >
            {user.profile.avatarUrl ? "Change photo" : "Upload photo"}
          </Button>
          {user.profile.avatarUrl && (
            <Button
              variant="ghost"
              pending={remove.isPending}
              onClick={() => {
                setLocalError(null);
                remove.mutate();
              }}
            >
              Remove
            </Button>
          )}
        </div>
        {error ? (
          <p className="text-xs text-error" role="alert">
            {error}
          </p>
        ) : (
          <p className="text-xs text-fg-muted">
            PNG, JPEG or WebP, up to 1 MB. Location data is removed.
          </p>
        )}
      </div>
    </div>
  );
}
