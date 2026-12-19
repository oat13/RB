// A Workers Builds project may have only a deploy command. Build Vinext
// before Wrangler resolves the virtual entry and the generated assets.
if (process.env.WORKERS_CI === "1") {
  process.argv = [process.execPath, "run-framework.mjs", "build"];
  await import("./run-framework.mjs");
}
