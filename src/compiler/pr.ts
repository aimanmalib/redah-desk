import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { command, git } from "./commands";
import { decisionPath, register, registryPath } from "./files";
import { playbookPaths, type CompileInput } from "./input";

export async function commitPlaybook(
  root: string,
  id: string,
  input: CompileInput,
  openPr: boolean,
) {
  const prefix = `playbook/${id}-`;
  const refs = await git(
    root,
    "for-each-ref",
    "--format=%(refname:short)",
    "refs/heads",
    "refs/remotes",
  );
  const existing = refs
    .split("\n")
    .map((ref) => ref.slice(ref.indexOf(prefix)));
  let n = 1;
  while (existing.includes(prefix + n)) n += 1;
  const branch = prefix + n;
  const temp = mkdtempSync(join(tmpdir(), "redah-playbook-"));
  const worktree = join(temp, "worktree");
  let added = false;
  try {
    await git(root, "worktree", "add", "--detach", worktree, "HEAD");
    added = true;
    for (const file of playbookPaths(id)) {
      const target = join(worktree, file);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(root, file), target);
    }
    register(worktree, id, input);
    await git(
      worktree,
      "add",
      "--",
      ...playbookPaths(id),
      registryPath,
      decisionPath(id),
    );
    await git(worktree, "commit", "-m", `Add ${id} playbook pending approval`);
    await git(worktree, "branch", branch);
    const diff = await git(worktree, "show", "--format=", "HEAD");
    if (openPr) {
      const gh = await command(root, "gh", ["--version"]);
      if (gh.ok) {
        const push = await command(root, "git", [
          "push",
          "-u",
          "origin",
          branch,
        ]);
        if (push.ok) {
          const pr = await command(root, "gh", [
            "pr",
            "create",
            "--head",
            branch,
            "--title",
            `Add ${id} playbook`,
            "--body",
            "Generated from a bulletin. Disabled pending acceptance and desk approval.",
          ]);
          if (pr.ok)
            return {
              branch,
              pullRequest: pr.stdout.trim(),
              message: `${branch}: ${pr.stdout.trim()}`,
            };
        }
      }
    }
    console.log(diff);
    return {
      branch,
      pullRequest: null,
      message: openPr ? `${branch}: pull request not opened` : branch,
    };
  } finally {
    if (added) await git(root, "worktree", "remove", "--force", worktree);
    rmSync(temp, { recursive: true, force: true });
  }
}
