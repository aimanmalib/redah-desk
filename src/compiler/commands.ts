import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);

export function commandEnvironment(test = false): Record<string, string> {
  const inherited = { ...process.env };
  const fromNext = inherited.NEXT_RUNTIME !== undefined;
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(inherited)) {
    if (
      value === undefined ||
      key === "NEXT_RUNTIME" ||
      key.startsWith("__NEXT_") ||
      key.startsWith("NEXT_PRIVATE_")
    ) {
      continue;
    }
    // Next sets the listener port and defaults NODE_ENV when it starts.
    if (
      fromNext &&
      (key === "PORT" ||
        key === "NEXT_DEPLOYMENT_ID" ||
        key === "NEXT_CPU_PROF_DIR" ||
        (key === "NODE_ENV" && value !== "test"))
    ) {
      continue;
    }
    env[key] = value;
  }
  if (test) {
    env.NODE_ENV = "test";
    env.NO_COLOR = "1";
  }
  return env;
}

export async function command(
  root: string,
  executable: string,
  args: string[],
  options: { test?: boolean; signal?: AbortSignal } = {},
) {
  try {
    const result = await execute(executable, args, {
      cwd: root,
      // Next's ambient ProcessEnv requires NODE_ENV, but Node supports omitting it.
      env: commandEnvironment(options.test) as NodeJS.ProcessEnv,
      signal: options.signal,
      maxBuffer: 8 * 1024 * 1024,
      shell: process.platform === "win32" && executable === "npm",
    });
    return {
      ok: true,
      stdout: result.stdout,
      output: result.stdout + result.stderr,
    };
  } catch (error) {
    const detail = error as Error & { stdout?: string; stderr?: string };
    return {
      ok: false,
      stdout: detail.stdout ?? "",
      output: (detail.stdout ?? "") + (detail.stderr ?? "") || detail.message,
    };
  }
}

export async function git(root: string, ...args: string[]) {
  const result = await command(root, "git", args);
  if (!result.ok) throw new Error(result.output.trim());
  return result.stdout;
}

export async function runTests(root: string, signal: AbortSignal) {
  const result = await command(root, "npm", ["test"], { test: true, signal });
  const summary = /^\s*Tests\s+(.+)$/m.exec(result.output)?.[1] ?? "";
  const passed = Number(/(\d+) passed/.exec(summary)?.[1] ?? 0);
  const total = Number(/\((\d+)\)/.exec(summary)?.[1] ?? passed);
  return { ...result, passed, total };
}
