import type { Relationship } from "@typinglab/shared";

import type { SocialAction } from "../api";

export interface ActionButton {
  action: SocialAction;
  label: string;
  variant: "primary" | "secondary" | "ghost";
  /** Asks before acting (it removes something). */
  confirm?: string;
}

const STATUS: Record<Relationship, string | null> = {
  self: null,
  none: null,
  friends: "Friends",
  request_sent: "Friend request sent",
  request_received: "Wants to be your friend",
  blocked: "Blocked",
};

/** What the viewer sees about their relationship with a profile's owner. */
export function relationshipStatus(relationship: Relationship): string | null {
  return STATUS[relationship];
}

/** The relationship buttons a profile offers, in display order. */
export function relationshipActions(relationship: Relationship): ActionButton[] {
  const block: ActionButton = {
    action: "block",
    label: "Block",
    variant: "ghost",
    confirm: "Block this user? They won't see your profile, race with you or send you requests.",
  };
  switch (relationship) {
    case "self":
      return [];
    case "none":
      return [{ action: "request", label: "Add friend", variant: "primary" }, block];
    case "request_sent":
      return [{ action: "decline", label: "Cancel request", variant: "secondary" }, block];
    case "request_received":
      return [
        { action: "accept", label: "Accept request", variant: "primary" },
        { action: "decline", label: "Decline", variant: "secondary" },
        block,
      ];
    case "friends":
      return [
        {
          action: "unfriend",
          label: "Remove friend",
          variant: "secondary",
          confirm: "Remove this friend?",
        },
        block,
      ];
    case "blocked":
      return [{ action: "unblock", label: "Unblock", variant: "secondary" }];
  }
}
