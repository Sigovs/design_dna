/* The responsive widths every browser QA pass checks. One definition, imported by
 * the gate runner, the workflow validator and setup.mjs, so no tool can quietly
 * test fewer widths than the system promises (Alex's MASTER_CLAUDE.md §8:
 * 1920, 1440, 1024, 768, 390). A project may ADD widths in .gates/declare.json;
 * it may not drop these without the report saying so. */
export const QA_VIEWPORTS = Object.freeze([
  Object.freeze({ label: 'w1920', w: 1920, h: 1080 }),
  Object.freeze({ label: 'w1440', w: 1440, h: 900 }),
  Object.freeze({ label: 'w1024', w: 1024, h: 768 }),
  Object.freeze({ label: 'w768', w: 768, h: 1024 }),
  Object.freeze({ label: 'w390', w: 390, h: 844 }),
]);
export const QA_WIDTHS = QA_VIEWPORTS.map((v) => v.w);

/* widths missing from a list of tested viewports — [] means the set is complete */
export function missingWidths(tested) {
  const have = new Set((tested || []).map((v) => (typeof v === 'number' ? v : v.w)));
  return QA_WIDTHS.filter((w) => !have.has(w));
}
