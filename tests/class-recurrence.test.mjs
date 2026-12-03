import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyClassDates, recurringSessions} from '../lib/class-recurrence.ts';
import {emptyWorkspace, sampleWorkspace, sessionSchema, validateWorkspace} from '../lib/model.ts';

test('weekly classes include only the selected weekdays within the inclusive date range', () => {
  assert.deepEqual(weeklyClassDates('2026-12-07', {endDate: '2027-01-06', weekdays: [3, 1, 1]}), [
    '2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-21',
    '2026-12-23', '2026-12-28', '2026-12-30', '2027-01-04', '2027-01-06',
  ]);
  assert.deepEqual(weeklyClassDates('2027-03-19', {endDate: '2027-03-22', weekdays: [1]}), ['2027-03-22']);
  assert.deepEqual(weeklyClassDates('2027-03-22', {endDate: '2027-03-22', weekdays: [1]}), ['2027-03-22']);
});

test('invalid, oversized or empty weekly ranges produce no sessions', () => {
  for (const [start, endDate, weekdays] of [
    ['2027-02-29', '2027-03-10', [1]], ['2027-03-10', '2027-03-01', [1]],
    ['2027-03-01', '2028-04-01', [1]], ['2027-03-01', '2027-03-07', []],
    ['2027-03-01', '2027-03-01', [3]],
  ]) assert.deepEqual(weeklyClassDates(start, {endDate, weekdays}), []);
});

test('generated rows preserve their pricing and can be edited without changing the course siblings', () => {
  const student = sampleWorkspace('2026-12-03').students[0];
  const template = sessionSchema.parse({
    id: 'course-a', studentId: student.id, date: '2026-12-07', time: '17:00',
    duration: 90, type: 'online', status: 'scheduled', cancelReason: 'student', charge: false,
    note: '', rate: 150000, currency: 'TOMAN', paid: false, paidAt: '',
    pricing: {version: 2, baseRate: 100000, baseDuration: 60, currency: 'TOMAN'},
  });
  const sessions = recurringSessions(template, ['2026-12-07', '2026-12-09']).map(session => sessionSchema.parse(session));
  const workspace = {...emptyWorkspace(), students: [student], sessions};
  assert.equal(sessions[0].seriesId, 'course-a');
  assert.notEqual(sessions[0].id, sessions[1].id);
  assert.equal(sessions[1].rate, 150000);
  validateWorkspace(workspace);
  validateWorkspace({...workspace, sessions: [{...sessions[0], time: '18:30'}, sessions[1]]}, workspace);
  assert.equal(sessions[1].time, '17:00');
  const existing = {...template, id: 'other', date: sessions[1].date, time: '17:30'};
  assert.throws(() => validateWorkspace({...workspace, sessions: [...sessions, existing]}), /overlaps/);
});
