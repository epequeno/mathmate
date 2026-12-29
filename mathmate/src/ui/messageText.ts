import type { Message, MessageSegment } from "../lib/types";

/** Plain text of a message: content parts when present, else content segments. */
export function messageToText(message: Message): string {
  const fromParts = message.content
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("\n");
  if (fromParts) return fromParts;

  return message.segments
    .filter(
      (segment): segment is Extract<MessageSegment, { type: "content" }> =>
        segment.type === "content",
    )
    .map((segment) => segment.text)
    .join("\n");
}
