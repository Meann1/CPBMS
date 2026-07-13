import { delay, http, HttpResponse } from 'msw';

import { MESSAGES } from '../shared/constants/messages';
import {
  canAccessApplicationQueue,
  hasPermission,
  rolePermissions,
  validateApplicationTransition,
} from '../shared/permissions/authorization';
import {
  APPLICATION_TRANSITION_ACTIONS,
  SYSTEM_ROLES,
  type ApiErrorResponse,
  type Application,
  type ApplicationTransitionAction,
  type AuditLog,
  type DashboardSummary,
  type ItemDistribution,
  type MockDatabase,
  type OcrJob,
  type PaginatedResponse,
  type Permission,
  type Policy,
  type ProcessingHistoryEntry,
  type Report,
  type SystemRole,
  type User,
} from '../shared/types/domain';
import { DEMO_PASSWORD } from './data/seed';
import { mockStore } from './store/mockStore';

const API = '/api';
const DEFAULT_DELAY_MS = 180;
const OCR_DELAY_MS = 650;

const nowIso = () => new Date().toISOString();
const createId = (prefix: string) =>
  `${prefix}-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;

const wait = (milliseconds = DEFAULT_DELAY_MS) => delay(milliseconds);

const apiError = (
  status: number,
  code: string,
  message: string,
  messageId?: ApiErrorResponse['messageId'],
  fieldErrors?: Record<string, string>,
) => HttpResponse.json<ApiErrorResponse>({ code, message, messageId, fieldErrors }, { status });

const getToken = (request: Request) => {
  const value = request.headers.get('authorization');
  return value?.startsWith('Bearer ') ? value.slice(7) : undefined;
};

const getOptionalUser = (request: Request): User | undefined => {
  const state = mockStore.getState();
  const token = getToken(request);
  if (!token || !state.session || token !== state.session.token) return undefined;
  if (new Date(state.session.expiresAt).getTime() <= Date.now()) return undefined;
  return state.users.find((user) => user.id === state.session?.userId && user.status === 'ACTIVE');
};

type AuthResult = { user: User; response?: never } | { user?: never; response: Response };

const requireUser = (request: Request, permission?: Permission): AuthResult => {
  const state = mockStore.getState();
  if (state.scenario === 'server-error') {
    return { response: apiError(500, 'SERVER_ERROR', MESSAGES['MSG-75'], 'MSG-75') };
  }
  const user = getOptionalUser(request);
  if (!user) return { response: apiError(401, 'AUTH_REQUIRED', 'Vui lòng đăng nhập để tiếp tục.') };
  if (state.scenario === 'forbidden' || (permission && !hasPermission(user, permission))) {
    return { response: apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03') };
  }
  return { user };
};

const parseJson = async <T>(request: Request): Promise<T> => (await request.json()) as T;

const paginate = <T>(items: T[], url: URL): PaginatedResponse<T> => {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') ?? 10)));
  const start = (page - 1) * pageSize;
  return {
    data: items.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      total: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
    },
  };
};

const searchable = (values: Array<string | undefined>, query: string) =>
  values.some((value) => value?.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')));

const addAudit = (
  draft: MockDatabase,
  user: User,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  severity: AuditLog['severity'] = 'INFO',
) => {
  draft.auditLogs.unshift({
    id: createId('audit'),
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action,
    entityType,
    entityId,
    severity,
    summary,
    timestamp: nowIso(),
  });
};

const addNotification = (
  draft: MockDatabase,
  userId: string,
  title: string,
  content: string,
  deepLink?: string,
) => {
  const externalFailed = draft.scenario === 'notification-failure';
  draft.notifications.unshift({
    id: createId('notification'),
    userId,
    title,
    content,
    type: externalFailed ? 'WARNING' : 'INFO',
    read: false,
    deepLink,
    deliveryStatus: externalFailed ? 'PENDING_EXTERNAL' : 'DELIVERED',
    createdAt: nowIso(),
  });
};

const userForRole = (draft: MockDatabase, role: SystemRole) =>
  draft.users.find((candidate) => candidate.role === role && candidate.status === 'ACTIVE');

const accessibleApplications = (state: MockDatabase, user: User) => {
  if (user.role === 'CITIZEN')
    return state.applications.filter((item) => item.citizenUserId === user.id);
  if (user.role === 'SYSTEM_ADMINISTRATOR') return [];
  return state.applications.filter((item) => {
    if (canAccessApplicationQueue(user, item)) return true;
    return item.history.some((entry) => entry.actorRole === user.role);
  });
};

const buildDashboard = (state: MockDatabase, user: User): DashboardSummary => {
  const applications = accessibleApplications(state, user);
  if (user.role === 'MANAGEMENT_OFFICER') {
    return {
      total: state.beneficiaries.length,
      pending: state.inboundReceipts.filter((item) => item.status === 'DRAFT').length,
      completed: state.distributions.filter((item) => item.status === 'CONFIRMED').length,
      rejected: 0,
      overdue: 0,
      recentActivities: state.auditLogs
        .slice(0, 5)
        .map((item) => ({ id: item.id, title: item.summary, timestamp: item.timestamp })),
    };
  }
  if (user.role === 'SYSTEM_ADMINISTRATOR') {
    return {
      total: state.users.length,
      pending: state.users.filter((item) => item.status === 'PENDING_VERIFICATION').length,
      completed: state.users.filter((item) => item.status === 'ACTIVE').length,
      rejected: state.users.filter((item) => item.status === 'INACTIVE').length,
      overdue: state.users.filter((item) => item.status === 'LOCKED').length,
      recentActivities: state.auditLogs
        .slice(0, 5)
        .map((item) => ({ id: item.id, title: item.summary, timestamp: item.timestamp })),
    };
  }
  return {
    total: applications.length,
    pending: applications.filter(
      (item) => !['ARCHIVED', 'REJECTED', 'CANCELLED'].includes(item.workflowStage),
    ).length,
    completed: applications.filter((item) =>
      ['DECISION_ISSUED', 'ARCHIVED'].includes(item.publicStatus),
    ).length,
    rejected: applications.filter((item) => item.publicStatus === 'REJECTED').length,
    overdue: applications.filter((item) =>
      item.supplementRequests.some(
        (request) => request.status === 'OPEN' && new Date(request.deadline).getTime() < Date.now(),
      ),
    ).length,
    recentActivities: applications
      .flatMap((item) => item.history)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 5)
      .map((item) => ({ id: item.id, title: item.action, timestamp: item.timestamp })),
  };
};

const authHandlers = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    await wait();
    const state = mockStore.getState();
    if (state.scenario === 'server-error')
      return apiError(500, 'SERVER_ERROR', MESSAGES['MSG-75'], 'MSG-75');
    const body = await parseJson<{ username?: string; identifier?: string; password?: string }>(
      request,
    );
    const submittedIdentifier = body.identifier ?? body.username;
    const user = state.users.find((candidate) =>
      [candidate.username, candidate.email, candidate.phone].some(
        (identifier) => identifier === submittedIdentifier,
      ),
    );
    if (!user || body.password !== DEMO_PASSWORD) {
      if (user) {
        mockStore.update((draft) => {
          const record = draft.users.find((candidate) => candidate.id === user.id);
          if (record) record.failedLoginAttempts += 1;
        });
      }
      return apiError(401, 'INVALID_CREDENTIALS', MESSAGES['MSG-10'], 'MSG-10');
    }
    if (user.status !== 'ACTIVE')
      return apiError(403, 'ACCOUNT_INACTIVE', MESSAGES['MSG-11'], 'MSG-11');
    const createdAt = nowIso();
    const session = {
      token: `demo-session-${user.id}-${Date.now()}`,
      userId: user.id,
      createdAt,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
    };
    mockStore.update((draft) => {
      draft.session = session;
      const record = draft.users.find((candidate) => candidate.id === user.id);
      if (record) record.failedLoginAttempts = 0;
      addAudit(draft, user, 'LOGIN', 'Session', session.token, 'Đăng nhập tài khoản demo.');
    });
    const authenticatedUser = {
      ...user,
      permissions: user.permissions ?? rolePermissions[user.role],
    };
    return HttpResponse.json({
      token: session.token,
      user: authenticatedUser,
      session,
      message: MESSAGES['MSG-09'],
    });
  }),
  http.get(`${API}/auth/session`, async ({ request }) => {
    await wait(80);
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    return HttpResponse.json({ user: auth.user, session: mockStore.getState().session });
  }),
  http.get(`${API}/auth/me`, async ({ request }) => {
    await wait(80);
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    return HttpResponse.json({ user: auth.user, session: mockStore.getState().session });
  }),
  http.post(`${API}/auth/logout`, async ({ request }) => {
    await wait(80);
    const user = getOptionalUser(request);
    mockStore.update((draft) => {
      if (user)
        addAudit(
          draft,
          user,
          'LOGOUT',
          'Session',
          draft.session?.token ?? 'none',
          'Đăng xuất tài khoản demo.',
        );
      draft.session = null;
    });
    return HttpResponse.json({ success: true });
  }),
  http.post(`${API}/auth/register`, async ({ request }) => {
    await wait();
    const body = await parseJson<Partial<User> & { password?: string; verificationCode?: string }>(
      request,
    );
    if (
      !body.fullName ||
      !body.username ||
      !body.email ||
      !body.phone ||
      !body.citizenId ||
      !body.password
    ) {
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    }
    const state = mockStore.getState();
    if (
      state.users.some(
        (user) =>
          user.username === body.username ||
          user.email === body.email ||
          user.phone === body.phone ||
          user.citizenId === body.citizenId,
      )
    ) {
      return apiError(409, 'DUPLICATE_ACCOUNT', MESSAGES['MSG-02'], 'MSG-02');
    }
    const created: User = {
      id: createId('user'),
      username: body.username,
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      citizenId: body.citizenId,
      role: 'CITIZEN',
      permissions: [...rolePermissions.CITIZEN],
      status: 'ACTIVE',
      title: 'Công dân',
      administrativeArea: ADMINISTRATIVE_AREA_FALLBACK,
      failedLoginAttempts: 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.users.push(created);
    });
    return HttpResponse.json({ data: created, message: MESSAGES['MSG-07'] }, { status: 201 });
  }),
  http.post(`${API}/auth/forgot-password`, async ({ request }) => {
    await wait();
    const { contact } = await parseJson<{ contact?: string }>(request);
    if (!contact) return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    return HttpResponse.json({
      verificationToken: 'demo-reset-token',
      message: MESSAGES['MSG-14'],
    });
  }),
  http.post(`${API}/auth/send-verification`, async ({ request }) => {
    await wait();
    const body = await parseJson<{
      contact?: string;
      email?: string;
      phone?: string;
      purpose?: string;
    }>(request);
    if (!body.contact && !body.email && !body.phone) {
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    }
    return HttpResponse.json({
      data: { expiresInSeconds: 300, demoCode: '123456' },
      message: MESSAGES['MSG-14'],
    });
  }),
  http.post(`${API}/auth/reset-password`, async ({ request }) => {
    await wait();
    const body = await parseJson<{
      contact?: string;
      verificationCode?: string;
      password?: string;
      confirmPassword?: string;
    }>(request);
    if (
      !body.contact ||
      !/^\d{6}$/.test(body.verificationCode ?? '') ||
      !body.password ||
      body.password.length < 8 ||
      body.password !== body.confirmPassword
    ) {
      return apiError(422, 'RESET_PASSWORD_INVALID', MESSAGES['MSG-15'], 'MSG-15');
    }
    const account = mockStore
      .getState()
      .users.find(
        (user) =>
          user.email === body.contact ||
          user.phone === body.contact ||
          user.username === body.contact,
      );
    if (!account) return apiError(404, 'ACCOUNT_NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    mockStore.update((draft) => {
      const target = draft.users.find((user) => user.id === account.id)!;
      target.failedLoginAttempts = 0;
      target.updatedAt = nowIso();
      addAudit(
        draft,
        target,
        'PASSWORD_RESET',
        'User',
        target.id,
        'Đặt lại mật khẩu qua mã xác thực mô phỏng.',
      );
    });
    return HttpResponse.json({ success: true, message: MESSAGES['MSG-13'] });
  }),
  http.post(`${API}/auth/change-password`, async ({ request }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const body = await parseJson<{
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
    }>(request);
    if (
      body.currentPassword !== DEMO_PASSWORD ||
      !body.newPassword ||
      body.newPassword.length < 8 ||
      body.newPassword !== body.confirmPassword
    ) {
      return apiError(422, 'CHANGE_PASSWORD_INVALID', MESSAGES['MSG-15'], 'MSG-15');
    }
    mockStore.update((draft) => {
      const target = draft.users.find((user) => user.id === auth.user.id)!;
      target.updatedAt = nowIso();
      addAudit(
        draft,
        auth.user,
        'PASSWORD_CHANGE',
        'User',
        auth.user.id,
        'Đổi mật khẩu tài khoản demo.',
      );
    });
    return HttpResponse.json({ success: true, message: MESSAGES['MSG-12'] });
  }),
];

const ADMINISTRATIVE_AREA_FALLBACK = 'Xã Minh Tân (dữ liệu mô phỏng)';

const dashboardHandlers = [
  http.get(`${API}/dashboard/:scope`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const allowedScope = auth.user.role.toLocaleLowerCase().replaceAll('_', '-');
    const aliases: Record<SystemRole, string[]> = {
      CITIZEN: ['citizen'],
      RECEPTION_OFFICER: ['reception', 'reception-officer'],
      APPRAISAL_OFFICER: ['appraisal', 'appraisal-officer'],
      HEAD_OF_DIVISION: ['head', 'division-head'],
      COMMUNE_LEADER: ['leader', 'commune-leader'],
      RECORDS_CLERK: ['records', 'records-clerk'],
      MANAGEMENT_OFFICER: ['management', 'management-officer'],
      SYSTEM_ADMINISTRATOR: ['admin', 'administration', 'system-administrator'],
    };
    if (
      !aliases[auth.user.role].includes(String(params.scope)) &&
      String(params.scope) !== allowedScope
    ) {
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    }
    return HttpResponse.json({ data: buildDashboard(mockStore.getState(), auth.user) });
  }),
  http.get(`${API}/dashboards/:scope`, async ({ request }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    return HttpResponse.json({ data: buildDashboard(mockStore.getState(), auth.user) });
  }),
];

const policyHandlers = [
  http.get(`${API}/policies/benefit-rules`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'BENEFIT_RULE_VIEW');
    if (auth.response) return auth.response;
    const policyId = new URL(request.url).searchParams.get('policyId');
    const items = mockStore
      .getState()
      .benefitRules.filter((rule) => !policyId || rule.policyId === policyId);
    return HttpResponse.json({ data: items });
  }),
  http.post(`${API}/policies/benefit-rules`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'BENEFIT_RULE_CONFIGURE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const policyId = String(body.policyId ?? '');
    const name = String(body.name ?? '');
    const formula = String(body.formula ?? '');
    const supportLevel = Number(body.supportLevel ?? body.rate ?? 0);
    if (!policyId || !name || !formula || !Number.isFinite(supportLevel) || supportLevel < 0) {
      return apiError(422, 'RULE_INVALID', MESSAGES['MSG-57'], 'MSG-57');
    }
    const state = mockStore.getState();
    if (!state.policies.some((policy) => policy.id === policyId)) {
      return apiError(404, 'POLICY_NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    }
    const rule: MockDatabase['benefitRules'][number] = {
      id: createId('rule'),
      policyId,
      code: String(body.code ?? `QT-${String(state.benefitRules.length + 1).padStart(3, '0')}`),
      name,
      version: Number(body.version ?? 1),
      eligibilityConditions: Array.isArray(body.eligibilityConditions)
        ? body.eligibilityConditions.map(String)
        : [],
      formula,
      supportLevel,
      effectiveDate: String(body.effectiveDate ?? new Date().toISOString().slice(0, 10)),
      priority: Number(body.priority ?? 1),
      status:
        body.status === 'ACTIVE' || body.status === 'DEPRECATED' ? body.status : ('DRAFT' as const),
      usedInCalculation: false,
    };
    mockStore.update((draft) => {
      draft.benefitRules.push(rule);
      addAudit(
        draft,
        auth.user,
        'BENEFIT_RULE_CREATE',
        'BenefitRule',
        rule.id,
        `Tạo quy tắc ${rule.code}.`,
      );
    });
    return HttpResponse.json({ data: rule, message: MESSAGES['MSG-55'] }, { status: 201 });
  }),
  http.get(`${API}/policies`, async ({ request }) => {
    await wait();
    const url = new URL(request.url);
    const state = mockStore.getState();
    const user = getOptionalUser(request);
    let items = state.policies.filter((policy) =>
      user && ['HEAD_OF_DIVISION', 'MANAGEMENT_OFFICER'].includes(user.role)
        ? true
        : policy.status === 'ACTIVE' &&
          policy.published &&
          new Date(policy.effectiveDate).getTime() <= Date.now(),
    );
    const q = url.searchParams.get('q')?.trim();
    const category = url.searchParams.get('category');
    const status = url.searchParams.get('status');
    if (q) items = items.filter((item) => searchable([item.code, item.name, item.summary], q));
    if (category) items = items.filter((item) => item.category === category);
    if (status && user) items = items.filter((item) => item.status === status);
    if (state.scenario === 'empty') items = [];
    return HttpResponse.json(paginate(items, url));
  }),
  http.get(`${API}/policies/:policyId`, async ({ request, params }) => {
    await wait();
    const state = mockStore.getState();
    const policy = state.policies.find((item) => item.id === params.policyId);
    if (!policy) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const user = getOptionalUser(request);
    if ((!user || user.role === 'CITIZEN') && !(policy.status === 'ACTIVE' && policy.published)) {
      return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    }
    return HttpResponse.json({
      data: policy,
      benefitRules: state.benefitRules.filter(
        (rule) =>
          rule.policyId === policy.id &&
          (user?.role === 'HEAD_OF_DIVISION' || rule.status === 'ACTIVE'),
      ),
    });
  }),
  http.post(`${API}/policies/:policyId/publication`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'POLICY_PUBLISH');
    if (auth.response) return auth.response;
    const existing = mockStore.getState().policies.find((item) => item.id === params.policyId);
    if (!existing) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (existing.expiryDate && new Date(existing.expiryDate).getTime() < Date.now()) {
      return apiError(409, 'POLICY_EXPIRED', MESSAGES['MSG-57'], 'MSG-57');
    }
    let updated!: Policy;
    mockStore.update((draft) => {
      const target = draft.policies.find((item) => item.id === params.policyId)!;
      target.status = 'ACTIVE';
      target.published = true;
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        'POLICY_PUBLISH',
        'Policy',
        target.id,
        `Công bố chính sách ${target.code}.`,
      );
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-58'] });
  }),
  http.post(`${API}/policies`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'POLICY_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<Policy> & { applicableArea?: string }>(request);
    if (!body.code || !body.name || !body.category || !body.legalBasis || !body.effectiveDate) {
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    }
    const state = mockStore.getState();
    if (state.policies.some((item) => item.code === body.code && item.status !== 'INACTIVE')) {
      return apiError(409, 'POLICY_OVERLAP', MESSAGES['MSG-57'], 'MSG-57');
    }
    const policy: Policy = {
      id: createId('policy'),
      code: body.code,
      name: body.name,
      category: body.category,
      summary: body.summary ?? body.description ?? '',
      description: body.description ?? '',
      legalBasis: body.legalBasis,
      issuer: body.issuer ?? 'Ủy ban nhân dân cấp xã',
      effectiveDate: body.effectiveDate,
      expiryDate: body.expiryDate,
      applicableAreas: body.applicableAreas?.length
        ? body.applicableAreas
        : [body.applicableArea ?? ADMINISTRATIVE_AREA_FALLBACK],
      requiredDocuments: body.requiredDocuments?.length
        ? body.requiredDocuments
        : ['Đơn đề nghị', 'Giấy tờ chứng minh điều kiện hưởng'],
      status: 'DRAFT',
      published: false,
      version: 1,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.policies.push(policy);
      addAudit(
        draft,
        auth.user,
        'POLICY_CREATE',
        'Policy',
        policy.id,
        `Tạo chính sách ${policy.code}.`,
      );
    });
    return HttpResponse.json({ data: policy, message: MESSAGES['MSG-53'] }, { status: 201 });
  }),
  http.patch(`${API}/policies/:policyId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'POLICY_UPDATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<Policy> & { action?: 'PUBLISH' | 'DEACTIVATE' }>(request);
    const state = mockStore.getState();
    const existing = state.policies.find((item) => item.id === params.policyId);
    if (!existing) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (body.action === 'DEACTIVATE') {
      if (!hasPermission(auth.user, 'POLICY_DEACTIVATE'))
        return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
      const hasDependency = state.applications.some(
        (item) =>
          item.policyId === existing.id &&
          !['ARCHIVED', 'REJECTED', 'CANCELLED'].includes(item.workflowStage),
      );
      if (hasDependency)
        return apiError(409, 'POLICY_HAS_DEPENDENCIES', MESSAGES['MSG-02'], 'MSG-02');
    }
    if (body.action === 'PUBLISH' && !hasPermission(auth.user, 'POLICY_PUBLISH'))
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    let updated!: Policy;
    mockStore.update((draft) => {
      const target = draft.policies.find((item) => item.id === params.policyId)!;
      Object.assign(target, body, { updatedAt: nowIso() });
      if (body.action === 'PUBLISH') {
        target.status = 'ACTIVE';
        target.published = true;
      }
      if (body.action === 'DEACTIVATE') {
        target.status = 'INACTIVE';
        target.published = false;
      }
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        `POLICY_${body.action ?? 'UPDATE'}`,
        'Policy',
        target.id,
        `Cập nhật chính sách ${target.code}.`,
      );
    });
    return HttpResponse.json({
      data: updated,
      message:
        body.action === 'PUBLISH'
          ? MESSAGES['MSG-58']
          : body.action === 'DEACTIVATE'
            ? MESSAGES['MSG-54']
            : MESSAGES['MSG-53'],
    });
  }),
  http.get(`${API}/benefit-rules`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'BENEFIT_RULE_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({ data: mockStore.getState().benefitRules });
  }),
  http.post(`${API}/benefit-rules`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'BENEFIT_RULE_CONFIGURE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    if (
      !body.policyId ||
      !body.code ||
      !body.name ||
      !body.formula ||
      Number(body.supportLevel) < 0
    )
      return apiError(422, 'RULE_INVALID', MESSAGES['MSG-57'], 'MSG-57');
    const rule = {
      id: createId('rule'),
      policyId: String(body.policyId),
      code: String(body.code),
      name: String(body.name),
      version: Number(body.version ?? 1),
      eligibilityConditions: Array.isArray(body.eligibilityConditions)
        ? body.eligibilityConditions.map(String)
        : [],
      formula: String(body.formula),
      supportLevel: Number(body.supportLevel ?? 0),
      effectiveDate: String(body.effectiveDate ?? new Date().toISOString().slice(0, 10)),
      priority: Number(body.priority ?? 1),
      status: 'DRAFT' as const,
      usedInCalculation: false,
    };
    mockStore.update((draft) => {
      draft.benefitRules.push(rule);
      addAudit(
        draft,
        auth.user,
        'BENEFIT_RULE_CREATE',
        'BenefitRule',
        rule.id,
        `Tạo quy tắc ${rule.code}.`,
      );
    });
    return HttpResponse.json({ data: rule, message: MESSAGES['MSG-55'] }, { status: 201 });
  }),
];

