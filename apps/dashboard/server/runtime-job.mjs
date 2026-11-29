import { auditUrl, parseContract, verifyContract } from "@realitycheck/runtime";

process.once("message", async (input) => {
  try {
    const result =
      input.mode === "passive"
        ? await auditUrl(input.url)
        : await verifyContract(parseContract(input.source), {
            allowInteractions: input.allowInteractions,
          });
    process.send({ result });
  } catch (error) {
    process.send({
      error:
        error instanceof Error
          ? error.message
          : "Runtime verification stopped.",
    });
  } finally {
    process.disconnect();
  }
});
