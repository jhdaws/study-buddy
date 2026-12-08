// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SMOKE_CONTEXT, releaseGateProblems } from "../../scripts/release-gate.mjs";

// V3 (#149): the release pipeline in .github/workflows/deploy.yml. The gate's
// decision is a pure function, tested here for every refusal; the workflow
// settings it depends on are checked as text, as auth-settings.test.ts does.

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

const good = {
  tag: "v1.0.0-rc1",
  onMain: true,
  smokeState: "success",
  packageVersion: "1.0.0-rc1",
};

describe("the production gate (scripts/release-gate.mjs)", () => {
  it("lets a tag from main with a green staging smoke run through", () => {
    expect(releaseGateProblems(good)).toEqual([]);
    expect(releaseGateProblems({ ...good, tag: "v1.0.0", packageVersion: "1.0.0" })).toEqual([]);
  });

  it("refuses a commit whose smoke tests failed on staging", () => {
    const problems = releaseGateProblems({ ...good, smokeState: "failure" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('"failure", not success');
  });

  it("refuses a commit that never reached staging, or is still being tested", () => {
    expect(releaseGateProblems({ ...good, smokeState: "missing" })[0]).toContain(
      "never deployed to staging",
    );
    expect(releaseGateProblems({ ...good, smokeState: undefined })[0]).toContain(
      "never deployed to staging",
    );
    expect(releaseGateProblems({ ...good, smokeState: "pending" })).toHaveLength(1);
  });

  it("refuses a tag on a commit that is not on main", () => {
    expect(releaseGateProblems({ ...good, onMain: false })).toEqual([
      "The tagged commit is not on main. Tag a commit that has merged.",
    ]);
  });

  it("refuses a tag that disagrees with package.json, which /api/health reports", () => {
    expect(releaseGateProblems({ ...good, packageVersion: "0.1.0" })[0]).toContain(
      "package.json says 0.1.0",
    );
  });

  it("refuses something that is not a version tag", () => {
    expect(releaseGateProblems({ ...good, tag: "vNext" })[0]).toContain("not a release tag");
    expect(releaseGateProblems({ ...good, tag: undefined })[0]).toContain("not a release tag");
  });

  it("reports every problem at once, not only the first", () => {
    expect(
      releaseGateProblems({ tag: "v2.0.0", onMain: false, smokeState: "failure", packageVersion: "1.0.0" }),
    ).toHaveLength(3);
  });
});

describe("deploy.yml and vercel.json", () => {
  const deploy = read(".github/workflows/deploy.yml");

  it("turns off Vercel's own Git deploys, so only Actions deploys", () => {
    expect(JSON.parse(read("vercel.json")).git.deploymentEnabled).toBe(false);
  });

  it("records and reads the same commit status the gate checks", () => {
    expect(deploy).toContain(`-f context="${SMOKE_CONTEXT}"`);
    expect(deploy).toContain(`select(.context == "${SMOKE_CONTEXT}")`);
  });

  it("deploys to production only after the gate, in the approved environment", () => {
    const production = deploy.slice(deploy.indexOf("\n  production:"));
    expect(production).toContain("needs: release-gate");
    expect(production).toMatch(/environment:\n\s+name: production/);
    expect(production).toContain("deploy --prebuilt --prod");
    // The gate runs only for v* tags, and a pre-release tag stops there.
    expect(deploy).toContain("startsWith(github.ref, 'refs/tags/v')");
    expect(production).toContain("if: ${{ !contains(github.ref_name, '-') }}");
  });

  it("keeps the deploy tokens away from npm ci and other steps that do not need them", () => {
    // No job-level or workflow-level `env:` may carry a secret: those reach
    // every step, including dependency install scripts (SEC-07's class).
    const lines = deploy.split("\n");
    for (const [i, line] of lines.entries()) {
      if (!/^( {4})?env:$/.test(line)) continue;
      const indent = line.length - line.trimStart().length;
      for (const next of lines.slice(i + 1)) {
        if (next.trim() === "") continue;
        if (next.length - next.trimStart().length <= indent) break;
        expect(next, `line after ${line.trim()} (${i + 1})`).not.toContain("secrets.");
      }
    }
    const install = deploy.split("- name: Install dependencies").slice(1);
    expect(install).toHaveLength(2);
    for (const step of install) expect(step.slice(0, step.indexOf("\n      - "))).not.toContain("secrets.");
  });

  it("holds one staging lock from deploy to the smoke status, so a newer merge cannot re-alias mid-test", () => {
    const head = deploy.slice(0, deploy.indexOf("\njobs:"));
    expect(head).toMatch(/^concurrency:\n\s+group: >-\n\s+deploy-run-/m);
    expect(head).toContain("'staging'");
    expect(head).toContain("cancel-in-progress: false");
  });

  it("fails the production job when /api/health is down or serves another commit", () => {
    const production = deploy.slice(deploy.indexOf("\n  production:"));
    const check = production.slice(production.indexOf("- name: Production answers"));
    expect(check).toContain('"$PRODUCTION_URL/api/health"');
    expect(check).toContain("--fail");
    expect(check).toMatch(/if \[ "\$commit" != "\$GITHUB_SHA" \]; then[\s\S]*?exit 1/);
  });

  it("waits a bounded time for the production alias to move before failing (BUG-31)", () => {
    const production = deploy.slice(deploy.indexOf("\n  production:"));
    const check = production.slice(production.indexOf("- name: Production answers"));
    const loop = check.match(/for attempt in \$\(seq 1 (\d+)\); do[\s\S]*?done/);
    expect(loop).not.toBeNull();
    expect(Number(loop![1])).toBeLessThanOrEqual(30);
    expect(loop![0]).toMatch(/\[ "\$commit" = "\$GITHUB_SHA" \] && break/);
    // The verdict comes after the loop, so running out of attempts still fails.
    expect(check.indexOf("exit 1")).toBeGreaterThan(check.indexOf("done"));
  });

  it("never deploys to production from the staging job", () => {
    const staging = deploy.slice(deploy.indexOf("\n  staging:"), deploy.indexOf("\n  smoke:"));
    expect(staging).toContain("--environment=preview");
    expect(staging).not.toContain("--prod");
  });
});

describe("docs/deployment.md stage diagram (D11)", () => {
  const doc = read("docs/deployment.md");
  const start = doc.indexOf("## Release pipeline, stage by stage");
  const diagram = doc.slice(doc.indexOf("```mermaid", start), doc.indexOf("```\n", doc.indexOf("```mermaid", start) + 10));
  const workflows = read(".github/workflows/ci.yml") + read(".github/workflows/deploy.yml");

  it("draws only jobs that exist in ci.yml and deploy.yml", () => {
    for (const job of ["verify", "db", "e2e", "security", "docker", "staging", "smoke", "record-smoke", "release-gate", "production"]) {
      expect(diagram).toContain(job);
      expect(workflows).toMatch(new RegExp(`^  ${job}:$`, "m"));
    }
  });
});

describe("README.md (D10)", () => {
  const readme = read("README.md");
  const scripts = Object.keys(JSON.parse(read("package.json")).scripts as Record<string, string>);

  it("has the CI badge, the production URL and the grader accounts", () => {
    expect(readme).toContain("actions/workflows/ci.yml/badge.svg");
    expect(readme).toContain("https://study-buddy-jdaws.vercel.app");
    expect(readme).toContain("## For graders: test accounts");
  });

  it("keeps grader passwords out of the public repo and has no placeholders left", () => {
    const graders = readme.slice(readme.indexOf("## For graders"), readme.indexOf("## What it does"));
    expect(graders).toContain("Brightspace");
    expect(graders).not.toMatch(/password\s*\|/i);
    expect(readme).not.toMatch(/placeholder|<mark>/i);
  });

  it("shows only screenshots that exist in the repo", () => {
    const images = [...readme.matchAll(/<img src="([^"]+)"/g)].map((match) => match[1]);
    expect(images.length).toBeGreaterThanOrEqual(5);
    for (const image of images) expect(() => read(image)).not.toThrow();
  });

  it("names only npm scripts that exist", () => {
    const named = [...readme.matchAll(/npm run ([a-z0-9:-]+)/g)].map((match) => match[1]);
    expect(named.length).toBeGreaterThan(5);
    for (const name of named) expect(scripts).toContain(name);
  });
});

describe("smoke-tests.yml with staging public (SEC-18)", () => {
  const smoke = read(".github/workflows/smoke-tests.yml");
  const step = smoke.slice(smoke.indexOf("run: |"));

  it("does not fail just because no bypass secret is set", () => {
    // Deployment Protection is off, so the secret is usually absent; a
    // required secret would turn every staging smoke status red.
    expect(step).not.toMatch(/-z "\$BYPASS"[\s\S]{0,120}exit 1/);
    expect(step).toContain('[ -n "$BYPASS" ] && bypass=(-H "x-vercel-protection-bypass: $BYPASS")');
  });

  it("fails, naming Deployment Protection, when staging answers 401 or 403", () => {
    expect(step).toMatch(/"401"[\s\S]*"403"[\s\S]*Deployment Protection[\s\S]*?exit 1/);
    expect(step).toMatch(/\[ "\$status" = "200" \] \|\| \{[^}]*exit 1; \}/);
  });
});

describe("docs/ops/RUNBOOK.md (D9)", () => {
  const runbook = read("docs/ops/RUNBOOK.md");

  it("keeps every section Appendix B asks for", () => {
    for (const heading of [
      "## System overview",
      "## Deploy to staging",
      "## Promote to production",
      "## Roll back",
      "### A migration already ran",
      "## Where to look",
      "## Known failure modes",
    ]) {
      expect(runbook).toContain(heading);
    }
  });

  it("names the settings deploy.yml reads, and holds no values", () => {
    for (const name of ["VERCEL_TOKEN", "VERCEL_AUTOMATION_BYPASS_SECRET", "STAGING_HOST", "SUPABASE_PROJECT_ID"]) {
      expect(deploy()).toContain(name);
      expect(runbook).toContain(name);
    }
    // A JWT, a Supabase secret key or a Vercel token pasted by mistake.
    expect(runbook).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}|sb_secret_|vcp_[A-Za-z0-9]{10,}/);
  });
});

function deploy() {
  return read(".github/workflows/deploy.yml");
}
