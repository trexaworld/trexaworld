// Finds every sentence the site can show and tells which language lacks it.
// npm run check:languages            exits with an error when something is missing
// npm run check:languages -- --list  prints the English sentences
import { readFileSync, readdirSync, statSync } from "node:fs";
import ts from "typescript";

const files = [];
const walk = (path) =>
  readdirSync(path).forEach((name) => {
    const file = `${path}/${name}`;
    if (statSync(file).isDirectory()) walk(file);
    else if (/\.tsx?$/.test(name)) files.push(file);
  });
["app", "components", "hooks", "lib"].forEach(walk);

const keys = new Set();
const isTranslate = (node) => /^t(\.rich)?$/.test(node.getText());
const collect = (node) => {
  if (ts.isStringLiteralLike(node)) keys.add(node.text);
  else if (ts.isConditionalExpression(node)) [node.whenTrue, node.whenFalse].forEach(collect);
  else if (ts.isBinaryExpression(node)) [node.left, node.right].forEach(collect);
  else if (ts.isParenthesizedExpression(node)) collect(node.expression);
  else if (ts.isArrayLiteralExpression(node)) node.elements.forEach(collect);
};
// Sentences kept in lists, and shown by whoever reads the list.
const LISTED = {
  "components/AboutDrawer.tsx": /^(what|how)$/,
  "components/ChatPeek.tsx": /^(title|action)$/,
  "components/CoinChart.tsx": /^"(1D|1W|1M|6M)"$/,
  "components/WelcomeFlag.tsx": /^text$/,
  "lib/ask.ts": /^(ask|answers)$/,
  "components/FloatingDock.tsx": /^label$/,
  "components/InstallSheet.tsx": /^text$/,
  "components/LeaderboardDrawer.tsx": /^label$/,
  "app/page.tsx": /^(browse|home|target)$/,
  "lib/career.ts": /^title$/,
  "lib/cries.ts": /^text$/,
  "lib/complaints.ts": /^certificate$/,
  "lib/missions.ts": /^label$/,
  "lib/readyAnswers.ts": /^text$/,
};
for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node) => {
    if (ts.isCallExpression(node) && isTranslate(node.expression) && node.arguments[0]) {
      collect(node.arguments[0]);
    }
    if (ts.isPropertyAssignment(node) && LISTED[file]?.test(node.name.getText())) {
      collect(node.initializer);
    }
    // What the server refuses with is shown as it comes. Moderators read English.
    const isRefusal =
      /^(app\/api\/(answer|chat|holder|nickname|votes|war)\/route|lib\/(chatFilter|player)|hooks\/use(Chat|Nickname|VoteWorld)|components\/WalletButtons)\.tsx?$/.test(file);
    if (isRefusal && (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) && /^.[A-Z][a-z']+ .*[.?!].$/s.test(node.getText())) {
      if (ts.isTemplateExpression(node)) console.log(`with a value inside, ${file}: ${node.getText()}`);
      else keys.add(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}
const brand = readFileSync("lib/brand.ts", "utf8");
for (const name of ["BRAND_TAGLINE", "BRAND_DESCRIPTION"]) {
  const text = brand.match(new RegExp(`${name}\\s*=\\s*"([^"]+)"`))?.[1];
  if (text) keys.add(text);
}

if (process.argv.includes("--list")) {
  console.log([...keys].map((key, index) => `${index}\t${key}`).join("\n"));
  process.exit();
}

const holes = (text) => [...new Set(text.match(/\{\w+\}/g))].filter((hole) => hole !== "{n}").sort().join();
let problems = 0;
for (const name of readdirSync("lib/languages").filter((file) => file.endsWith(".json"))) {
  const messages = JSON.parse(readFileSync(`lib/languages/${name}`, "utf8"));
  const forms = new Intl.PluralRules(name.split(".")[0]).resolvedOptions().pluralCategories;
  const most = forms.includes("few") ? 3 : forms.length > 1 ? 2 : 1;
  for (const key of keys) {
    const text = messages[key];
    const problem =
      text === undefined ? "missing"
      : text.split("|").some((form) => holes(form) !== holes(key.split("|").at(-1))) ? "other {values}"
      : ![1, most].includes(text.split("|").length) ? `${most} plural forms expected`
      : null;
    if (problem) {
      problems += 1;
      console.log(`${name}: ${problem}: ${key}`);
    }
  }
  for (const key of Object.keys(messages)) {
    if (!keys.has(key)) {
      problems += 1;
      console.log(`${name}: no longer used: ${key}`);
    }
  }
}
console.log(problems ? `${problems} problems` : `${keys.size} sentences, every language complete`);
process.exit(problems ? 1 : 0);
