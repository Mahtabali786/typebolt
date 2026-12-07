"use client";

import type { Relationship } from "@typinglab/shared";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";

import { useSocialAction } from "../api";
import { relationshipActions, relationshipStatus } from "../lib/relationship";

/** Friend and block buttons for someone else's profile. */
export function ProfileActions({
  username,
  relationship,
}: {
  username: string;
  relationship: Relationship;
}) {
  const social = useSocialAction();
  const status = relationshipStatus(relationship);
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      {status && <span className="text-xs font-medium text-fg-muted">{status}</span>}
      <div className="flex flex-wrap gap-2">
        {relationshipActions(relationship).map((button) => (
          <Button
            key={button.action}
            variant={button.variant}
            className="h-8 text-xs"
            pending={social.isPending && social.variables.action === button.action}
            disabled={social.isPending}
            onClick={() => {
              if (button.confirm && !window.confirm(button.confirm)) return;
              social.mutate({ action: button.action, username });
            }}
          >
            {button.label}
          </Button>
        ))}
      </div>
      {social.error && (
        <p role="alert" className="text-xs text-error">
          {errorMessage(social.error)}
        </p>
      )}
    </div>
  );
}
