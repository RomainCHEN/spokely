import type { Pause, ScoreGroup } from "./types";
import { prosodyFromGroup, type TtsProsody } from "./tts-prosody";
import { ttsLinkHints } from "./tts";
import { splitSpeechText, TTS_REQUEST_MAX } from "@/lib/speech";

export interface PlaybackChunk {
  text: string;
  paragraphIndex?: number;
  prosody?: TtsProsody;
  pause?: Pause;
  hints?: string[];
}

export function groupText(group: ScoreGroup): string {
  return group.tokens.map((token) => token.text).join(" ");
}

/**
 * One TTS request per breath group, carrying that group's own prosody and link
 * hints. A group that somehow exceeds the provider's request limit is split as a
 * defensive fallback; the prosody hint applies to its first piece and the pause
 * to its last piece.
 */
export function groupChunks(groups: ScoreGroup[], paragraphIndex?: number): PlaybackChunk[] {
  return groups.flatMap((group) => {
    const text = groupText(group);
    const prosody = prosodyFromGroup(group);
    const hints = ttsLinkHints([group]);
    if (text.length <= TTS_REQUEST_MAX) {
      return [{ text, paragraphIndex, prosody, pause: group.pause, hints }];
    }
    const parts = splitSpeechText(text);
    const last = parts.length - 1;
    return parts.map((part, index) => ({
      text: part,
      paragraphIndex,
      prosody: index === 0 ? prosody : undefined,
      pause: index === last ? group.pause : ("none" as Pause),
      hints: index === 0 ? hints : [],
    }));
  });
}
