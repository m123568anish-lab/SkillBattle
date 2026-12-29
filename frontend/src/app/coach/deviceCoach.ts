// Only use a model already installed by the browser. Never start a model download.
type DeviceSession = {
  prompt(input: string, options: { signal: AbortSignal }): Promise<string>;
  destroy(): void;
};
type DeviceModel = {
  availability(): Promise<string>;
  create(options: { signal: AbortSignal }): Promise<DeviceSession>;
};
export async function deviceReply(message: string, cancel: AbortSignal) {
  const model = (window as Window & {LanguageModel?:DeviceModel}).LanguageModel;
  if (!model) return;
  let session: DeviceSession | undefined;
  try {
    const signal = AbortSignal.any([cancel, AbortSignal.timeout(14000)]);
    if (await model.availability() !== "available" || signal.aborted) return;
    session = await model.create({signal});
    const answer = await session.prompt(
      "Act as a placement tutor. Give a brief explanation, a worked example and an exercise. Do not invent student facts. Question: " + message, {signal}
    );
    return answer.trim();
  } catch {
    return;
  } finally {
    session?.destroy();
  }
}
