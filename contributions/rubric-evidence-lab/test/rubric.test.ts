import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay, validateRubric } from '../src/rubric.ts';
import type { Rubric, Evidence } from '../src/rubric.ts';

const rubric: Rubric = { version: 'demo-v1', steps: [
  { id: 'observe', points: 4, requires: [] },
  { id: 'record', points: 6, requires: ['observe'] },
] };
const event = (fields: Partial<Evidence> = {}): Evidence => ({
  attemptId: 'attempt-a', rubricVersion: rubric.version, stepId: 'observe',
  evidenceId: 'e1', kind: 'assessment', verdict: 'pass', ...fields
});
test('all committed assessments produce 10 of 10', () => {
  const report = replay(rubric, 'attempt-a', [event(), event({ stepId: 'record', evidenceId: 'e2' })]);
  assert.equal(report.total, 10); assert.equal(report.complete, true);
  assert.equal(report.maximum, 10); assert.deepEqual(report.missing, []);
});
test('demonstration never scores', () => {
  const report = replay(rubric, 'attempt-a', [event({ kind: 'demonstration' })]);
  assert.equal(report.total, 0); assert.equal(report.complete, false);
  assert.equal(report.decisions[0].reason, 'not-assessment');
});
test('first committed fail remains zero after a perfect retry', () => {
  const report = replay(rubric, 'attempt-a', [event({ verdict: 'fail' }), event({ evidenceId: 'e2' })]);
  assert.equal(report.total, 0); assert.equal(report.grades[0].verdict, 'fail');
  assert.equal(report.decisions[1].reason, 'step-already-graded');
});
test('stale attempt and wrong version fail closed', () => {
  const report = replay(rubric, 'attempt-a', [event({ attemptId: 'old' }), event({ rubricVersion: 'old' })]);
  assert.deepEqual(report.decisions.map(d => d.reason), ['stale-attempt', 'wrong-rubric-version']);
  assert.equal(report.complete, false);
});
test('blocked prerequisite is not auto-replayed after later completion', () => {
  const report = replay(rubric, 'attempt-a', [event({ stepId: 'record', evidenceId: 'e2' }), event()]);
  assert.equal(report.total, 4); assert.deepEqual(report.missing, ['record']);
  assert.equal(report.decisions[0].reason, 'prerequisite-incomplete');
});
test('same evidence cannot collect points in multiple steps', () => {
  const report = replay(rubric, 'attempt-a', [event(), event({ stepId: 'record' })]);
  assert.equal(report.total, 4); assert.equal(report.decisions[1].reason, 'evidence-already-used');
});
test('missing evidence differs from completed failing assessment', () => {
  const report = replay(rubric, 'attempt-a', [event({ verdict: 'missing' }), event({ verdict: 'fail' }), event({ stepId: 'record', evidenceId: 'e2' })]);
  assert.equal(report.total, 6); assert.equal(report.complete, true);
  assert.equal(report.decisions[0].reason, 'missing-evidence');
});
test('invalid rubric rejected before replay', () => {
  assert.throws(() => validateRubric({ version: 'v', steps: [{id:'a', points:1, requires:['a']}] }), /prerequisites/);
  assert.throws(() => validateRubric({ version: 'v', steps: [{id:'a', points:-1, requires:[]}] }), /points/);
  assert.throws(() => validateRubric({ version: 'v', steps: [{id:'a', points:Number.MAX_SAFE_INTEGER, requires:[]},{id:'b',points:1,requires:[]}] }), /maximum/);
});
test('repeated projections are deterministic and leave inputs unchanged', () => {
  const events = Object.freeze([Object.freeze(event()), Object.freeze(event({ stepId:'record', evidenceId:'e2' }))]);
  const before = JSON.stringify(events);
  assert.deepEqual(replay(rubric,'attempt-a',events), replay(rubric,'attempt-a',events));
  assert.equal(JSON.stringify(events), before);
});
test('unknown steps and blank evidence IDs cannot create grades', () => {
  const report = replay(rubric,'attempt-a',[event({ stepId:'phantom' }),event({ evidenceId:' ' })]);
  assert.deepEqual(report.decisions.map(d=>d.reason),['unknown-step','invalid-evidence-id']);
  assert.equal(report.grades.length, 0);
});