type UiApplicationTransitionAction =
  | ApplicationTransitionAction
  | 'REQUEST_SUPPLEMENT'
  | 'EXPORT_RECEIPT'
  | 'SAVE_APPRAISAL'
  | 'REJECT_AT_HEAD'
  | 'REJECT_AT_FINAL'
  | 'CREATE_DECISION_DRAFT'
  | 'RETRACT_DECISION';

interface UiApplicationTransitionBody {
  action?: UiApplicationTransitionAction;
  comment?: string;
  reason?: string;
  deadline?: string;
  requiredDocuments?: string[];
  headOpinion?: string;
  appraisalConclusion?: Application['appraisalConclusion'];
  appraisalNote?: string;
  calculation?: Application['calculation'];
  documents?: Application['documents'];
  payload?: Record<string, unknown>;
  decisionCode?: string;
  decisionTitle?: string;
}

const appendSameStageHistory = (
  draft: MockDatabase,
  application: Application,
  user: User,
  action: string,
  comment?: string,
) => {
  application.history.push({
    id: createId('history'),
    applicationId: application.id,
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    actorTitle: user.title,
    action,
    previousPublicStatus: application.publicStatus,
    newPublicStatus: application.publicStatus,
    previousStage: application.workflowStage,
    newStage: application.workflowStage,
    timestamp: nowIso(),
    comment,
  });
  application.updatedAt = nowIso();
  addAudit(draft, user, action, 'Application', application.id, `${action}: ${application.code}.`);
};

