import { setRegisteredEnabled } from "./set-enabled";

const [id, enabled] = process.argv.slice(2);
setRegisteredEnabled(id, enabled === "true").catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
