export type SpeakMode = "auto" | "bg" | "en" | "off";
export type SpeakVoice = "auto" | "bg" | "en";

export const BG_VOICE = "Daria";
export const CYRILLIC = /[\u0400-\u04FF]/;

/** Whether to use the Bulgarian voice, given mode, tool override, and cleaned text. */
export function useBulgarianVoice(
  mode: SpeakMode,
  override: SpeakVoice | undefined,
  clean: string,
): boolean {
  const effective: SpeakMode =
    override === "bg" || override === "en"
      ? override
      : mode === "bg" || mode === "en"
        ? mode
        : "auto";
  return effective === "bg" || (effective === "auto" && CYRILLIC.test(clean));
}

/** Parse a persisted mode value; undefined when invalid. */
export function parseMode(value: unknown): SpeakMode | undefined {
  if (value === "auto" || value === "bg" || value === "en" || value === "off") return value;
  return undefined;
}