const handleUiApplicationTransition = async (request: Request, applicationId: string) => {
  await wait();
  const auth = requireUser(request);
  if (auth.response) return auth.response;
  const body = await parseJson<UiApplicationTransitionBody>(request);
  if (!body.action) return apiError(422, 'INVALID_ACTION', MESSAGES['MSG-02'], 'MSG-02');

  const state = mockStore.getState();
  const application = state.applications.find((item) => item.id === applicationId);
  if (!application) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  const payload = body.payload ?? {};
  const payloadText = (key: string) =>
    typeof payload[key] === 'string' ? String(payload[key]).trim() : undefined;
  const reason = body.reason?.trim() || payloadText('reason');

  if (body.action === 'EXPORT_RECEIPT') {
    if (
      auth.user.role !== 'RECEPTION_OFFICER' ||
      !hasPermission(auth.user, 'RECEIPT_EXPORT') ||
      application.workflowStage !== 'INTAKE'
    ) {
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    }
    let updated!: Application;
    mockStore.update((draft) => {
      const target = draft.applications.find((item) => item.id === application.id)!;
      appendSameStageHistory(
        draft,
        target,
        auth.user,
        'EXPORT_RECEIPT',
        'Xuất phiếu tiếp nhận hồ sơ.',
      );
      updated = structuredClone(target);
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-25'] });
  }

  if (body.action === 'SAVE_APPRAISAL') {
    if (
      auth.user.role !== 'APPRAISAL_OFFICER' ||
      !hasPermission(auth.user, 'APPLICATION_APPRAISE') ||
      application.workflowStage !== 'APPRAISAL'
    ) {
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    }
    const conclusion = payloadText('eligibilityResult');
    const note = payloadText('note');
    const amount = Number(payload.benefitAmount);
    if (
      !['ELIGIBLE', 'INELIGIBLE'].includes(conclusion ?? '') ||
      !note ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    }
    const benefitRule = state.benefitRules.find((rule) => rule.policyId === application.policyId);
    let updated!: Application;
    mockStore.update((draft) => {
      const target = draft.applications.find((item) => item.id === application.id)!;
      target.appraisalConclusion = conclusion as 'ELIGIBLE' | 'INELIGIBLE';
      target.appraisalNote = note;
      target.calculation = {
        id: target.calculation?.id ?? createId('calculation'),
        applicationId: target.id,
        benefitRuleId: benefitRule?.id ?? 'manual-demo-rule',
        benefitRuleVersion: benefitRule?.version ?? 1,
        formula: benefitRule?.formula ?? 'Mức đề xuất từ kết quả thẩm định',
        parameters: { proposedAmount: amount },
        calculatedAmount: amount,
        finalAmount: amount,
        calculatedAt: nowIso(),
        calculatedBy: auth.user.id,
      };
      appendSameStageHistory(draft, target, auth.user, 'SAVE_APPRAISAL', note);
      updated = structuredClone(target);
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-35'] });
  }

  if (body.action === 'CREATE_DECISION_DRAFT') {
    if (
      auth.user.role !== 'RECORDS_CLERK' ||
      !hasPermission(auth.user, 'OFFICIAL_DOCUMENT_CREATE') ||
      application.workflowStage !== 'RECORDS_ISSUANCE'
    ) {
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    }
    let updated!: Application;
    mockStore.update((draft) => {
      const target = draft.applications.find((item) => item.id === application.id)!;
      if (!target.decisionDocumentId) {
        const document = {
          id: createId('official-document'),
          applicationId: target.id,
          documentCode:
            body.decisionCode ?? payloadText('decisionCode') ?? `QD-DRAFT-${target.code}`,
          title:
            body.decisionTitle ??
            payloadText('decisionTitle') ??
            `Quyết định cho hồ sơ ${target.code}`,
          status: 'DRAFT' as const,
          version: 1,
          fileUrl: `/mock-files/decision-${target.id}.pdf`,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        draft.officialDocuments.push(document);
        target.decisionDocumentId = document.id;
      }
      appendSameStageHistory(
        draft,
        target,
        auth.user,
        'CREATE_DECISION_DRAFT',
        'Tạo dự thảo quyết định.',
      );
      updated = structuredClone(target);
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-40'] });
  }

  if (body.action === 'RETRACT_DECISION') {
    if (
      auth.user.role !== 'RECORDS_CLERK' ||
      !hasPermission(auth.user, 'OFFICIAL_DOCUMENT_RETRACT')
    ) {
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    }
    if (!reason) return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const officialDocument = state.officialDocuments.find(
      (item) =>
        item.id === application.decisionDocumentId && ['ISSUED', 'ARCHIVED'].includes(item.status),
    );
    if (!officialDocument)
      return apiError(409, 'INVALID_DOCUMENT_STATUS', MESSAGES['MSG-02'], 'MSG-02');
    let updated!: Application;
    mockStore.update((draft) => {
      const target = draft.applications.find((item) => item.id === application.id)!;
      const document = draft.officialDocuments.find((item) => item.id === officialDocument.id)!;
      const previousStage = target.workflowStage;
      const previousStatus = target.publicStatus;
      document.status = 'RETRACTED';
      document.retractionReason = reason;
      document.updatedAt = nowIso();
      target.workflowStage = 'RECORDS_ISSUANCE';
      target.publicStatus = 'APPROVED';
      target.currentHandlerRole = 'RECORDS_CLERK';
      target.assignedUserId = auth.user.id;
      target.resultPublishedAt = undefined;
      target.history.push({
        id: createId('history'),
        applicationId: target.id,
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: auth.user.role,
        actorTitle: auth.user.title,
        action: 'RETRACT_DECISION',
        previousPublicStatus: previousStatus,
        newPublicStatus: target.publicStatus,
        previousStage,
        newStage: target.workflowStage,
        timestamp: nowIso(),
        comment: reason,
      });
      target.updatedAt = nowIso();
      addAudit(
        draft,
        auth.user,
        'RETRACT_DECISION',
        'OfficialDocument',
        document.id,
        reason,
        'CRITICAL',
      );
      updated = structuredClone(target);
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-05'] });
  }

  const aliases: Partial<Record<UiApplicationTransitionAction, ApplicationTransitionAction>> = {
    REJECT_AT_HEAD: 'REJECT_AS_HEAD',
    REJECT_AT_FINAL: 'REJECT_AS_FINAL',
    REQUEST_SUPPLEMENT:
      auth.user.role === 'RECEPTION_OFFICER'
        ? 'REQUEST_SUPPLEMENT_AT_INTAKE'
        : auth.user.role === 'APPRAISAL_OFFICER'
          ? 'REQUEST_SUPPLEMENT_AT_APPRAISAL'
          : undefined,
  };
  const canonicalAction = aliases[body.action] ?? body.action;
  if (!APPLICATION_TRANSITION_ACTIONS.includes(canonicalAction as ApplicationTransitionAction)) {
    return apiError(422, 'INVALID_ACTION', MESSAGES['MSG-02'], 'MSG-02');
  }
  const action = canonicalAction as ApplicationTransitionAction;
  if (action === 'SIGN_DECISION' && state.scenario === 'signature-failure') {
    return apiError(503, 'SIGNATURE_FAILED', MESSAGES['MSG-44'], 'MSG-44');
  }

  const eligibilityResult = payloadText('eligibilityResult');
  const appraisalConclusion =
    body.appraisalConclusion ??
    (eligibilityResult === 'ELIGIBLE' || eligibilityResult === 'INELIGIBLE'
      ? eligibilityResult
      : undefined);
  const appraisalNote = body.appraisalNote ?? payloadText('note');
  const headOpinion = body.headOpinion ?? payloadText('opinion');
  const benefitAmount = Number(payload.benefitAmount);
  const benefitRule = state.benefitRules.find((rule) => rule.policyId === application.policyId);
  const calculation =
    body.calculation ??
    (Number.isFinite(benefitAmount) && benefitAmount >= 0
      ? {
          id: application.calculation?.id ?? createId('calculation'),
          applicationId: application.id,
          benefitRuleId: benefitRule?.id ?? 'manual-demo-rule',
          benefitRuleVersion: benefitRule?.version ?? 1,
          formula: benefitRule?.formula ?? 'Mức đề xuất từ kết quả thẩm định',
          parameters: { proposedAmount: benefitAmount },
          calculatedAmount: benefitAmount,
          finalAmount: benefitAmount,
          calculatedAt: nowIso(),
          calculatedBy: auth.user.id,
        }
      : undefined);

  const candidate = structuredClone(application);
  if (reason) candidate.rejectionReason = reason;
  if (headOpinion) candidate.headOpinion = headOpinion;
  if (appraisalConclusion) candidate.appraisalConclusion = appraisalConclusion;
  if (appraisalNote) candidate.appraisalNote = appraisalNote;
  if (calculation) candidate.calculation = calculation;
  if (body.documents) candidate.documents = body.documents;

  let supplementRequest: Application['supplementRequests'][number] | undefined;
  if (action === 'REQUEST_SUPPLEMENT_AT_INTAKE' || action === 'REQUEST_SUPPLEMENT_AT_APPRAISAL') {
    const requiredDocuments = body.requiredDocuments ?? [];
    if (!reason || !requiredDocuments.length || !body.deadline) {
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    }
    supplementRequest = {
      id: createId('supplement'),
      applicationId: application.id,
      requestedBy: auth.user.id,
      requestedByRole: auth.user.role as 'RECEPTION_OFFICER' | 'APPRAISAL_OFFICER',
      returnStage: application.workflowStage as 'INTAKE' | 'APPRAISAL',
      reason,
      requiredDocuments,
      deadline: body.deadline,
      status: 'OPEN',
      createdAt: nowIso(),
    };
    candidate.supplementRequests.push(supplementRequest);
  }

  const validation = validateApplicationTransition(candidate, action, auth.user);
  if (!validation.allowed) {
    const status = validation.reason === MESSAGES['MSG-03'] ? 403 : 409;
    return apiError(
      status,
      status === 403 ? 'FORBIDDEN' : 'INVALID_TRANSITION',
      validation.reason ?? MESSAGES['MSG-02'],
      status === 403 ? 'MSG-03' : 'MSG-02',
    );
  }

  let updated!: Application;
  mockStore.update((draft) => {
    const target = draft.applications.find((item) => item.id === application.id)!;
    if (reason) target.rejectionReason = reason;
    if (headOpinion) target.headOpinion = headOpinion;
    if (appraisalConclusion) target.appraisalConclusion = appraisalConclusion;
    if (appraisalNote) target.appraisalNote = appraisalNote;
    if (calculation) target.calculation = calculation;
    if (body.documents) target.documents = body.documents;
    if (supplementRequest) {
      target.supplementRequests.push(supplementRequest);
      addNotification(
        draft,
        target.citizenUserId,
        'Yêu cầu bổ sung hồ sơ',
        reason!,
        `/citizen/applications/${target.id}/supplement`,
      );
    }
    if (action === 'SUBMIT_SUPPLEMENT') {
      const supplement = target.supplementRequests.find((item) => item.status === 'OPEN');
      if (supplement) {
        supplement.status = 'SUBMITTED';
        supplement.submittedAt = nowIso();
      }
    }
    if (action === 'CONFIRM_OCR') {
      target.documents.forEach((document) => {
        if (document.ocrStatus === 'COMPLETED') {
          document.ocrStatus = 'VERIFIED';
          document.verifiedBy = auth.user.id;
          document.verifiedAt = nowIso();
        }
      });
    }
    if (action === 'FINAL_APPROVE') target.finalDecision = 'APPROVED';
    if (action === 'SIGN_DECISION') ensureSignedDocument(draft, target, auth.user);
    if (action === 'ISSUE_DECISION') {
      const document = draft.officialDocuments.find(
        (item) => item.id === target.decisionDocumentId,
      );
      if (document) {
        document.documentCode =
          body.decisionCode ?? payloadText('decisionCode') ?? document.documentCode;
        document.title = body.decisionTitle ?? payloadText('decisionTitle') ?? document.title;
      }
      issueDocument(draft, target, auth.user);
    }
    if (action === 'PUBLISH_RESULT') {
      target.resultPublishedAt = nowIso();
      addNotification(
        draft,
        target.citizenUserId,
        'Kết quả hồ sơ đã được công bố',
        `Hồ sơ ${target.code} đã có kết quả.`,
        `/citizen/applications/${target.id}`,
      );
    }
    if (action === 'ARCHIVE_APPLICATION' && target.decisionDocumentId) {
      const document = draft.officialDocuments.find(
        (item) => item.id === target.decisionDocumentId,
      );
      if (document) document.status = 'ARCHIVED';
    }
    applyTransition(draft, target, auth.user, action, validation, body.comment ?? reason);
    updated = structuredClone(target);
  });
  return HttpResponse.json({ data: updated, message: transitionMessage(action) });
};

const applicationHandlers = [
  http.post(`${API}/applications/:applicationId/transition`, ({ request, params }) =>
    handleUiApplicationTransition(request, String(params.applicationId)),
  ),
  http.get(`${API}/applications`, async ({ request }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    let items = accessibleApplications(mockStore.getState(), auth.user);
    const q = url.searchParams.get('q')?.trim();
    const stage = url.searchParams.get('stage');
    const status = url.searchParams.get('status');
    if (q)
      items = items.filter((item) =>
        searchable([item.code, item.citizenName, item.citizenId, item.policyName], q),
      );
    if (stage) items = items.filter((item) => item.workflowStage === stage);
    if (status) items = items.filter((item) => item.publicStatus === status);
    if (mockStore.getState().scenario === 'empty') items = [];
    return HttpResponse.json(paginate(items, url));
  }),
  http.get(`${API}/applications/:applicationId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const application = mockStore
      .getState()
      .applications.find((item) => item.id === params.applicationId);
    if (!application) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (
      !accessibleApplications(mockStore.getState(), auth.user).some(
        (item) => item.id === application.id,
      )
    ) {
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    }
    return HttpResponse.json({ data: application });
  }),
  http.post(`${API}/applications`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'APPLICATION_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<Application> & { submit?: boolean }>(request);
    const state = mockStore.getState();
    const policy = state.policies.find(
      (item) => item.id === body.policyId && item.status === 'ACTIVE' && item.published,
    );
    if (!policy) return apiError(422, 'POLICY_NOT_APPLICABLE', MESSAGES['MSG-02'], 'MSG-02');
    if (
      state.applications.some(
        (item) =>
          item.citizenUserId === auth.user.id &&
          item.policyId === policy.id &&
          !['ARCHIVED', 'REJECTED', 'CANCELLED'].includes(item.workflowStage),
      )
    ) {
      return apiError(409, 'DUPLICATE_APPLICATION', MESSAGES['MSG-18'], 'MSG-18');
    }
    if (!body.address || !body.contactPhone || !body.details)
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const createdAt = nowIso();
    const application: Application = {
      id: createId('application'),
      code: `HS-${new Date().getFullYear()}-${String(state.applications.length + 1).padStart(4, '0')}`,
      citizenId: auth.user.citizenId ?? `DEMO-${auth.user.id}`,
      citizenUserId: auth.user.id,
      citizenName: auth.user.fullName,
      policyId: policy.id,
      policyCode: policy.code,
      policyName: policy.name,
      address: body.address,
      contactPhone: body.contactPhone,
      contactEmail: body.contactEmail ?? auth.user.email,
      submissionChannel: 'ONLINE',
      publicStatus: body.submit ? 'SUBMITTED' : 'DRAFT',
      workflowStage: body.submit ? 'INTAKE' : 'DRAFT',
      currentHandlerRole: body.submit ? 'RECEPTION_OFFICER' : 'CITIZEN',
      householdSize: Number(body.householdSize ?? 1),
      monthlyIncome: Number(body.monthlyIncome ?? 0),
      details: body.details,
      documents: body.documents ?? [],
      supplementRequests: [],
      finalDecision: 'PENDING',
      history: [],
      submittedAt: body.submit ? createdAt : undefined,
      createdAt,
      updatedAt: createdAt,
    };
    mockStore.update((draft) => {
      draft.applications.push(application);
      addAudit(
        draft,
        auth.user,
        body.submit ? 'APPLICATION_SUBMIT' : 'APPLICATION_DRAFT_SAVE',
        'Application',
        application.id,
        `Tạo hồ sơ ${application.code}.`,
      );
      if (body.submit) {
        const reception = userForRole(draft, 'RECEPTION_OFFICER');
        if (reception)
          addNotification(
            draft,
            reception.id,
            'Có hồ sơ mới',
            `Hồ sơ ${application.code} đang chờ tiếp nhận.`,
            `/reception/intakes/${application.id}`,
          );
      }
    });
    return HttpResponse.json(
      { data: application, message: body.submit ? MESSAGES['MSG-16'] : MESSAGES['MSG-17'] },
      { status: 201 },
    );
  }),
  http.patch(`${API}/applications/:applicationId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<Application>>(request);
    const state = mockStore.getState();
    const application = state.applications.find((item) => item.id === params.applicationId);
    if (!application) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const citizenDraft =
      auth.user.role === 'CITIZEN' &&
      application.citizenUserId === auth.user.id &&
      application.workflowStage === 'DRAFT' &&
      hasPermission(auth.user, 'APPLICATION_UPDATE_OWN_DRAFT');
    const intakeUpdate =
      auth.user.role === 'RECEPTION_OFFICER' &&
      application.workflowStage === 'INTAKE' &&
      hasPermission(auth.user, 'APPLICATION_INTAKE_UPDATE');
    const appraisalUpdate =
      auth.user.role === 'APPRAISAL_OFFICER' &&
      application.workflowStage === 'APPRAISAL' &&
      hasPermission(auth.user, 'APPLICATION_APPRAISE');
    const headUpdate =
      auth.user.role === 'HEAD_OF_DIVISION' &&
      ['HEAD_REVIEW', 'RETURNED_FOR_REREVIEW'].includes(application.workflowStage) &&
      hasPermission(auth.user, 'APPLICATION_REVIEW_AS_HEAD');
    if (!citizenDraft && !intakeUpdate && !appraisalUpdate && !headUpdate)
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    let updated!: Application;
    mockStore.update((draft) => {
      const target = draft.applications.find((item) => item.id === params.applicationId)!;
      const allowedFields: Array<keyof Application> =
        citizenDraft || intakeUpdate
          ? ['address', 'contactPhone', 'contactEmail', 'householdSize', 'monthlyIncome', 'details']
          : appraisalUpdate
            ? ['appraisalConclusion', 'appraisalNote', 'calculation', 'rejectionReason']
            : ['headOpinion', 'rejectionReason'];
      allowedFields.forEach((field) => {
        if (body[field] !== undefined) Object.assign(target, { [field]: body[field] });
      });
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        'APPLICATION_UPDATE',
        'Application',
        target.id,
        `Cập nhật hồ sơ ${target.code}.`,
      );
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-05'] });
  }),
  http.post(`${API}/applications/:applicationId/documents`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const state = mockStore.getState();
    const application = state.applications.find((item) => item.id === params.applicationId);
    if (!application) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const allowed =
      (auth.user.role === 'CITIZEN' &&
        application.citizenUserId === auth.user.id &&
        ['DRAFT', 'SUPPLEMENT_REQUIRED'].includes(application.publicStatus)) ||
      (auth.user.role === 'RECEPTION_OFFICER' &&
        application.workflowStage === 'INTAKE' &&
        hasPermission(auth.user, 'DOCUMENT_MANAGE'));
    if (!allowed) return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    const contentType = request.headers.get('content-type') ?? '';
    let payload: {
      name: string;
      mimeType: string;
      size: number;
      category?: string;
      required?: boolean;
    };
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file');
      payload = {
        name: file instanceof File ? file.name : String(form.get('name') ?? 'tai-lieu-demo.pdf'),
        mimeType:
          file instanceof File ? file.type : String(form.get('mimeType') ?? 'application/pdf'),
        size: file instanceof File ? file.size : Number(form.get('size') ?? 0),
        category: String(form.get('category') ?? 'OTHER'),
      };
    } else payload = await parseJson<typeof payload>(request);
    if (
      !state.configuration.allowedUploadTypes.includes(payload.mimeType) ||
      payload.size > state.configuration.maximumUploadSizeMb * 1024 * 1024
    ) {
      return apiError(422, 'INVALID_ATTACHMENT', MESSAGES['MSG-20'], 'MSG-20');
    }
    const document = {
      id: createId('document'),
      applicationId: application.id,
      name: payload.name,
      category: payload.category ?? 'OTHER',
      mimeType: payload.mimeType,
      size: payload.size,
      storageUrl: `/mock-files/${encodeURIComponent(payload.name)}`,
      uploadedAt: nowIso(),
      uploadedBy: auth.user.id,
      required: payload.required ?? false,
      ocrStatus: 'NOT_STARTED' as const,
    };
    mockStore.update((draft) => {
      draft.applications.find((item) => item.id === application.id)!.documents.push(document);
      addAudit(
        draft,
        auth.user,
        'DOCUMENT_UPLOAD',
        'ApplicationDocument',
        document.id,
        `Tải lên ${document.name}.`,
      );
    });
    return HttpResponse.json({ data: document, message: MESSAGES['MSG-05'] }, { status: 201 });
  }),
  http.post(`${API}/applications/:applicationId/supplements`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const body = await parseJson<{
      reason?: string;
      requiredDocuments?: string[];
      deadline?: string;
    }>(request);
    if (!body.reason || !body.requiredDocuments?.length || !body.deadline)
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const application = mockStore
      .getState()
      .applications.find((item) => item.id === params.applicationId);
    if (!application) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const action: ApplicationTransitionAction =
      auth.user.role === 'RECEPTION_OFFICER'
        ? 'REQUEST_SUPPLEMENT_AT_INTAKE'
        : 'REQUEST_SUPPLEMENT_AT_APPRAISAL';
    const requestRecord = {
      id: createId('supplement'),
      applicationId: application.id,
      requestedBy: auth.user.id,
      requestedByRole: auth.user.role as 'RECEPTION_OFFICER' | 'APPRAISAL_OFFICER',
      returnStage: application.workflowStage as 'INTAKE' | 'APPRAISAL',
      reason: body.reason,
      requiredDocuments: body.requiredDocuments,
      deadline: body.deadline,
      status: 'OPEN' as const,
      createdAt: nowIso(),
    };
    const candidate = structuredClone(application);
    candidate.supplementRequests.push(requestRecord);
    const validation = validateApplicationTransition(candidate, action, auth.user);
    if (!validation.allowed)
      return apiError(
        validation.reason === MESSAGES['MSG-03'] ? 403 : 409,
        'INVALID_TRANSITION',
        validation.reason ?? MESSAGES['MSG-02'],
      );
    mockStore.update((draft) => {
      const target = draft.applications.find((item) => item.id === application.id)!;
      target.supplementRequests.push(requestRecord);
      applyTransition(draft, target, auth.user, action, validation, body.reason);
      addNotification(
        draft,
        target.citizenUserId,
        'Yêu cầu bổ sung hồ sơ',
        body.reason!,
        `/citizen/applications/${target.id}/supplement`,
      );
    });
    return HttpResponse.json({ data: requestRecord, message: MESSAGES['MSG-21'] }, { status: 201 });
  }),
  http.post(`${API}/applications/:applicationId/transitions`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const body = await parseJson<{
      action?: ApplicationTransitionAction;
      comment?: string;
      reason?: string;
      headOpinion?: string;
      appraisalConclusion?: Application['appraisalConclusion'];
      appraisalNote?: string;
      calculation?: Application['calculation'];
      documents?: Application['documents'];
    }>(request);
    if (!body.action || !APPLICATION_TRANSITION_ACTIONS.includes(body.action))
      return apiError(422, 'INVALID_ACTION', MESSAGES['MSG-02'], 'MSG-02');
    const state = mockStore.getState();
    const application = state.applications.find((item) => item.id === params.applicationId);
    if (!application) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (body.action === 'SIGN_DECISION' && state.scenario === 'signature-failure')
      return apiError(503, 'SIGNATURE_FAILED', MESSAGES['MSG-44'], 'MSG-44');
    const candidate = structuredClone(application);
    if (body.reason) candidate.rejectionReason = body.reason;
    if (body.headOpinion) candidate.headOpinion = body.headOpinion;
    if (body.appraisalConclusion) candidate.appraisalConclusion = body.appraisalConclusion;
    if (body.appraisalNote) candidate.appraisalNote = body.appraisalNote;
    if (body.calculation) candidate.calculation = body.calculation;
    if (body.documents) candidate.documents = body.documents;
    const validation = validateApplicationTransition(candidate, body.action, auth.user);
    if (!validation.allowed) {
      const status = validation.reason === MESSAGES['MSG-03'] ? 403 : 409;
      return apiError(
        status,
        status === 403 ? 'FORBIDDEN' : 'INVALID_TRANSITION',
        validation.reason ?? MESSAGES['MSG-02'],
        status === 403 ? 'MSG-03' : 'MSG-02',
      );
    }
    let updated!: Application;
    mockStore.update((draft) => {
      const target = draft.applications.find((item) => item.id === application.id)!;
      if (body.reason) target.rejectionReason = body.reason;
      if (body.headOpinion) target.headOpinion = body.headOpinion;
      if (body.appraisalConclusion) target.appraisalConclusion = body.appraisalConclusion;
      if (body.appraisalNote) target.appraisalNote = body.appraisalNote;
      if (body.calculation) target.calculation = body.calculation;
      if (body.documents) target.documents = body.documents;
      if (body.action === 'SUBMIT_SUPPLEMENT') {
        const supplement = target.supplementRequests.find((item) => item.status === 'OPEN');
        if (supplement) {
          supplement.status = 'SUBMITTED';
          supplement.submittedAt = nowIso();
        }
      }
      if (body.action === 'CONFIRM_OCR') {
        target.documents.forEach((document) => {
          if (document.ocrStatus === 'COMPLETED') {
            document.ocrStatus = 'VERIFIED';
            document.verifiedBy = auth.user.id;
            document.verifiedAt = nowIso();
          }
        });
      }
      if (body.action === 'FINAL_APPROVE') target.finalDecision = 'APPROVED';
      if (body.action === 'SIGN_DECISION') ensureSignedDocument(draft, target, auth.user);
      if (body.action === 'ISSUE_DECISION') issueDocument(draft, target, auth.user);
      if (body.action === 'PUBLISH_RESULT') {
        target.resultPublishedAt = nowIso();
        addNotification(
          draft,
          target.citizenUserId,
          'Kết quả hồ sơ đã được công bố',
          `Hồ sơ ${target.code} đã có kết quả.`,
          `/citizen/applications/${target.id}`,
        );
      }
      if (body.action === 'ARCHIVE_APPLICATION' && target.decisionDocumentId) {
        const document = draft.officialDocuments.find(
          (item) => item.id === target.decisionDocumentId,
        );
        if (document) document.status = 'ARCHIVED';
      }
      applyTransition(
        draft,
        target,
        auth.user,
        body.action!,
        validation,
        body.comment ?? body.reason,
      );
      updated = structuredClone(target);
    });
    return HttpResponse.json({ data: updated, message: transitionMessage(body.action) });
  }),
];

const transitionMessage = (action: ApplicationTransitionAction) =>
  ({
    SUBMIT_APPLICATION: MESSAGES['MSG-16'],
    CONFIRM_OCR: MESSAGES['MSG-05'],
    CANCEL_INTAKE: MESSAGES['MSG-26'],
    REQUEST_SUPPLEMENT_AT_INTAKE: MESSAGES['MSG-21'],
    REQUEST_SUPPLEMENT_AT_APPRAISAL: MESSAGES['MSG-21'],
    SUBMIT_SUPPLEMENT: MESSAGES['MSG-22'],
    TRANSFER_TO_APPRAISAL: MESSAGES['MSG-33'],
    REJECT_AT_APPRAISAL: MESSAGES['MSG-41'],
    SUBMIT_TO_HEAD: MESSAGES['MSG-39'],
    REJECT_AS_HEAD: MESSAGES['MSG-41'],
    SUBMIT_TO_COMMUNE_LEADER: MESSAGES['MSG-39'],
    REJECT_AS_FINAL: MESSAGES['MSG-41'],
    RETURN_FOR_REREVIEW: MESSAGES['MSG-05'],
    FINAL_APPROVE: MESSAGES['MSG-42'],
    BEGIN_SIGNING: MESSAGES['MSG-29'],
    SIGN_DECISION: MESSAGES['MSG-43'],
    ISSUE_DECISION: MESSAGES['MSG-45'],
    PUBLISH_RESULT: MESSAGES['MSG-46'],
    ARCHIVE_APPLICATION: MESSAGES['MSG-05'],
  })[action];

const applyTransition = (
  draft: MockDatabase,
  application: Application,
  user: User,
  action: ApplicationTransitionAction,
  result: ReturnType<typeof validateApplicationTransition>,
  comment?: string,
) => {
  if (!result.allowed || !result.nextStage || !result.nextPublicStatus) return;
  const previousStage = application.workflowStage;
  const previousPublicStatus = application.publicStatus;
  application.workflowStage = result.nextStage;
  application.publicStatus = result.nextPublicStatus;
  application.currentHandlerRole = result.nextHandlerRole ?? null;
  application.assignedUserId = result.nextHandlerRole
    ? userForRole(draft, result.nextHandlerRole)?.id
    : undefined;
  application.updatedAt = nowIso();
  const entry: ProcessingHistoryEntry = {
    id: createId('history'),
    applicationId: application.id,
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    actorTitle: user.title,
    action,
    previousPublicStatus,
    newPublicStatus: application.publicStatus,
    previousStage,
    newStage: application.workflowStage,
    timestamp: nowIso(),
    comment,
  };
  application.history.push(entry);
  addAudit(draft, user, action, 'Application', application.id, `${action}: ${application.code}.`);
};

const ensureSignedDocument = (draft: MockDatabase, application: Application, user: User) => {
  let document = application.decisionDocumentId
    ? draft.officialDocuments.find((item) => item.id === application.decisionDocumentId)
    : undefined;
  if (!document) {
    document = {
      id: createId('official-document'),
      applicationId: application.id,
      documentCode: `QD-DRAFT-${application.code}`,
      title: `Quyết định hỗ trợ ${application.code}`,
      status: 'DRAFT',
      version: 1,
      fileUrl: `/mock-files/decision-${application.id}.pdf`,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    draft.officialDocuments.push(document);
    application.decisionDocumentId = document.id;
  }
  document.status = 'SIGNED';
  document.signedAt = nowIso();
  document.signedBy = user.id;
  document.updatedAt = nowIso();
};

const issueDocument = (draft: MockDatabase, application: Application, user: User) => {
  const document = draft.officialDocuments.find(
    (item) => item.id === application.decisionDocumentId,
  );
  if (!document) return;
  document.status = 'ISSUED';
  document.issuedAt = nowIso();
  document.issuedBy = user.id;
  document.updatedAt = nowIso();
};

const ocrHandlers = [
  http.post(`${API}/ocr`, async ({ request }) => {
    await wait(OCR_DELAY_MS);
    const auth = requireUser(request, 'DOCUMENT_OCR');
    if (auth.response) return auth.response;
    const body = await parseJson<{ applicationId?: string; documentId?: string }>(request);
    if (!body.applicationId || !body.documentId)
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const state = mockStore.getState();
    const application = state.applications.find((item) => item.id === body.applicationId);
    const document = application?.documents.find((item) => item.id === body.documentId);
    if (!application || !document) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (application.workflowStage !== 'INTAKE')
      return apiError(409, 'INVALID_STAGE', MESSAGES['MSG-02'], 'MSG-02');
    const failed = state.scenario === 'ocr-failure';
    const job: OcrJob = {
      id: createId('ocr'),
      applicationId: application.id,
      documentId: document.id,
      status: failed ? ('FAILED' as const) : ('COMPLETED' as const),
      extractedFields: failed
        ? ({} as Record<string, string>)
        : {
            fullName: application.citizenName,
            citizenId: application.citizenId,
            address: application.address,
          },
      confidence: failed ? 0 : 0.96,
      startedAt: nowIso(),
      completedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.ocrJobs.push(job);
      const target = draft.applications
        .find((item) => item.id === application.id)!
        .documents.find((item) => item.id === document.id)!;
      target.ocrStatus = failed ? 'FAILED' : 'COMPLETED';
      target.ocrText = failed ? undefined : Object.values(job.extractedFields).join('\n');
      target.ocrConfidence = job.confidence;
      addAudit(
        draft,
        auth.user,
        failed ? 'OCR_FAILED' : 'OCR_COMPLETE',
        'ApplicationDocument',
        document.id,
        failed ? MESSAGES['MSG-31'] : MESSAGES['MSG-30'],
      );
    });
    if (failed) return apiError(503, 'OCR_FAILED', MESSAGES['MSG-31'], 'MSG-31');
    return HttpResponse.json({ data: job, message: MESSAGES['MSG-30'] });
  }),
  http.post(`${API}/applications/:applicationId/ocr`, async ({ request, params }) => {
    const body = await parseJson<{ documentId: string }>(request);
    const forwarded = new Request(`${new URL(request.url).origin}${API}/ocr`, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify({ applicationId: params.applicationId, documentId: body.documentId }),
    });
    const auth = requireUser(forwarded, 'DOCUMENT_OCR');
    if (auth.response) return auth.response;
    await wait(OCR_DELAY_MS);
    const application = mockStore
      .getState()
      .applications.find((item) => item.id === params.applicationId);
    const document = application?.documents.find((item) => item.id === body.documentId);
    if (!application || !document) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const failed = mockStore.getState().scenario === 'ocr-failure';
    mockStore.update((draft) => {
      const target = draft.applications
        .find((item) => item.id === application.id)!
        .documents.find((item) => item.id === document.id)!;
      target.ocrStatus = failed ? 'FAILED' : 'COMPLETED';
      target.ocrText = failed ? undefined : 'Nội dung OCR mô phỏng.';
      target.ocrConfidence = failed ? 0 : 0.96;
    });
    return failed
      ? apiError(503, 'OCR_FAILED', MESSAGES['MSG-31'], 'MSG-31')
      : HttpResponse.json({
          data: { documentId: document.id, status: 'COMPLETED', confidence: 0.96 },
          message: MESSAGES['MSG-30'],
        });
  }),
];

const beneficiaryHandlers = [
  http.get(`${API}/beneficiaries`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'BENEFICIARY_VIEW');
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    let items = mockStore.getState().beneficiaries;
    const q = url.searchParams.get('q')?.trim();
    const status = url.searchParams.get('status');
    if (q)
      items = items.filter((item) => searchable([item.code, item.fullName, item.citizenId], q));
    if (status) items = items.filter((item) => item.status === status);
    if (mockStore.getState().scenario === 'empty') items = [];
    return HttpResponse.json(paginate(items, url));
  }),
  http.get(`${API}/beneficiaries/:beneficiaryId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'BENEFICIARY_VIEW');
    if (auth.response) return auth.response;
    const data = mockStore
      .getState()
      .beneficiaries.find((item) => item.id === params.beneficiaryId);
    return data
      ? HttpResponse.json({ data })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.post(`${API}/beneficiaries`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'BENEFICIARY_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const state = mockStore.getState();
    const sourceApplicationId = String(body.sourceApplicationId ?? '');
    const source = state.applications.find((item) => item.id === sourceApplicationId);
    const legacyVerified = Boolean(body.legacyDossierVerified);
    if (
      (!source || !['APPROVED', 'DECISION_ISSUED', 'ARCHIVED'].includes(source.publicStatus)) &&
      !legacyVerified
    )
      return apiError(409, 'SOURCE_NOT_APPROVED', MESSAGES['MSG-02'], 'MSG-02');
    const citizenId = String(body.citizenId ?? source?.citizenId ?? '');
    const policyId = String(body.policyId ?? source?.policyId ?? '');
    if (
      !citizenId ||
      !policyId ||
      state.beneficiaries.some(
        (item) =>
          item.citizenId === citizenId &&
          item.policyId === policyId &&
          item.status !== 'TERMINATED',
      )
    )
      return apiError(409, 'DUPLICATE_BENEFICIARY', MESSAGES['MSG-02'], 'MSG-02');
    const beneficiary = {
      id: createId('beneficiary'),
      code: `DT-${new Date().getFullYear()}-${String(state.beneficiaries.length + 1).padStart(3, '0')}`,
      citizenId,
      fullName: String(body.fullName ?? source?.citizenName ?? ''),
      policyId,
      category: (body.category ?? 'BTXH') as 'NCC' | 'BTXH' | 'OTHER',
      status: 'ACTIVE' as const,
      effectiveDate: String(body.effectiveDate ?? new Date().toISOString().slice(0, 10)),
      address: String(body.address ?? source?.address ?? ''),
      phone: String(body.phone ?? source?.contactPhone ?? ''),
      householdMembers: Number(body.householdMembers ?? source?.householdSize ?? 1),
      sourceApplicationId: source?.id,
      legacyDossierVerified: legacyVerified,
      benefitHistory: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.beneficiaries.push(beneficiary);
      addAudit(
        draft,
        auth.user,
        'BENEFICIARY_CREATE',
        'Beneficiary',
        beneficiary.id,
        `Tạo đối tượng ${beneficiary.code}.`,
      );
    });
    return HttpResponse.json({ data: beneficiary, message: MESSAGES['MSG-47'] }, { status: 201 });
  }),
  http.patch(`${API}/beneficiaries/:beneficiaryId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'BENEFICIARY_UPDATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const existing = mockStore
      .getState()
      .beneficiaries.find((item) => item.id === params.beneficiaryId);
    if (!existing) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const requestedStatus = body.status as string | undefined;
    if (requestedStatus && requestedStatus !== existing.status) {
      if (
        !hasPermission(auth.user, 'BENEFICIARY_STATUS_UPDATE') ||
        !body.reason ||
        !body.effectiveDate ||
        !body.evidence
      )
        return apiError(422, 'STATUS_EVIDENCE_REQUIRED', MESSAGES['MSG-04'], 'MSG-04');
      if (requestedStatus === 'TERMINATED' && !hasPermission(auth.user, 'BENEFIT_TERMINATE'))
        return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
      if (body.reason === 'DEATH' && !body.funeralAllowanceChecked)
        return apiError(409, 'FUNERAL_CHECK_REQUIRED', MESSAGES['MSG-52'], 'MSG-52');
    }
    let updated;
    mockStore.update((draft) => {
      const target = draft.beneficiaries.find((item) => item.id === params.beneficiaryId)!;
      if (body.address) target.address = String(body.address);
      if (body.phone) target.phone = String(body.phone);
      if (requestedStatus && ['ACTIVE', 'SUSPENDED', 'TERMINATED'].includes(requestedStatus)) {
        target.status = requestedStatus as typeof target.status;
        target.benefitHistory.push({
          id: createId('benefit-history'),
          beneficiaryId: target.id,
          type: requestedStatus === 'TERMINATED' ? 'TERMINATION' : 'STATUS_CHANGE',
          description: String(body.reason),
          occurredAt: nowIso(),
          sourceReference: String(body.evidence),
        });
      }
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        'BENEFICIARY_UPDATE',
        'Beneficiary',
        target.id,
        `Cập nhật ${target.code}.`,
      );
    });
    return HttpResponse.json({
      data: updated,
      message: requestedStatus ? MESSAGES['MSG-49'] : MESSAGES['MSG-48'],
    });
  }),
];

