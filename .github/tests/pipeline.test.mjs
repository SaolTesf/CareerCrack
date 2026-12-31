// Keeps the protections of the delivery pipeline in place. Run: node --test .github/tests/pipeline.test.mjs
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
// only YAML files: editors leave swap files and backups beside them
const workflows = () =>
  readdirSync(new URL(".github/workflows/", root)).filter((file) =>
    /\.ya?ml$/.test(file),
  );

const withoutComments = (workflow) =>
  read(`.github/workflows/${workflow}`).replace(/^\s*#.*\n/gm, "");

// one job of a workflow
const job = (workflow, name) => {
  const lines = withoutComments(workflow).split("\n");
  const start = lines.indexOf(`  ${name}:`);
  assert.notEqual(start, -1, `no job called ${name} in ${workflow}`);
  const end = lines.findIndex((line, i) => i > start && /^ {0,2}\S/.test(line));
  return lines.slice(start, end === -1 ? undefined : end).join("\n");
};

test("every action is pinned to a full commit hash", () => {
  // however the YAML spells it: "- uses:", "- { uses: ... }" or a quoted key
  const uses = workflows().flatMap((file) =>
    [
      ...withoutComments(file).matchAll(
        /\buses["']?\s*:\s*["']?([^\s"'#,}]+)/g,
      ),
    ].map(([, action]) => `${file}: ${action}`),
  );
  assert.notEqual(uses.length, 0);
  // a tag can be moved to other code by whoever owns the action, a commit cannot
  assert.deepEqual(
    uses.filter((use) => !/: \.\/|@[0-9a-f]{40}$/.test(use)),
    [],
  );
});

test("the deploy job installs from lock files before it logs in to Google", () => {
  const deploy = job("deploy.yml", "deploy");
  const login = deploy.indexOf("uses: google-github-actions/auth@");
  assert.notEqual(login, -1);
  const before = deploy.slice(0, login);
  const after = deploy.slice(login);

  assert.match(
    before,
    /working-directory: \.github\/firebase-tools\n\s+run: npm ci --ignore-scripts$/m,
  );
  // no npm package is fetched once the job holds the login
  assert.doesNotMatch(after, /\b(npm|npx|yarn|pnpm|bunx?)\b/);
  assert.match(
    after,
    /\.\.\/\.github\/firebase-tools\/node_modules\/\.bin\/firebase deploy /,
  );
});

test("the site and the deploy tool are ready before anything in production changes", () => {
  const deploy = job("deploy.yml", "deploy");
  const before = deploy.slice(
    0,
    deploy.indexOf("uses: google-github-actions/auth@"),
  );
  assert.match(before, /run: \.\/node_modules\/\.bin\/firebase --version$/m);
  assert.match(before, /run: test -s client\/build\/index\.html$/m);
});

test("pull requests install, start and audit the deploy tool", () => {
  assert.match(
    job("deploy.yml", "checks"),
    /working-directory: \.github\/firebase-tools\n\s+run: \|\n\s+npm ci --ignore-scripts\n\s+\.\/node_modules\/\.bin\/firebase --version\n\s+npm audit --audit-level=high$/m,
  );
});

test("the code scan does not leave its token on disk while it compiles", () => {
  // that job may write security results, and compiling runs other people's code
  assert.match(
    job("codeql.yml", "analyze"),
    /uses: actions\/checkout@.*\n\s+with:\n\s+persist-credentials: false$/m,
  );
});

test("only a push to main builds and deploys the site", () => {
  for (const name of ["build-site", "deploy"]) {
    assert.match(
      job("deploy.yml", name),
      /^ {4}if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'$/m,
    );
  }
});

test("the deploy job takes the very upload build-site made, before the login", () => {
  const build = job("deploy.yml", "build-site");
  assert.match(build, /site: \$\{\{ steps\.site\.outputs\.artifact-id \}\}$/m);
  assert.match(
    build,
    /id: site\n\s+with:\n\s+name: site\n\s+path: client\/build$/m,
  );
  const deploy = job("deploy.yml", "deploy");
  // by number: another job could upload something of the same name in the meantime
  assert.match(
    deploy.slice(0, deploy.indexOf("uses: google-github-actions/auth@")),
    /artifact-ids: \$\{\{ needs\.build-site\.outputs\.site \}\}\n\s+path: client\/build$/m,
  );
});

test("production is built and deployed without restoring a cache", () => {
  // other jobs fill the caches, so nothing that ships is made from one
  for (const name of ["build-site", "deploy"]) {
    const steps = job("deploy.yml", name);
    assert.doesNotMatch(steps, /^\s+cache(-dependency-path)?:|actions\/cache/m);
    // or setup-node would cache by itself once package.json names a package manager
    assert.match(steps, /package-manager-cache: false$/m);
  }
});

test("only the deploy job can log in to Google, and the site is not built in it", () => {
  // the right to ask for the login belongs to a whole job, not to one of its steps
  const everything = workflows().map(withoutComments).join("\n");
  assert.doesNotMatch(everything, /write-all/);
  assert.equal(everything.match(/id-token["']?\s*:\s*["']?write/g).length, 1);
  const deploy = job("deploy.yml", "deploy");
  assert.match(deploy, /id-token: write/);
  // the only package command left in it installs the deploy tool, without scripts
  assert.deepEqual(deploy.match(/\b(npm|npx|yarn|pnpm|bunx?)\b.*/g), [
    "npm ci --ignore-scripts",
  ]);
});

test("the Firebase tool has an exact version and a complete lock file", () => {
  const manifest = JSON.parse(read(".github/firebase-tools/package.json"));
  const version = manifest.devDependencies["firebase-tools"];
  assert.match(version, /^\d+\.\d+\.\d+$/);

  const lock = JSON.parse(read(".github/firebase-tools/package-lock.json"));
  assert.equal(lock.packages["node_modules/firebase-tools"].version, version);
  const unverified = Object.entries(lock.packages)
    .filter(([path, pkg]) => path && !pkg.integrity)
    .map(([path]) => path);
  assert.deepEqual(unverified, []);
});

test("every page of the site is sent with its security headers", () => {
  const { hosting } = JSON.parse(read("client/firebase.json"));
  const everywhere = Object.fromEntries(
    hosting.headers
      .filter(({ source }) => source === "**")
      .flatMap(({ headers }) => headers.map(({ key, value }) => [key, value])),
  );
  assert.deepEqual(everywhere, {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    // only the site's own scripts run. The code editor needs inline styles
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  });
});

test("Dependabot watches every lock file, build file and the actions", () => {
  const watched = [
    ...read(".github/dependabot.yml").matchAll(
      /package-ecosystem: (\S+)\n\s+directory: (\S+)/g,
    ),
  ].map(([, ecosystem, directory]) => `${ecosystem} ${directory}`);
  const wanted = [
    "npm /client",
    "npm /.github/firebase-tools",
    "maven /server",
    "docker /",
    "github-actions /",
  ];
  assert.deepEqual(
    wanted.filter((entry) => !watched.includes(entry)),
    [],
  );
});
