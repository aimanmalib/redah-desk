import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);

export async function command(
  root: string,
  executable: string,
  args: string[],
  options: { test?: boolean; signal?: AbortSignal } = {},
) {
  try {
    const result = await execute(executable, args, {
      cwd: root,
      env: options.test
        ? { ...process.env, NODE_ENV: "test", NO_COLOR: "1" }
        : process.env,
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