const resourceHandlers = [
  http.get(`${API}/sponsors`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'SPONSOR_VIEW');
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    let items = mockStore.getState().sponsors;
    const q = url.searchParams.get('q');
    if (q) items = items.filter((item) => searchable([item.code, item.name, item.contactName], q));
    return HttpResponse.json(paginate(mockStore.getState().scenario === 'empty' ? [] : items, url));
  }),
  http.get(`${API}/sponsors/:sponsorId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'SPONSOR_VIEW');
    if (auth.response) return auth.response;
    const sponsor = mockStore.getState().sponsors.find((item) => item.id === params.sponsorId);
    if (!sponsor) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    return HttpResponse.json({
      data: sponsor,
      fundingRecords: mockStore
        .getState()
        .fundingRecords.filter((item) => item.sponsorId === sponsor.id),
      receipts: mockStore
        .getState()
        .inboundReceipts.filter((item) => item.sponsorId === sponsor.id),
    });
  }),
  http.post(`${API}/sponsors`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'SPONSOR_MANAGE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    if (!body.name || !body.phone || !body.email || !body.contactName)
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const state = mockStore.getState();
    if (
      state.sponsors.some(
        (item) =>
          item.name === body.name ||
          item.phone === body.phone ||
          item.email === body.email ||
          (body.organizationIdentity && item.organizationIdentity === body.organizationIdentity),
      )
    )
      return apiError(409, 'DUPLICATE_SPONSOR', MESSAGES['MSG-02'], 'MSG-02');
    const sponsor = {
      id: createId('sponsor'),
      code: `NTT-${String(state.sponsors.length + 1).padStart(3, '0')}`,
      name: String(body.name),
      type: (body.type ?? 'ORGANIZATION') as 'INDIVIDUAL' | 'ORGANIZATION' | 'GOVERNMENT',
      organizationIdentity: body.organizationIdentity
        ? String(body.organizationIdentity)
        : undefined,
      contactName: String(body.contactName),
      phone: String(body.phone),
      email: String(body.email),
      address: String(body.address ?? ''),
      status: 'ACTIVE' as const,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.sponsors.push(sponsor);
      addAudit(
        draft,
        auth.user,
        'SPONSOR_CREATE',
        'Sponsor',
        sponsor.id,
        `Tạo nhà tài trợ ${sponsor.code}.`,
      );
    });
    return HttpResponse.json({ data: sponsor, message: MESSAGES['MSG-59'] }, { status: 201 });
  }),
  http.patch(`${API}/sponsors/:sponsorId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'SPONSOR_MANAGE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    let updated;
    mockStore.update((draft) => {
      const target = draft.sponsors.find((item) => item.id === params.sponsorId);
      if (!target) return;
      if (body.name) target.name = String(body.name);
      if (body.phone) target.phone = String(body.phone);
      if (body.email) target.email = String(body.email);
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        'SPONSOR_UPDATE',
        'Sponsor',
        target.id,
        `Cập nhật ${target.code}.`,
      );
    });
    return updated
      ? HttpResponse.json({ data: updated, message: MESSAGES['MSG-60'] })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.get(`${API}/funding`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'FUNDING_VIEW');
    if (auth.response) return auth.response;
    const state = mockStore.getState();
    const sponsorId = new URL(request.url).searchParams.get('sponsorId');
    const items = state.fundingRecords.filter(
      (record) => !sponsorId || record.sponsorId === sponsorId,
    );
    return HttpResponse.json({ data: state.scenario === 'empty' ? [] : items });
  }),
  http.get(`${API}/funding-allocations`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'FUNDING_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({
      data:
        mockStore.getState().scenario === 'empty' ? [] : mockStore.getState().fundingAllocations,
    });
  }),
  http.post(`${API}/funding`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'FUNDING_RECORD_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const amount = Number(body.amount);
    if (
      !(amount > 0) ||
      !body.sourceName ||
      !body.receivedDate ||
      !body.purpose ||
      !body.evidenceName
    )
      return apiError(422, 'FUNDING_INVALID', MESSAGES['MSG-04'], 'MSG-04');
    const state = mockStore.getState();
    const record = {
      id: createId('funding'),
      code: `KP-${new Date().getFullYear()}-${String(state.fundingRecords.length + 1).padStart(3, '0')}`,
      sponsorId: body.sponsorId ? String(body.sponsorId) : undefined,
      sourceName: String(body.sourceName),
      amount,
      availableBalance: amount,
      receivedDate: String(body.receivedDate),
      purpose: String(body.purpose),
      receiptStatus: 'CONFIRMED' as const,
      evidenceName: String(body.evidenceName),
      createdAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.fundingRecords.push(record);
      addAudit(
        draft,
        auth.user,
        'FUNDING_CREATE',
        'FundingRecord',
        record.id,
        `Ghi nhận ${record.code}.`,
      );
    });
    return HttpResponse.json({ data: record, message: MESSAGES['MSG-61'] }, { status: 201 });
  }),
  http.post(`${API}/funding/:fundingId/allocations`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'FUNDING_ALLOCATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const amount = Number(body.amount);
    const record = mockStore.getState().fundingRecords.find((item) => item.id === params.fundingId);
    if (!record) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (!(amount > 0) || !body.purpose)
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    if (amount > record.availableBalance)
      return apiError(409, 'INSUFFICIENT_BALANCE', MESSAGES['MSG-62'], 'MSG-62');
    const allocation = {
      id: createId('fund-allocation'),
      fundingRecordId: record.id,
      beneficiaryId: body.beneficiaryId ? String(body.beneficiaryId) : undefined,
      programName: body.programName ? String(body.programName) : undefined,
      amount,
      purpose: String(body.purpose),
      allocationDate: String(body.allocationDate ?? new Date().toISOString().slice(0, 10)),
      createdBy: auth.user.id,
    };
    mockStore.update((draft) => {
      draft.fundingAllocations.push(allocation);
      draft.fundingRecords.find((item) => item.id === record.id)!.availableBalance -= amount;
      addAudit(
        draft,
        auth.user,
        'FUNDING_ALLOCATE',
        'FundingAllocation',
        allocation.id,
        `Phân bổ ${amount}.`,
      );
    });
    return HttpResponse.json({ data: allocation, message: MESSAGES['MSG-63'] }, { status: 201 });
  }),
  http.get(`${API}/items`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'SUPPORT_ITEM_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({
      data: mockStore.getState().scenario === 'empty' ? [] : mockStore.getState().supportItems,
    });
  }),
  http.get(`${API}/inventory`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'INVENTORY_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({ data: mockStore.getState().supportItems });
  }),
  http.get(`${API}/inbound-receipts`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'INVENTORY_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({ data: mockStore.getState().inboundReceipts });
  }),
  http.post(`${API}/inbound-receipts`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'INBOUND_RECEIPT_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const quantity = Number(body.quantity);
    if (!body.itemId || !(quantity > 0) || !body.evidenceName)
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const state = mockStore.getState();
    if (!state.supportItems.some((item) => item.id === body.itemId))
      return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const receipt = {
      id: createId('receipt'),
      code: `PNK-${new Date().getFullYear()}-${String(state.inboundReceipts.length + 1).padStart(3, '0')}`,
      sponsorId: body.sponsorId ? String(body.sponsorId) : undefined,
      itemId: String(body.itemId),
      quantity,
      evidenceName: String(body.evidenceName),
      status: 'DRAFT' as const,
      receivedDate: String(body.receivedDate ?? new Date().toISOString().slice(0, 10)),
    };
    mockStore.update((draft) => {
      draft.inboundReceipts.push(receipt);
      addAudit(
        draft,
        auth.user,
        'RECEIPT_CREATE',
        'InboundReceipt',
        receipt.id,
        `Tạo ${receipt.code}.`,
      );
    });
    return HttpResponse.json({ data: receipt, message: MESSAGES['MSG-64'] }, { status: 201 });
  }),
  http.post(`${API}/inbound-receipts/:receiptId/post`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'INBOUND_RECEIPT_POST');
    if (auth.response) return auth.response;
    const receipt = mockStore
      .getState()
      .inboundReceipts.find((item) => item.id === params.receiptId);
    if (!receipt) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (receipt.status === 'POSTED')
      return apiError(409, 'ALREADY_POSTED', MESSAGES['MSG-02'], 'MSG-02');
    mockStore.update((draft) => {
      const target = draft.inboundReceipts.find((item) => item.id === receipt.id)!;
      target.status = 'POSTED';
      target.postedAt = nowIso();
      target.postedBy = auth.user.id;
      const item = draft.supportItems.find((candidate) => candidate.id === target.itemId)!;
      item.onHand += target.quantity;
      item.available += target.quantity;
      item.updatedAt = nowIso();
      addAudit(
        draft,
        auth.user,
        'RECEIPT_POST',
        'InboundReceipt',
        target.id,
        `Post ${target.code}.`,
      );
    });
    return HttpResponse.json({ message: MESSAGES['MSG-65'] });
  }),
  http.post(`${API}/inventory/:itemId/adjustments`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'INVENTORY_ADJUST');
    if (auth.response) return auth.response;
    const body = await parseJson<{ quantityDelta?: number; reason?: string }>(request);
    if (!body.reason || !Number.isFinite(body.quantityDelta))
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const item = mockStore
      .getState()
      .supportItems.find((candidate) => candidate.id === params.itemId);
    if (!item) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (
      item.onHand + Number(body.quantityDelta) < 0 ||
      item.available + Number(body.quantityDelta) < 0
    )
      return apiError(409, 'INSUFFICIENT_STOCK', MESSAGES['MSG-67'], 'MSG-67');
    let updated;
    mockStore.update((draft) => {
      const target = draft.supportItems.find((candidate) => candidate.id === item.id)!;
      target.onHand += Number(body.quantityDelta);
      target.available += Number(body.quantityDelta);
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(draft, auth.user, 'INVENTORY_ADJUST', 'SupportItem', target.id, body.reason!);
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-66'] });
  }),
  http.post(`${API}/allocation-plans`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'ITEM_ALLOCATION_PLAN_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const quantity = Number(body.plannedQuantity);
    const item = mockStore
      .getState()
      .supportItems.find((candidate) => candidate.id === body.itemId);
    if (!item || !body.beneficiaryId || !(quantity > 0))
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    if (quantity > item.available)
      return apiError(409, 'INSUFFICIENT_STOCK', MESSAGES['MSG-67'], 'MSG-67');
    const plan = {
      id: createId('plan'),
      code: `KHPP-${new Date().getFullYear()}-${mockStore.getState().allocationPlans.length + 1}`,
      itemId: item.id,
      beneficiaryId: String(body.beneficiaryId),
      plannedQuantity: quantity,
      status: 'CONFIRMED' as const,
      plannedDate: String(body.plannedDate ?? new Date().toISOString().slice(0, 10)),
      createdBy: auth.user.id,
    };
    mockStore.update((draft) => {
      draft.allocationPlans.push(plan);
      const target = draft.supportItems.find((candidate) => candidate.id === item.id)!;
      target.reserved += quantity;
      target.available -= quantity;
      addAudit(
        draft,
        auth.user,
        'ITEM_PLAN_CREATE',
        'ItemAllocationPlan',
        plan.id,
        `Tạo ${plan.code}.`,
      );
    });
    return HttpResponse.json({ data: plan, message: MESSAGES['MSG-68'] }, { status: 201 });
  }),
  http.get(`${API}/allocation-plans`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'INVENTORY_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({
      data: mockStore.getState().scenario === 'empty' ? [] : mockStore.getState().allocationPlans,
    });
  }),
  http.get(`${API}/distributions`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'DISTRIBUTION_HISTORY_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({ data: mockStore.getState().distributions });
  }),
  http.post(`${API}/distributions`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'ITEM_DISTRIBUTE');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const plan = mockStore
      .getState()
      .allocationPlans.find((candidate) => candidate.id === body.allocationPlanId);
    const quantity = Number(body.quantity);
    if (!plan || !(quantity > 0) || quantity > plan.plannedQuantity)
      return apiError(409, 'INSUFFICIENT_STOCK', MESSAGES['MSG-67'], 'MSG-67');
    const item = mockStore
      .getState()
      .supportItems.find((candidate) => candidate.id === plan.itemId);
    if (!item || quantity > item.onHand)
      return apiError(409, 'INSUFFICIENT_STOCK', MESSAGES['MSG-67'], 'MSG-67');
    const distribution: ItemDistribution = {
      id: createId('distribution'),
      code: `CP-${new Date().getFullYear()}-${mockStore.getState().distributions.length + 1}`,
      allocationPlanId: plan.id,
      beneficiaryId: plan.beneficiaryId,
      itemId: plan.itemId,
      quantity,
      distributionDate: String(body.distributionDate ?? new Date().toISOString().slice(0, 10)),
      issuingOfficerId: auth.user.id,
      status: 'DISTRIBUTED',
    };
    mockStore.update((draft) => {
      draft.distributions.push(distribution);
      const targetItem = draft.supportItems.find((candidate) => candidate.id === item.id)!;
      targetItem.onHand -= quantity;
      targetItem.reserved -= quantity;
      const beneficiary = draft.beneficiaries.find(
        (candidate) => candidate.id === plan.beneficiaryId,
      );
      beneficiary?.benefitHistory.push({
        id: createId('benefit-history'),
        beneficiaryId: plan.beneficiaryId,
        type: 'ITEM',
        description: `Cấp phát ${quantity} ${item.unit} ${item.name}`,
        occurredAt: nowIso(),
        sourceReference: distribution.code,
      });
      addAudit(
        draft,
        auth.user,
        'ITEM_DISTRIBUTE',
        'ItemDistribution',
        distribution.id,
        `Cấp phát ${distribution.code}.`,
      );
    });
    return HttpResponse.json({ data: distribution, message: MESSAGES['MSG-69'] }, { status: 201 });
  }),
  http.post(`${API}/distributions/:distributionId/confirm`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const distribution = mockStore
      .getState()
      .distributions.find((item) => item.id === params.distributionId);
    if (!distribution) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const beneficiary = mockStore
      .getState()
      .beneficiaries.find((item) => item.id === distribution.beneficiaryId);
    const citizenCanConfirm =
      auth.user.role === 'CITIZEN' && beneficiary?.citizenId === auth.user.citizenId;
    if (!citizenCanConfirm && !hasPermission(auth.user, 'DISTRIBUTION_CONFIRM'))
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    mockStore.update((draft) => {
      const target = draft.distributions.find((item) => item.id === distribution.id)!;
      target.status = 'CONFIRMED';
      target.confirmedAt = nowIso();
      addAudit(
        draft,
        auth.user,
        'DISTRIBUTION_CONFIRM',
        'ItemDistribution',
        target.id,
        'Xác nhận nhận vật phẩm.',
      );
    });
    return HttpResponse.json({ message: MESSAGES['MSG-70'] });
  }),
];

