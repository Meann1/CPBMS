import { describe, expect, it } from 'vitest';

import { createSeedDatabase, demoUsers } from '../../mocks/data/seed';
import type { Application, ApplicationTransitionAction, User } from '../types/domain';
import {
  canAccessApplicationQueue,
  hasPermission,
  landingRoutes,
  rolePermissions,
  validateApplicationTransition,
} from './authorization';

const user = (username: string): User => {
  const found = demoUsers.find((candidate) => candidate.username === username);
  if (!found) throw new Error(`Missing demo user: ${username}`);
  return structuredClone(found);
};

const application = (id: string): Application => {
  const found = createSeedDatabase().applications.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Missing seed application: ${id}`);
  return structuredClone(found);
};

const apply = (
  current: Application,
  action: ApplicationTransitionAction,
  actor: User,
): Application => {
  const result = validateApplicationTransition(current, action, actor);
  expect(result.allowed, result.reason).toBe(true);
  return {
    ...current,
    workflowStage: result.nextStage!,
    publicStatus: result.nextPublicStatus!,
    currentHandlerRole: result.nextHandlerRole ?? null,
  };
};

describe('rolePermissions and landingRoutes', () => {
  it('defines a distinct landing route for all eight concrete roles', () => {
    expect(Object.keys(landingRoutes)).toHaveLength(8);
    expect(new Set(Object.values(landingRoutes)).size).toBe(8);
    expect(landingRoutes.RECORDS_CLERK).toBe('/records/dashboard');
  });

  it('enforces separation between appraisal, head, leader and records clerk', () => {
    expect(hasPermission('APPRAISAL_OFFICER', 'APPLICATION_SUBMIT_TO_HEAD')).toBe(true);
    expect(hasPermission('APPRAISAL_OFFICER', 'APPLICATION_REVIEW_AS_HEAD')).toBe(false);
    expect(hasPermission('HEAD_OF_DIVISION', 'APPLICATION_SUBMIT_TO_COMMUNE_LEADER')).toBe(true);
    expect(hasPermission('HEAD_OF_DIVISION', 'APPLICATION_FINAL_APPROVE')).toBe(false);
    expect(hasPermission('COMMUNE_LEADER', 'DECISION_DIGITALLY_SIGN')).toBe(true);
    expect(hasPermission('COMMUNE_LEADER', 'DECISION_ISSUE')).toBe(false);
    expect(hasPermission('RECORDS_CLERK', 'DECISION_ISSUE')).toBe(true);
    expect(hasPermission('RECORDS_CLERK', 'DECISION_DIGITALLY_SIGN')).toBe(false);
  });

  it('assigns policy and benefit-rule mutation to Head, not Leader or Admin', () => {
    expect(rolePermissions.HEAD_OF_DIVISION).toContain('POLICY_CREATE');
    expect(rolePermissions.HEAD_OF_DIVISION).toContain('BENEFIT_RULE_CONFIGURE');
    expect(rolePermissions.COMMUNE_LEADER).not.toContain('POLICY_UPDATE');
    expect(rolePermissions.SYSTEM_ADMINISTRATOR).not.toContain('POLICY_UPDATE');
  });

  it('uses an explicit user permission list and rejects inactive users', () => {
    const reception = user('reception');
    reception.permissions = ['PROFILE_VIEW'];
    expect(hasPermission(reception, 'APPLICATION_INTAKE_VIEW')).toBe(false);
    reception.status = 'INACTIVE';
    expect(hasPermission(reception, 'PROFILE_VIEW')).toBe(false);
  });
});

describe('application queue guards', () => {
  it('keeps each internal stage in its concrete role queue', () => {
    expect(canAccessApplicationQueue(user('reception'), application('app-intake'))).toBe(true);
    expect(canAccessApplicationQueue(user('appraisal'), application('app-intake'))).toBe(false);
    expect(canAccessApplicationQueue(user('appraisal'), application('app-appraisal'))).toBe(true);
    expect(canAccessApplicationQueue(user('head'), application('app-head'))).toBe(true);
    expect(canAccessApplicationQueue(user('leader'), application('app-final'))).toBe(true);
    expect(canAccessApplicationQueue(user('records'), application('app-records'))).toBe(true);
  });

  it('limits citizen access to their own application', () => {
    const own = application('app-intake');
    expect(canAccessApplicationQueue(user('citizen'), own)).toBe(true);
    own.citizenUserId = 'someone-else';
    expect(canAccessApplicationQueue(user('citizen'), own)).toBe(false);
  });
});

describe('pure application transition validator', () => {
  it('validates the Appraisal → Head → Leader → signing → Clerk chain', () => {
    let current = application('app-appraisal');
    current.appraisalConclusion = 'ELIGIBLE';
    current.calculation = application('app-head').calculation;

    current = apply(current, 'SUBMIT_TO_HEAD', user('appraisal'));
    expect(current.workflowStage).toBe('HEAD_REVIEW');
    current.headOpinion = 'Đồng ý trình Lãnh đạo xã.';

    current = apply(current, 'SUBMIT_TO_COMMUNE_LEADER', user('head'));
    expect(current.workflowStage).toBe('FINAL_APPROVAL');

    current = apply(current, 'FINAL_APPROVE', user('leader'));
    expect(current.workflowStage).toBe('SIGNING');
    expect(current.publicStatus).toBe('APPROVED');

    current = apply(current, 'SIGN_DECISION', user('leader'));
    expect(current.workflowStage).toBe('RECORDS_ISSUANCE');
    expect(current.currentHandlerRole).toBe('RECORDS_CLERK');
  });

  it('rejects an action by the wrong role even when the stage is correct', () => {
    const result = validateApplicationTransition(
      application('app-head'),
      'SUBMIT_TO_COMMUNE_LEADER',
      user('appraisal'),
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('Bạn không có quyền thực hiện thao tác này.');
  });

  it('splits supplementation at intake and appraisal and returns to the originating queue', () => {
    const intake = application('app-intake-supplement');
    const intakeResult = validateApplicationTransition(
      intake,
      'SUBMIT_SUPPLEMENT',
      user('citizen'),
      new Date('2026-07-20T00:00:00.000Z'),
    );
    expect(intakeResult).toMatchObject({
      allowed: true,
      nextStage: 'INTAKE',
      nextHandlerRole: 'RECEPTION_OFFICER',
      nextPublicStatus: 'SUBMITTED',
    });

    const appraisal = application('app-appraisal-supplement');
    const appraisalResult = validateApplicationTransition(
      appraisal,
      'SUBMIT_SUPPLEMENT',
      user('citizen'),
      new Date('2026-07-20T00:00:00.000Z'),
    );
    expect(appraisalResult).toMatchObject({
      allowed: true,
      nextStage: 'APPRAISAL',
      nextHandlerRole: 'APPRAISAL_OFFICER',
      nextPublicStatus: 'UNDER_REVIEW',
    });
  });

  it('blocks supplementation after its deadline', () => {
    const result = validateApplicationTransition(
      application('app-appraisal-supplement'),
      'SUBMIT_SUPPLEMENT',
      user('citizen'),
      new Date('2026-08-02T00:00:00.000Z'),
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('Thời hạn bổ sung hồ sơ đã hết.');
  });

  it('requires appraisal calculation before submission to Head', () => {
    const pending = application('app-appraisal');
    pending.appraisalConclusion = 'ELIGIBLE';
    const result = validateApplicationTransition(pending, 'SUBMIT_TO_HEAD', user('appraisal'));
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain('Không thể tính mức trợ cấp');
  });

  it('requires publication before archive and prevents duplicate publication', () => {
    const issued = application('app-result');
    expect(
      validateApplicationTransition(issued, 'ARCHIVE_APPLICATION', user('records')).allowed,
    ).toBe(false);
    issued.resultPublishedAt = '2026-07-13T12:00:00.000Z';
    expect(
      validateApplicationTransition(issued, 'ARCHIVE_APPLICATION', user('records')).allowed,
    ).toBe(true);
    expect(validateApplicationTransition(issued, 'PUBLISH_RESULT', user('records')).allowed).toBe(
      false,
    );
  });
});
