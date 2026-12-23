"use client";

import { AVATAR_MIME_TYPES, type CurrentUser } from "@typinglab/shared";
import { useRef, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";

import { useRemoveAvatar, useUploadAvatar } from "../api";
import { PhotoDialog } from "./photo-dialog";

/** The chosen file's limit. What is uploaded is the cropped picture, well under the server's 1 MB. */
const MAX_FILE_BYTES = 20 * 1024 * 1024;

function checkFile(file: File): string | null {
  if (!(AVATAR_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "Choose a PNG, JPEG or WebP image.";
  }
  if (file.size > MAX_FILE_BYTES) return "Images must be 20 MB or smaller.";
  return null;
}

/** Loads a chosen file, turned the right way up; the browser reads its rotation. */
async function openPhoto(file: File): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return image;
  } catch (error) {
    URL.revokeObjectURL(image.src);
    throw error;
  }
}

export function AvatarUploader({ user }: { user: CurrentUser }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const [localError, setLocalError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const close = () => {
    if (photo) URL.revokeObjectURL(photo.src);
    setPhoto(null);
  };
  const uploadError = upload.error ? errorMessage(upload.error) : null;
  const error = localError ?? (remove.error ? errorMessage(remove.error) : null);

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
              if (problem) return;
              upload.reset();
              openPhoto(file).then(setPhoto, () => {
                setLocalError("That image couldn't be opened. Try another one.");
              });
            }}
          />
          <Button
            variant="secondary"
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
            PNG, JPEG or WebP. You can position it next. Location data is removed.
          </p>
        )}
      </div>
      {photo && (
        <PhotoDialog
          image={photo}
          pending={upload.isPending}
          error={uploadError}
          onClose={close}
          onSave={(cropped) => {
            upload.mutate(cropped, { onSuccess: close });
          }}
        />
      )}
    </div>
  );
}
