import { describe, expect, it } from "vitest";

import { relationshipActions, relationshipStatus } from "./relationship";

const actions = (relationship: Parameters<typeof relationshipActions>[0]) =>
  relationshipActions(relationship).map((button) => button.action);

describe("relationship actions", () => {
  it("offers the next step for each relationship", () => {
    expect(actions("self")).toEqual([]);
    expect(actions("none")).toEqual(["request", "block"]);
    expect(actions("request_sent")).toEqual(["decline", "block"]);
    expect(actions("request_received")).toEqual(["accept", "decline", "block"]);
    expect(actions("friends")).toEqual(["unfriend", "block"]);
    expect(actions("blocked")).toEqual(["unblock"]);
  });

  it("asks before blocking or unfriending", () => {
    const friends = relationshipActions("friends");
    expect(friends.every((button) => button.confirm)).toBe(true);
    expect(relationshipStatus("none")).toBeNull();
    expect(relationshipStatus("friends")).toBe("Friends");
  });
});
