export type Step = Readonly<{ id: string; points: number; requires: readonly string[] }>;
export type Rubric = Readonly<{ version: string; steps: readonly Step[] }>;
export type Evidence = Readonly<{
  attemptId: string; rubricVersion: string; stepId: string;
  evidenceId: string; kind: 'assessment' | 'demonstration';
  verdict: 'pass' | 'fail' | 'missing';
}>;
export type Grade = Readonly<{ stepId: string; evidenceId: string; score: number; verdict: 'pass' | 'fail' }>;
export type Decision = Readonly<{ evidenceId: string; accepted: boolean; reason: string }>;
export type Report = Readonly<{
  attemptId: string; rubricVersion: string; total: number; maximum: number;
  complete: boolean; grades: readonly Grade[]; missing: readonly string[];
  decisions: readonly Decision[];
}>;

export function validateRubric(rubric: Rubric): void {
  if (!rubric.version.trim() || !rubric.steps.length) throw new Error('empty rubric');
  const seen = new Set<string>();
  for (const s of rubric.steps) {
    if (!s.id.trim() || seen.has(s.id)) throw new Error('invalid or duplicate step');
    if (!Number.isSafeInteger(s.points) || s.points < 0) throw new Error('invalid points');
    if (s.requires.some(r => !seen.has(r))) throw new Error('prerequisites must precede step');
    seen.add(s.id);
  }
  if (!Number.isSafeInteger(rubric.steps.reduce((sum, step) => sum + step.points, 0))) {
    throw new Error('maximum exceeds safe integer');
  }
}

// Pure replay: each attempt is a separate projection. A committed failing
// assessment completes a step but scores zero; missing evidence does neither.
export function replay(rubric: Rubric, attemptId: string, events: readonly Evidence[]): Report {
  validateRubric(rubric);
  if (!attemptId.trim()) throw new Error('empty attempt');
  const steps = new Map(rubric.steps.map(s => [s.id, s]));
  const grades = new Map<string, Grade>();
  const usedEvidence = new Set<string>();
  const decisions: Decision[] = [];
  for (const e of events) {
    const step = steps.get(e.stepId);
    let reason = 'accepted';
    if (e.attemptId !== attemptId) reason = 'stale-attempt';
    else if (e.rubricVersion !== rubric.version) reason = 'wrong-rubric-version';
    else if (!step) reason = 'unknown-step';
    else if (e.kind !== 'assessment') reason = 'not-assessment';
    else if (e.verdict !== 'pass' && e.verdict !== 'fail') reason = 'missing-evidence';
    else if (!e.evidenceId.trim()) reason = 'invalid-evidence-id';
    else if (grades.has(step.id)) reason = 'step-already-graded';
    else if (usedEvidence.has(e.evidenceId)) reason = 'evidence-already-used';
    else if (step.requires.some(r => !grades.has(r))) reason = 'prerequisite-incomplete';
    if (reason === 'accepted' && step && e.verdict !== 'missing') {
      grades.set(step.id, { stepId: step.id, evidenceId: e.evidenceId, score: e.verdict === 'pass' ? step.points : 0, verdict: e.verdict });
      usedEvidence.add(e.evidenceId);
    }
    decisions.push({ evidenceId: e.evidenceId, accepted: reason === 'accepted', reason });
  }
  const ordered = rubric.steps.flatMap(s => grades.has(s.id) ? [grades.get(s.id)!] : []);
  const missing = rubric.steps.filter(s => !grades.has(s.id)).map(s => s.id);
  return { attemptId, rubricVersion: rubric.version, total: ordered.reduce((n, g) => n + g.score, 0),
    maximum: rubric.steps.reduce((n, s) => n + s.points, 0),
    complete: missing.length === 0, grades: ordered, missing, decisions };
}
