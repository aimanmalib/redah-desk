import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function packagesMatch() {
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  try {
    const installed = JSON.parse(
      readFileSync("node_modules/.package-lock.json", "utf8"),
    );
    return Object.entries(lock.packages).every(([name, entry]) => {
      if (!name) return true;
      const actual = installed.packages[name];
      if (!actual) return Boolean(entry.optional);
      return actual.version === entry.version && existsSync(name);
    });
  } catch {
    return false;
  }
}

function requiredFiles(card) {
  const body = readFileSync(join("cards", card), "utf8");
  const sections = body.matchAll(
    /^(?:Test files that must exist|Also required)[^\n]*?(?::[ \t]*)([^\n]*(?:\n[ \t]+[^\n]*)*)/gm,
  );
  return Array.from(sections).flatMap(([, section]) =>
    Array.from(section.matchAll(/`([^\s`]+\.[\w]+)`/g), ([, file]) => file),
  );
}

function checkCommand(args, timeout) {
  const result = spawnSync("npm", args, {
    stdio: "inherit",
    timeout,
    shell: process.platform === "win32",
  });
  if (result.error?.code === "ETIMEDOUT")
    return `npm ${args.join(" ")} timed out.`;
  if (result.status !== 0) return `npm ${args.join(" ")} failed.`;
}

function report(failures) {
  if (failures.length === 0) {
    console.log("GREEN");
    return;
  }
  console.error("RED:");
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
}

function gate(id) {
  if (!packagesMatch()) {
    return report([
      "packages changed on main: run npm ci, then the gate again",
    ]);
  }
  const card = readdirSync("cards").find(
    (name) => name.split("-")[0] === id && name.endsWith(".md"),
  );
  if (!card) return report(["Pass an existing card ID to the gate."]);
  const failures = [
    checkCommand(["run", "verify"], 300_000),
    checkCommand(["run", "build"]),
    ...requiredFiles(card)
      .filter((file) => !existsSync(file))
      .map((file) => `Required file ${file} is missing.`),
  ].filter(Boolean);
  const status = spawnSync("git", ["status", "--short"], { encoding: "utf8" });
  if (status.status !== 0) failures.push("Git status could not be checked.");
  else if (status.stdout.trim())
    failures.push("Git working tree is not clean.");
  report(failures);
}

gate(process.argv[2]);
