import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import path from "node:path";

const GO_FORCE_ALL = [
  "tests/e2e/go-force-accessibility.spec.ts",
  "tests/e2e/go-force-admin.spec.ts",
  "tests/e2e/go-force-advancement-summary.spec.ts",
  "tests/e2e/go-force-import-metadata.spec.ts",
  "tests/e2e/go-force-import-validation.spec.ts",
  "tests/e2e/go-force-live-player.spec.ts",
  "tests/e2e/go-force-realtime.spec.ts",
  "tests/e2e/go-force-results.spec.ts",
  "tests/e2e/go-force-session-metadata.spec.ts",
  "tests/e2e/go-force-session.spec.ts",
];

const ARTICLES_ALL = [
  "tests/e2e/public-articles.spec.ts",
  "tests/e2e/richtext-authoring.spec.ts",
  "tests/e2e/richtext-lifecycle.spec.ts",
  "tests/e2e/richtext-reading.spec.ts",
  "tests/e2e/contributor-publishing.spec.ts",
];

const PEOPLE_ADMIN_ALL = [
  "tests/e2e/admin-accounts.spec.ts",
  "tests/e2e/people-list-filter.spec.ts",
  "tests/e2e/people-list-pagination.spec.ts",
  "tests/e2e/people-list-rows.spec.ts",
  "tests/e2e/people-list-sort.spec.ts",
];

const UI_CHROME_ALL = [
  "tests/e2e/accessibility.spec.ts",
  "tests/e2e/button-consistency.spec.ts",
  "tests/e2e/field-consistency.spec.ts",
  "tests/e2e/footer-socials.spec.ts",
  "tests/e2e/responsive-branding.spec.ts",
  "tests/e2e/theme-toggle.spec.ts",
];

function writeOutputs(outputs) {
  const outputFile = process.env.GITHUB_OUTPUT;
  const lines = Object.entries(outputs).map(([k, v]) => `${k}=${v}`);
  if (outputFile) {
    appendFileSync(outputFile, `${lines.join("\n")}\n`, "utf8");
  } else {
    console.log(lines.join("\n"));
  }
}

function readManifestOverrides(manifestPath) {
  if (!existsSync(manifestPath)) return [];
  const raw = readFileSync(manifestPath, "utf8");
  const specs = [];
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const full = path.join("apps/web", line);
    if (!existsSync(full)) {
      throw new Error(`E2E target not found: ${full}`);
    }
    specs.push(line);
  }
  return Array.from(new Set(specs));
}

function getChangedFiles(baseRef) {
  if (process.env.CHANGED_FILES !== undefined) {
    return process.env.CHANGED_FILES.split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const ref = baseRef || "main";
  try {
    execFileSync("git", ["fetch", "--no-tags", "--depth=1", "origin", ref], { stdio: "ignore" });
  } catch {
    // origin/<ref> may already be fetched
  }
  const out = execFileSync("git", ["diff", "--name-only", `origin/${ref}...HEAD`], {
    encoding: "utf8",
  });
  return out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isDocsOrMetaOnly(file) {
  return (
    file.startsWith("docs/") ||
    file.startsWith("specs/") ||
    file.startsWith(".agents/") ||
    file.startsWith(".specify/") ||
    file.startsWith("apps/web/tests/unit/") ||
    file.startsWith("apps/web/tests/integration/") ||
    file.endsWith(".md") ||
    file === ".github/copilot-instructions.md" ||
    file === ".github/workflows/audit.yml"
  );
}

export function resolveTargetsForFiles(changedFiles) {
  const selected = new Set();
  let runFull = false;

  for (const file of changedFiles) {
    if (isDocsOrMetaOnly(file)) continue;

    if (file.startsWith("apps/web/tests/e2e/") && file.endsWith(".spec.ts")) {
      selected.add(file.replace(/^apps\/web\//, ""));
      continue;
    }

    if (
      file === "apps/web/package.json" ||
      file === "apps/web/package-lock.json" ||
      file === "apps/web/playwright.config.ts" ||
      file === ".github/workflows/ci.yml" ||
      file === ".github/scripts/select-e2e-targets.mjs"
    ) {
      runFull = true;
      break;
    }

    if (/go[-_]force/i.test(file)) {
      if (/results/i.test(file)) {
        selected.add("tests/e2e/go-force-results.spec.ts");
      } else if (/annual[-_]game[-_]import/i.test(file)) {
        selected.add("tests/e2e/go-force-import-metadata.spec.ts");
        selected.add("tests/e2e/go-force-import-validation.spec.ts");
      } else if (/admin/i.test(file)) {
        selected.add("tests/e2e/go-force-admin.spec.ts");
      } else {
        for (const s of GO_FORCE_ALL) selected.add(s);
      }
      continue;
    }

    if (/articles|richtext|publishing/i.test(file)) {
      for (const s of ARTICLES_ALL) selected.add(s);
      continue;
    }

    if (/comments|moderation/i.test(file)) {
      selected.add("tests/e2e/comments.spec.ts");
      selected.add("tests/e2e/moderation.spec.ts");
      continue;
    }

    if (/admin|account|people/i.test(file)) {
      for (const s of PEOPLE_ADMIN_ALL) selected.add(s);
      continue;
    }

    if (/auth|login|reader/i.test(file)) {
      selected.add("tests/e2e/reader-auth.spec.ts");
      continue;
    }

    if (
      file.startsWith("apps/web/src/components/ui/") ||
      /theme|branding|footer|layout|globals\.css/i.test(file)
    ) {
      for (const s of UI_CHROME_ALL) selected.add(s);
      continue;
    }

    // Core app/db files (e.g. lib/supabase, core migrations) -> run full suite
    if (file.startsWith("apps/web/src/") || file.startsWith("supabase/")) {
      runFull = true;
      break;
    }
  }

  if (runFull) {
    return { run_e2e: "true", mode: "full", specs: "" };
  }

  const specList = Array.from(selected).filter((spec) => existsSync(path.join("apps/web", spec)));
  if (specList.length === 0) {
    return { run_e2e: "false", mode: "skip", specs: "" };
  }

  return { run_e2e: "true", mode: "targeted", specs: specList.join(" ") };
}

function main() {
  const eventName = process.env.EVENT_NAME ?? process.env.GITHUB_EVENT_NAME ?? "";
  if (eventName !== "pull_request") {
    writeOutputs({ run_e2e: "true", mode: "full", specs: "" });
    return;
  }

  const overrides = readManifestOverrides(".github/e2e-targets.txt");
  if (overrides.length > 0) {
    console.log(`Using explicit overrides from .github/e2e-targets.txt: ${overrides.join(" ")}`);
    writeOutputs({ run_e2e: "true", mode: "targeted", specs: overrides.join(" ") });
    return;
  }

  const changedFiles = getChangedFiles(process.env.BASE_REF ?? process.env.GITHUB_BASE_REF);
  console.log(`Auto-detecting E2E targets from ${changedFiles.length} changed file(s)...`);
  const result = resolveTargetsForFiles(changedFiles);
  console.log("Resolved E2E plan:", result);
  writeOutputs(result);
}

main();
