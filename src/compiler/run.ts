import { existsSync } from "node:fs";
import { join } from "node:path";
import { readCompilerConfig } from "./config";
import type { Db } from "../db";
import { runTests } from "./commands";
import { fakeRunner } from "./fake/runner";
import {
  decisionPath,
  register,
  registry,
  restore,
  snapshot,
  validateChanges,
} from "./files";
import { playbookId, playbookPaths, type CompileInput } from "./input";
import { buildPrompt } from "./prompt";
import { commitPlaybook } from "./pr";
import { codexRunner, type Runner } from "./runner";
import { createRun, getRun } from "./store";

export interface CompileOptions {
  root?: string;
  runner?: Runner;
  test?: typeof runTests;
  commit?: typeof commitPlaybook;
  openPr?: boolean;
  timeoutSeconds?: number;
}

export function beginCompile(db: Db, input: CompileInput, root: string) {
  const type = input.records[0].type;
  const id = playbookId(type);
  return db
    .transaction(() => {
      if (
        db.prepare("SELECT 1 FROM compile_runs WHERE status = 'running'").get()
      ) {
        throw new Error("A compile is already running");
      }
      if (
        registry(root).some((entry) => entry.id === id) ||
        [...playbookPaths(id), decisionPath(id)].some((path) =>
          existsSync(join(root, path)),
        )
      ) {
        throw new Error(`Playbook already exists: ${id}`);
      }
      return createRun(db, type);
    })
    .immediate();
}

function checkFiles(
  root: string,
  run: ReturnType<typeof createRun>,
  before: ReturnType<typeof snapshot>,
  id: string,
) {
  try {
    return validateChanges(before, snapshot(root), id);
  } catch (error) {
    run.log.add("file_guard", String(error), "failed");
    throw error;
  }
}

async function streamTurn(
  runner: Runner,
  prompt: string,
  options: Parameters<Runner["run"]>[1],
  run: ReturnType<typeof createRun>,
) {
  const record = run.events(options.root);
  try {
    for await (const event of runner.run(prompt, options)) {
      options.signal.throwIfAborted();
      record(event);
    }
    options.signal.throwIfAborted();
  } catch (error) {
    if (options.signal.aborted)
      throw new Error("Compile timed out", { cause: error });
    throw error;
  }
}

async function generateAndTest(
  root: string,
  input: CompileInput,
  run: ReturnType<typeof createRun>,
  before: ReturnType<typeof snapshot>,
  options: CompileOptions,
) {
  const runner =
    options.runner ??
    (process.env.REDAH_FAKE_MODEL === "1" ? fakeRunner : codexRunner);
  const test = options.test ?? runTests;
  const signal = AbortSignal.timeout(
    (options.timeoutSeconds ?? readCompilerConfig(root).compile_timeout_s) *
      1000,
  );
  const prompt = buildPrompt(root, input);
  let retry = "";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await streamTurn(runner, prompt + retry, { root, input, signal }, run);
    const id = playbookId(input.records[0].type);
    const files = checkFiles(root, run, before, id);
    run.log.add("file_guard", "Only the two playbook files changed");
    const step = run.log.add("tests", "npm test", "running");
    const result = await test(root, signal);
    run.log.update(
      step,
      `npm test ${result.passed}/${result.total}`,
      result.ok ? "passed" : "failed",
    );
    if (!signal.aborted) checkFiles(root, run, before, id);
    const failure = signal.aborted
      ? "Compile timed out"
      : "npm test failed after retry";
    if (signal.aborted || attempt === 1 || result.ok) {
      return {
        files,
        result,
        error: signal.aborted || !result.ok ? failure : undefined,
      };
    }
    retry = `\n\nThe first attempt failed npm test. Fix only the two allowed files. Test output:\n${result.output}`;
  }
  throw new Error("No compile attempt ran");
}

export function compile(
  db: Db,
  input: CompileInput,
  options: CompileOptions = {},
) {
  const root = options.root ?? process.cwd();
  const run = beginCompile(db, input, root);
  const id = playbookId(input.records[0].type);

  async function finish() {
    let before: ReturnType<typeof snapshot> | undefined;
    let tests: { passed: number; total: number } | undefined;
    let branch: Awaited<ReturnType<typeof commitPlaybook>> | undefined;
    try {
      before = snapshot(root);
      const generated = await generateAndTest(
        root,
        input,
        run,
        before,
        options,
      );
      tests = generated.result;
      if (generated.error) throw new Error(generated.error);
      register(root, id, input);
      run.log.add("registry", `${id} registered (disabled)`);
      branch = await (options.commit ?? commitPlaybook)(
        root,
        id,
        input,
        options.openPr ?? readCompilerConfig(root).open_pr,
      );
      run.log.add("branch", branch.message);
      run.finish(generated.files, tests);
    } catch (error) {
      let message = error instanceof Error ? error.message : String(error);
      try {
        if (before) restore(root, before, snapshot(root));
      } catch (restoreError) {
        message += `; restore failed: ${String(restoreError)}`;
      }
      run.log.add("compile", message, "failed");
      run.finish([], tests, message);
    }
    return { run: getRun(db, run.id)!, branch };
  }

  return {
    runId: run.id,
    completion: new Promise<void>((resolve) => setImmediate(resolve)).then(
      finish,
    ),
  };
}
