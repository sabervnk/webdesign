import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';
import { ESLint } from 'eslint';

const base = process.argv[2];
if (!base || !/^[a-f0-9]{40}$/i.test(base)) throw Error('Pass the base commit SHA.');

function diff(...options) {
  return execFileSync('git', [
    'diff', '--no-ext-diff', '--no-textconv', '--no-renames', ...options,
  ], { encoding: 'utf8' });
}

const range = base + '...HEAD';
const files = diff('--name-only', '--diff-filter=ACMT', '-z', range).split('\0')
  .filter(file => /\.[cm]?[jt]sx?$/.test(file));

if (files.length) {
  const eslint = new ESLint({ globInputPaths: false, warnIgnored: false });
  const results = await eslint.lintFiles(files);
  const failures = results.flatMap(result => {
    const file = relative(process.cwd(), result.filePath);
    const patch = diff('--unified=0', range, '--', file);
    const ranges = [...patch.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)]
      .map(([, first, count]) => [Number(first), Number(count ?? 1)]);
    return result.messages.filter(message =>
      message.severity === 2 && (message.fatal || ranges.some(([first, count]) =>
        (message.line ?? 0) >= first && (message.line ?? 0) < first + count
      ))
    ).map(message => `${file}:${message.line ?? 1}:${message.column ?? 1} ${message.message} (${message.ruleId ?? 'parse error'})`);
  });
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
  }
}
