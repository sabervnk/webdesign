import {shiftDay} from './class-form.ts';
import {changeSessionStatus, pricingFor, proportionalFee} from './session-policy.ts';
import {sessionNotes, withSessionNotes, type SessionNote} from './session-notes.ts';
import type {Session, Workspace} from './model.ts';

export function courseEditTargets(sessions: Session[], anchor: Session, today: string) {
  return sessions.filter(session => session.id !== anchor.id && session.seriesId === anchor.seriesId &&
    !!anchor.seriesId && session.status === 'scheduled' && !session.paid && session.date >= today);
}

export function editCourse(
  workspace: Workspace, anchor: Session, edited: Session, today: string, newNote?: SessionNote,
) {
  const offset = (Date.parse(edited.date) - Date.parse(anchor.date)) / 86400000;
  const reassigned = anchor.studentId !== edited.studentId;
  const durationChanged = anchor.duration !== edited.duration;
  const studentById = new Map(workspace.students.map(student => [student.id, student]));
  const updated = courseEditTargets(workspace.sessions, anchor, today).map(session => {
    const date = offset ? shiftDay(session.date, offset) : session.date;
    if (date < today) throw Error('جابه‌جایی، یک جلسهٔ دوره را به گذشته می‌برد. / This move puts a course class in the past.');
    let next = {...session, date};
    if (anchor.time !== edited.time) next.time = edited.time;
    if (anchor.type !== edited.type) next.type = edited.type;
    if (anchor.suspended !== edited.suspended) next.suspended = edited.suspended;
    if (reassigned) next.studentId = edited.studentId;
    if (durationChanged) next.duration = edited.duration;
    if (reassigned || durationChanged) {
      const student = studentById.get(next.studentId);
      if (!student) throw Error('زبان‌آموز پیدا نشد. / Student not found.');
      const pricing = reassigned ? pricingFor(undefined, student) : pricingFor(session, student);
      next = {...next, pricing, currency:pricing.currency,
        rate:proportionalFee(pricing.baseRate, pricing.baseDuration, next.duration, pricing.currency)};
    }
    if (anchor.status !== edited.status) next = changeSessionStatus(next, edited.status);
    if (anchor.cancelReason !== edited.cancelReason || (anchor.status !== edited.status && edited.status === 'cancelled')) next.cancelReason = edited.cancelReason;
    if (anchor.charge !== edited.charge || (anchor.status !== edited.status && edited.status === 'cancelled')) next.charge = edited.charge;
    if (next.status === 'cancelled' && next.cancelReason === 'teacher') next.charge = false;
    if (newNote) next = withSessionNotes(next, [...sessionNotes(next), {...newNote, status:next.status}]);
    return next;
  });
  return [edited, ...updated];
}
