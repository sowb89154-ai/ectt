export type MessageChannel = "general" | "prive" | "pole" | "bureau";

export type RealtimeMessage = {
  sender_id: string;
  recipient_id: string | null;
  department_id: string | null;
  board_only: boolean;
};

export function isMessageForChannel(
  message: RealtimeMessage,
  {
    channel,
    userId,
    peerId,
    departmentId,
  }: {
    channel: MessageChannel;
    userId: string;
    peerId: string | null;
    departmentId: string | null;
  },
) {
  if (channel === "prive") {
    return message.recipient_id === userId && message.sender_id === peerId;
  }
  if (message.recipient_id !== null) return false;
  if (channel === "bureau") return message.board_only;
  if (message.board_only) return false;
  if (channel === "pole") {
    return departmentId !== null && message.department_id === departmentId;
  }
  return message.department_id === null;
}

/** Seuls les messages reçus sont marqués comme lus par le membre connecté. */
export function messagesToMarkRead(
  messages: { id: string; sender_id: string }[],
  userId: string,
) {
  return messages.filter((message) => message.sender_id !== userId).map((message) => message.id);
}
