import { describe, expect, it } from "vitest";
import { isMessageForChannel, messagesToMarkRead, type RealtimeMessage } from "./message-realtime";

const base: RealtimeMessage = {
  sender_id: "sender",
  recipient_id: null,
  department_id: null,
  board_only: false,
};

describe("routage des messages en temps réel", () => {
  it("accepte uniquement le message privé du destinataire et du correspondant ouverts", () => {
    const message = { ...base, recipient_id: "me" };
    const context = { channel: "prive" as const, userId: "me", peerId: "sender", departmentId: null };
    expect(isMessageForChannel(message, context)).toBe(true);
    expect(isMessageForChannel(message, { ...context, peerId: "someone-else" })).toBe(false);
    expect(isMessageForChannel(message, { ...context, userId: "someone-else" })).toBe(false);
  });

  it("sépare le canal général, le pôle et le bureau", () => {
    const general = { channel: "general" as const, userId: "me", peerId: null, departmentId: "pole-a" };
    const pole = { ...general, channel: "pole" as const };
    const bureau = { ...general, channel: "bureau" as const };
    expect(isMessageForChannel(base, general)).toBe(true);
    expect(isMessageForChannel({ ...base, department_id: "pole-a" }, general)).toBe(false);
    expect(isMessageForChannel({ ...base, department_id: "pole-a" }, pole)).toBe(true);
    expect(isMessageForChannel({ ...base, department_id: "pole-b" }, pole)).toBe(false);
    expect(isMessageForChannel({ ...base, board_only: true }, bureau)).toBe(true);
    expect(isMessageForChannel(base, bureau)).toBe(false);
  });
});

describe("accusés de lecture", () => {
  it("marque uniquement les messages reçus et jamais ceux envoyés", () => {
    const messages = [
      { id: "received-1", sender_id: "other" },
      { id: "sent", sender_id: "me" },
      { id: "received-2", sender_id: "another" },
    ];
    expect(messagesToMarkRead(messages, "me")).toEqual(["received-1", "received-2"]);
    expect(messagesToMarkRead(messages, "other")).toEqual(["sent", "received-2"]);
  });
});