const reportHandlers = [
  http.get(`${API}/reports`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'REPORT_VIEW');
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    let items = mockStore
      .getState()
      .reports.filter(
        (item) => item.ownerRole === auth.user.role || auth.user.role === 'HEAD_OF_DIVISION',
      );
    if (mockStore.getState().scenario === 'empty') items = [];
    return HttpResponse.json(paginate(items, url));
  }),
  http.get(`${API}/reports/:reportId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'REPORT_VIEW');
    if (auth.response) return auth.response;
    const report = mockStore
      .getState()
      .reports.find(
        (item) =>
          item.id === params.reportId &&
          (item.ownerRole === auth.user.role || auth.user.role === 'HEAD_OF_DIVISION'),
      );
    return report
      ? HttpResponse.json({ data: report })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.post(`${API}/reports`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'REPORT_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<Report> & { submit?: boolean }>(request);
    if (
      !body.title ||
      !body.type ||
      !body.periodFrom ||
      !body.periodTo ||
      body.periodFrom > body.periodTo
    )
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-02'], 'MSG-02');
    const state = mockStore.getState();
    const report: Report = {
      id: createId('report'),
      code: `BC-${new Date().getFullYear()}-${String(state.reports.length + 1).padStart(3, '0')}`,
      title: body.title,
      type: body.type,
      ownerId: auth.user.id,
      ownerRole: auth.user.role,
      periodFrom: body.periodFrom,
      periodTo: body.periodTo,
      notes: body.notes ?? '',
      status: body.submit ? 'SUBMITTED' : 'DRAFT',
      submittedAt: body.submit ? nowIso() : undefined,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.reports.push(report);
      addAudit(
        draft,
        auth.user,
        body.submit ? 'REPORT_SUBMIT' : 'REPORT_CREATE',
        'Report',
        report.id,
        `Tạo ${report.code}.`,
      );
    });
    return HttpResponse.json(
      { data: report, message: body.submit ? MESSAGES['MSG-71'] : MESSAGES['MSG-17'] },
      { status: 201 },
    );
  }),
  http.patch(`${API}/reports/:reportId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'REPORT_UPDATE_DRAFT');
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<Report> & { submit?: boolean }>(request);
    const existing = mockStore
      .getState()
      .reports.find((item) => item.id === params.reportId && item.ownerRole === auth.user.role);
    if (!existing) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (existing.status !== 'DRAFT')
      return apiError(409, 'REPORT_LOCKED', MESSAGES['MSG-02'], 'MSG-02');
    let updated!: Report;
    mockStore.update((draft) => {
      const target = draft.reports.find((item) => item.id === existing.id)!;
      if (body.title) target.title = body.title;
      if (body.notes !== undefined) target.notes = body.notes;
      if (body.submit) {
        target.status = 'SUBMITTED';
        target.submittedAt = nowIso();
      }
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        body.submit ? 'REPORT_SUBMIT' : 'REPORT_UPDATE',
        'Report',
        target.id,
        `Cập nhật ${target.code}.`,
      );
    });
    return HttpResponse.json({
      data: updated,
      message: body.submit ? MESSAGES['MSG-71'] : MESSAGES['MSG-72'],
    });
  }),
  http.delete(`${API}/reports/:reportId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'REPORT_DELETE_DRAFT');
    if (auth.response) return auth.response;
    const existing = mockStore
      .getState()
      .reports.find((item) => item.id === params.reportId && item.ownerRole === auth.user.role);
    if (!existing) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (existing.status !== 'DRAFT')
      return apiError(409, 'REPORT_LOCKED', MESSAGES['MSG-02'], 'MSG-02');
    mockStore.update((draft) => {
      draft.reports = draft.reports.filter((item) => item.id !== existing.id);
      addAudit(
        draft,
        auth.user,
        'REPORT_DELETE_DRAFT',
        'Report',
        existing.id,
        `Xóa bản nháp ${existing.code}.`,
      );
    });
    return HttpResponse.json({ message: MESSAGES['MSG-73'] });
  }),
  http.post(`${API}/reports/:reportId/export`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'REPORT_EXPORT');
    if (auth.response) return auth.response;
    const report = mockStore
      .getState()
      .reports.find(
        (item) =>
          item.id === params.reportId &&
          (item.ownerRole === auth.user.role || auth.user.role === 'HEAD_OF_DIVISION'),
      );
    if (!report) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    mockStore.update((draft) =>
      addAudit(draft, auth.user, 'REPORT_EXPORT', 'Report', report.id, `Xuất ${report.code}.`),
    );
    return HttpResponse.json({
      data: { fileName: `${report.code}.xlsx`, url: `/mock-files/${report.code}.xlsx` },
      message: MESSAGES['MSG-74'],
    });
  }),
];

const communicationHandlers = [
  http.get(`${API}/notifications`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'NOTIFICATION_VIEW');
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    const items =
      mockStore.getState().scenario === 'empty'
        ? []
        : mockStore.getState().notifications.filter((item) => item.userId === auth.user.id);
    return HttpResponse.json(paginate(items, url));
  }),
  http.patch(`${API}/notifications/:notificationId`, async ({ request, params }) => {
    await wait(80);
    const auth = requireUser(request, 'NOTIFICATION_VIEW');
    if (auth.response) return auth.response;
    let updated;
    mockStore.update((draft) => {
      const target = draft.notifications.find(
        (item) => item.id === params.notificationId && item.userId === auth.user.id,
      );
      if (target) {
        target.read = true;
        updated = structuredClone(target);
      }
    });
    return updated
      ? HttpResponse.json({ data: updated })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.patch(`${API}/notifications`, async ({ request }) => {
    await wait(80);
    const auth = requireUser(request, 'NOTIFICATION_VIEW');
    if (auth.response) return auth.response;
    mockStore.update((draft) =>
      draft.notifications
        .filter((item) => item.userId === auth.user.id)
        .forEach((item) => {
          item.read = true;
        }),
    );
    return HttpResponse.json({ success: true });
  }),
  http.get(`${API}/chat`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'CHATBOT_USE');
    if (auth.response) return auth.response;
    return HttpResponse.json({
      data: mockStore.getState().chatMessages.filter((item) => item.userId === auth.user.id),
    });
  }),
  http.post(`${API}/chat`, async ({ request }) => {
    await wait(450);
    const auth = requireUser(request, 'CHATBOT_USE');
    if (auth.response) return auth.response;
    const body = await parseJson<{ message?: string; question?: string }>(request);
    const content = body.message ?? body.question;
    if (!content?.trim()) return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    if (mockStore.getState().scenario === 'server-error')
      return apiError(503, 'CHAT_UNAVAILABLE', MESSAGES['MSG-75'], 'MSG-75');
    const lower = content.toLocaleLowerCase('vi');
    const reply = lower.includes('hồ sơ')
      ? 'Bạn có thể mở mục “Hồ sơ của tôi” để theo dõi tiến độ. Kết quả chatbot chỉ mang tính hướng dẫn.'
      : lower.includes('chính sách')
        ? 'Cổng thông tin chỉ hiển thị chính sách đang hoạt động, còn hiệu lực và đã công khai.'
        : 'Tôi chưa thể đưa ra quyết định chính thức. Bạn có thể gửi yêu cầu hỗ trợ để cán bộ phản hồi.';
    const userMessage = {
      id: createId('chat'),
      userId: auth.user.id,
      sender: 'USER' as const,
      content,
      createdAt: nowIso(),
    };
    const assistantMessage = {
      id: createId('chat'),
      userId: auth.user.id,
      sender: 'ASSISTANT' as const,
      content: reply,
      createdAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.chatMessages.push(userMessage, assistantMessage);
    });
    return HttpResponse.json({ data: assistantMessage });
  }),
  http.post(`${API}/support`, async ({ request }) => {
    await wait();
    const user = getOptionalUser(request);
    const body = await parseJson<Record<string, unknown>>(request);
    if (!body.subject || !body.content || (!user && (!body.requesterName || !body.contact)))
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const state = mockStore.getState();
    const support = {
      id: createId('support'),
      code: `YC-${new Date().getFullYear()}-${String(state.supportRequests.length + 1).padStart(3, '0')}`,
      userId: user?.id,
      requesterName: String(body.requesterName ?? user?.fullName),
      contact: String(body.contact ?? user?.email),
      category: (body.category ?? 'SUPPORT') as 'SUPPORT' | 'FEEDBACK' | 'COMPLAINT',
      subject: String(body.subject),
      content: String(body.content),
      attachmentName: body.attachmentName ? String(body.attachmentName) : undefined,
      status: 'NEW' as const,
      createdAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.supportRequests.push(support);
      if (user)
        addAudit(
          draft,
          user,
          'SUPPORT_CREATE',
          'SupportRequest',
          support.id,
          `Tạo ${support.code}.`,
        );
    });
    return HttpResponse.json({ data: support, message: MESSAGES['MSG-05'] }, { status: 201 });
  }),
];

const administrationHandlers = [
  http.patch(`${API}/users/me`, async ({ request }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const body = await parseJson<{
      fullName?: string;
      email?: string;
      phone?: string;
      address?: string;
    }>(request);
    if (
      !body.fullName?.trim() ||
      !body.email?.trim() ||
      !body.phone?.trim() ||
      !body.address?.trim()
    ) {
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    }
    const duplicated = mockStore
      .getState()
      .users.some(
        (user) =>
          user.id !== auth.user.id &&
          (user.email.toLocaleLowerCase() === body.email!.toLocaleLowerCase() ||
            user.phone === body.phone),
      );
    if (duplicated) return apiError(409, 'DUPLICATE_ACCOUNT', MESSAGES['MSG-02'], 'MSG-02');
    let updated!: User;
    mockStore.update((draft) => {
      const target = draft.users.find((user) => user.id === auth.user.id)!;
      target.fullName = body.fullName!.trim();
      target.email = body.email!.trim();
      target.phone = body.phone!.trim();
      target.administrativeArea = body.address!.trim();
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(draft, auth.user, 'PROFILE_UPDATE', 'User', target.id, 'Cập nhật hồ sơ cá nhân.');
    });
    return HttpResponse.json({ user: updated, message: MESSAGES['MSG-05'] });
  }),
  http.get(`${API}/users`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'USER_VIEW');
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    let items = mockStore.getState().users;
    const q = url.searchParams.get('q');
    if (q)
      items = items.filter((item) => searchable([item.username, item.fullName, item.email], q));
    return HttpResponse.json(paginate(mockStore.getState().scenario === 'empty' ? [] : items, url));
  }),
  http.get(`${API}/users/:userId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'USER_VIEW');
    if (auth.response) return auth.response;
    const user = mockStore.getState().users.find((item) => item.id === params.userId);
    return user
      ? HttpResponse.json({ data: user })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.post(`${API}/users`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'USER_CREATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<User>>(request);
    if (
      !body.username ||
      !body.fullName ||
      !body.email ||
      !body.phone ||
      !body.role ||
      !SYSTEM_ROLES.includes(body.role)
    )
      return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const state = mockStore.getState();
    if (state.users.some((item) => item.username === body.username || item.email === body.email))
      return apiError(409, 'DUPLICATE_USER', MESSAGES['MSG-02'], 'MSG-02');
    const user: User = {
      id: createId('user'),
      username: body.username,
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      role: body.role,
      permissions: [...rolePermissions[body.role]],
      status: 'ACTIVE',
      title: body.title ?? body.role,
      administrativeArea: body.administrativeArea ?? ADMINISTRATIVE_AREA_FALLBACK,
      failedLoginAttempts: 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.users.push(user);
      addAudit(draft, auth.user, 'USER_CREATE', 'User', user.id, `Tạo ${user.username}.`);
    });
    return HttpResponse.json({ data: user, message: MESSAGES['MSG-76'] }, { status: 201 });
  }),
  http.patch(`${API}/users/:userId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'USER_UPDATE');
    if (auth.response) return auth.response;
    const body = await parseJson<Partial<User> & { action?: 'DEACTIVATE' }>(request);
    let updated;
    mockStore.update((draft) => {
      const target = draft.users.find((item) => item.id === params.userId);
      if (!target) return;
      if (body.fullName) target.fullName = body.fullName;
      if (body.role && SYSTEM_ROLES.includes(body.role)) {
        target.role = body.role;
        target.permissions = [...rolePermissions[body.role]];
      }
      if (body.permissions) target.permissions = body.permissions;
      if (body.action === 'DEACTIVATE') target.status = 'INACTIVE';
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        body.action === 'DEACTIVATE' ? 'USER_DEACTIVATE' : 'USER_UPDATE',
        'User',
        target.id,
        `Cập nhật ${target.username}.`,
      );
    });
    return updated
      ? HttpResponse.json({
          data: updated,
          message: body.action === 'DEACTIVATE' ? MESSAGES['MSG-78'] : MESSAGES['MSG-05'],
        })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.get(`${API}/roles`, async ({ request }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    if (!hasPermission(auth.user, 'ROLE_MANAGE') && !hasPermission(auth.user, 'PERMISSION_MANAGE'))
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    const users = mockStore.getState().users;
    return HttpResponse.json({
      data: SYSTEM_ROLES.map((role) => ({
        role,
        permissions: users.find((user) => user.role === role)?.permissions ?? rolePermissions[role],
        userCount: users.filter((user) => user.role === role).length,
      })),
    });
  }),
  http.patch(`${API}/roles/:role/permissions`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'PERMISSION_MANAGE');
    if (auth.response) return auth.response;
    const role = String(params.role) as SystemRole;
    if (!SYSTEM_ROLES.includes(role))
      return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const body = await parseJson<{ permissions?: Permission[] }>(request);
    if (!body.permissions) return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    mockStore.update((draft) => {
      draft.users
        .filter((item) => item.role === role)
        .forEach((item) => {
          item.permissions = [...body.permissions!];
          item.updatedAt = nowIso();
        });
      addAudit(draft, auth.user, 'PERMISSION_UPDATE', 'Role', role, `Cập nhật phân quyền ${role}.`);
    });
    return HttpResponse.json({ message: MESSAGES['MSG-77'] });
  }),
  http.get(`${API}/configuration`, async ({ request }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const canRead = [
      'SYSTEM_CONFIGURE',
      'INTEGRATION_CONFIGURE',
      'WORKFLOW_MANAGE',
      'BACKUP_MANAGE',
      'RESTORE_MANAGE',
    ].some((permission) => hasPermission(auth.user, permission as Permission));
    if (!canRead) return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    return HttpResponse.json({ data: mockStore.getState().configuration });
  }),
  http.patch(`${API}/configuration`, async ({ request }) => {
    await wait();
    const auth = requireUser(request);
    if (auth.response) return auth.response;
    const body = await parseJson<
      Partial<MockDatabase['configuration']> & { workflow?: Record<string, unknown> }
    >(request);
    const keys = Object.keys(body);
    const required: Permission = keys.includes('workflow')
      ? 'WORKFLOW_MANAGE'
      : keys.some((key) => ['email', 'sms', 'ocr'].includes(key))
        ? 'INTEGRATION_CONFIGURE'
        : 'SYSTEM_CONFIGURE';
    if (!hasPermission(auth.user, required))
      return apiError(403, 'FORBIDDEN', MESSAGES['MSG-03'], 'MSG-03');
    let updated;
    mockStore.update((draft) => {
      draft.configuration = { ...draft.configuration, ...body };
      updated = structuredClone(draft.configuration);
      addAudit(
        draft,
        auth.user,
        'SYSTEM_CONFIG_UPDATE',
        'Configuration',
        'system',
        'Cập nhật cấu hình hệ thống.',
      );
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-05'] });
  }),
  http.post(`${API}/configuration/integrations/:service/test`, async ({ request, params }) => {
    await wait(350);
    const auth = requireUser(request, 'INTEGRATION_CONFIGURE');
    if (auth.response) return auth.response;
    const service = String(params.service) as 'email' | 'sms' | 'ocr';
    if (!['email', 'sms', 'ocr'].includes(service))
      return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    const configuration = mockStore.getState().configuration[service];
    if (!configuration.enabled || configuration.health === 'UNAVAILABLE')
      return apiError(503, 'SERVICE_UNAVAILABLE', MESSAGES['MSG-75'], 'MSG-75');
    return HttpResponse.json({
      data: { service, health: configuration.health },
      message: MESSAGES['MSG-05'],
    });
  }),
  http.get(`${API}/audit-logs`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'AUDIT_LOG_VIEW');
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    let items = mockStore.getState().auditLogs;
    const q = url.searchParams.get('q');
    if (q)
      items = items.filter((item) =>
        searchable([item.action, item.actorName, item.summary, item.entityType], q),
      );
    return HttpResponse.json(paginate(mockStore.getState().scenario === 'empty' ? [] : items, url));
  }),
  http.get(`${API}/audit-logs/:auditId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'AUDIT_LOG_VIEW');
    if (auth.response) return auth.response;
    const log = mockStore.getState().auditLogs.find((item) => item.id === params.auditId);
    return log
      ? HttpResponse.json({ data: log })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.patch(`${API}/audit-logs/:auditId`, async () =>
    apiError(405, 'AUDIT_IMMUTABLE', MESSAGES['MSG-82'], 'MSG-82'),
  ),
  http.delete(`${API}/audit-logs/:auditId`, async () =>
    apiError(405, 'AUDIT_IMMUTABLE', MESSAGES['MSG-82'], 'MSG-82'),
  ),
  http.get(`${API}/backups`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'BACKUP_MANAGE');
    if (auth.response) return auth.response;
    return HttpResponse.json({ data: mockStore.getState().backups });
  }),
  http.post(`${API}/backups`, async ({ request }) => {
    await wait(500);
    const auth = requireUser(request, 'BACKUP_MANAGE');
    if (auth.response) return auth.response;
    const body = await parseJson<{ type?: 'FULL' | 'PARTIAL' }>(request);
    const failed = mockStore.getState().scenario === 'backup-failure';
    const backup = {
      id: createId('backup'),
      code: `BK-${new Date().getFullYear()}-${mockStore.getState().backups.length + 1}`,
      type: body.type ?? 'FULL',
      status: failed ? ('FAILED' as const) : ('COMPLETED' as const),
      sizeBytes: failed ? undefined : 2048000,
      createdBy: auth.user.id,
      createdAt: nowIso(),
      completedAt: nowIso(),
    };
    mockStore.update((draft) => {
      draft.backups.unshift(backup);
      addAudit(
        draft,
        auth.user,
        'BACKUP_CREATE',
        'Backup',
        backup.id,
        failed ? 'Sao lưu thất bại.' : 'Sao lưu hoàn tất.',
        failed ? 'WARNING' : 'INFO',
      );
    });
    return failed
      ? apiError(500, 'BACKUP_FAILED', MESSAGES['MSG-75'], 'MSG-75')
      : HttpResponse.json({ data: backup, message: MESSAGES['MSG-79'] }, { status: 201 });
  }),
  http.post(`${API}/restore`, async ({ request }) => {
    await wait(650);
    const auth = requireUser(request, 'RESTORE_MANAGE');
    if (auth.response) return auth.response;
    const body = await parseJson<{ backupId?: string; confirmed?: boolean }>(request);
    if (!body.confirmed)
      return apiError(422, 'CONFIRMATION_REQUIRED', MESSAGES['MSG-81'], 'MSG-81');
    const backup = mockStore.getState().backups.find((item) => item.id === body.backupId);
    if (
      !backup ||
      backup.status !== 'COMPLETED' ||
      mockStore.getState().scenario === 'backup-failure'
    )
      return apiError(409, 'RESTORE_INVALID_BACKUP', MESSAGES['MSG-75'], 'MSG-75');
    mockStore.update((draft) =>
      addAudit(
        draft,
        auth.user,
        'RESTORE_COMPLETE',
        'Backup',
        backup.id,
        'Khôi phục dữ liệu mô phỏng hoàn tất.',
        'CRITICAL',
      ),
    );
    return HttpResponse.json({
      data: { status: 'COMPLETED', backupId: backup.id },
      message: MESSAGES['MSG-80'],
    });
  }),
];

