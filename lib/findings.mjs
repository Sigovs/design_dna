/* One shape for every check in the system, blocking or diagnostic.
 *
 *   severity  'error'   — objective and reliable; fails the command (exit 1)
 *             'warning' — creative diagnostic; evidence for a human review, never fails
 *   rule      short stable id, e.g. 'image.missing-file'
 *   message   the specific failure, one sentence
 *   evidence  what was measured or read (values, selector, URL, numbers)
 *   location  file, file:line, selector or section where it was found
 *   fix       a concrete suggested correction
 *
 * An error without evidence, location and fix is a bug in the check, not a finding. */
export function finding(severity, rule, message, { evidence = '', location = '', fix = '' } = {}) {
  if (severity !== 'error' && severity !== 'warning') throw new Error(`finding: bad severity ${severity}`);
  return { severity, rule, message, evidence, location, fix };
}
export const error = (rule, message, o) => finding('error', rule, message, o);
export const warning = (rule, message, o) => finding('warning', rule, message, o);

export const errorsOf = (list) => list.filter((f) => f.severity === 'error');
export const warningsOf = (list) => list.filter((f) => f.severity === 'warning');
export const exitCodeOf = (list) => (errorsOf(list).length ? 1 : 0);

export function printFindings(list, { title = '', color = process.stdout.isTTY } = {}) {
  const red = (s) => (color ? `\x1b[31m${s}\x1b[0m` : s);
  const yel = (s) => (color ? `\x1b[33m${s}\x1b[0m` : s);
  const grn = (s) => (color ? `\x1b[32m${s}\x1b[0m` : s);
  if (title) console.log(`\n${title}`);
  for (const f of list) {
    const tag = f.severity === 'error' ? red('ERROR  ') : yel('warning');
    console.log(`  ${tag} [${f.rule}] ${f.message}`);
    if (f.location) console.log(`          at:       ${f.location}`);
    if (f.evidence) console.log(`          evidence: ${f.evidence}`);
    if (f.fix) console.log(`          fix:      ${f.fix}`);
  }
  const e = errorsOf(list).length, w = warningsOf(list).length;
  console.log(e ? red(`  ${e} error(s), ${w} warning(s)`) : grn(`  0 errors, ${w} warning(s)`));
}