const documentHandlers = [
  http.get(`${API}/official-documents`, async ({ request }) => {
    await wait();
    const auth = requireUser(request, 'OFFICIAL_DOCUMENT_VIEW');
    if (auth.response) return auth.response;
    return HttpResponse.json({ data: mockStore.getState().officialDocuments });
  }),
  http.get(`${API}/official-documents/:documentId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'OFFICIAL_DOCUMENT_VIEW');
    if (auth.response) return auth.response;
    const data = mockStore
      .getState()
      .officialDocuments.find((item) => item.id === params.documentId);
    return data
      ? HttpResponse.json({ data })
      : apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
  }),
  http.patch(`${API}/official-documents/:documentId`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'OFFICIAL_DOCUMENT_UPDATE_DRAFT');
    if (auth.response) return auth.response;
    const body = await parseJson<Record<string, unknown>>(request);
    const existing = mockStore
      .getState()
      .officialDocuments.find((item) => item.id === params.documentId);
    if (!existing) return apiError(404, 'NOT_FOUND', MESSAGES['MSG-01'], 'MSG-01');
    if (existing.status !== 'DRAFT')
      return apiError(409, 'DOCUMENT_IMMUTABLE', MESSAGES['MSG-02'], 'MSG-02');
    let updated;
    mockStore.update((draft) => {
      const target = draft.officialDocuments.find((item) => item.id === existing.id)!;
      if (body.title) target.title = String(body.title);
      if (body.documentCode) target.documentCode = String(body.documentCode);
      target.updatedAt = nowIso();
      updated = structuredClone(target);
      addAudit(
        draft,
        auth.user,
        'OFFICIAL_DOCUMENT_UPDATE',
        'OfficialDocument',
        target.id,
        `Cập nhật ${target.documentCode}.`,
      );
    });
    return HttpResponse.json({ data: updated, message: MESSAGES['MSG-05'] });
  }),
  http.post(`${API}/official-documents/:documentId/retract`, async ({ request, params }) => {
    await wait();
    const auth = requireUser(request, 'OFFICIAL_DOCUMENT_RETRACT');
    if (auth.response) return auth.response;
    const body = await parseJson<{ reason?: string }>(request);
    if (!body.reason) return apiError(422, 'VALIDATION_ERROR', MESSAGES['MSG-04'], 'MSG-04');
    const existing = mockStore
      .getState()
      .officialDocuments.find((item) => item.id === params.documentId && item.status === 'ISSUED');
    if (!existing) return apiError(409, 'INVALID_DOCUMENT_STATUS', MESSAGES['MSG-02'], 'MSG-02');
    mockStore.update((draft) => {
      const target = draft.officialDocuments.find((item) => item.id === existing.id)!;
      target.status = 'RETRACTED';
      target.retractionReason = body.reason;
      target.updatedAt = nowIso();
      addAudit(
        draft,
        auth.user,
        'OFFICIAL_DOCUMENT_RETRACT',
        'OfficialDocument',
        target.id,
        body.reason!,
        'CRITICAL',
      );
    });
    return HttpResponse.json({ message: MESSAGES['MSG-05'] });
  }),
];

const demoControlHandlers = [
  http.get(`${API}/mock/scenario`, async () =>
    HttpResponse.json({ scenario: mockStore.getState().scenario }),
  ),
  http.patch(`${API}/mock/scenario`, async ({ request }) => {
    const body = await parseJson<{ scenario: MockDatabase['scenario'] }>(request);
    mockStore.setScenario(body.scenario);
    return HttpResponse.json({ scenario: body.scenario });
  }),
  http.post(`${API}/mock/reset`, async () => {
    await wait(80);
    const state = mockStore.reset();
    return HttpResponse.json({ success: true, schemaVersion: state.schemaVersion });
  }),
  http.post(`${API}/reset`, async () => {
    await wait(80);
    const state = mockStore.reset();
    return HttpResponse.json({ success: true, schemaVersion: state.schemaVersion });
  }),
];

export const handlers = [
  ...authHandlers,
  ...dashboardHandlers,
  ...policyHandlers,
  ...applicationHandlers,
  ...ocrHandlers,
  ...beneficiaryHandlers,
  ...resourceHandlers,
  ...reportHandlers,
  ...communicationHandlers,
  ...administrationHandlers,
  ...documentHandlers,
  ...demoControlHandlers,
];
