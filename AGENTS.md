# AGENTS.md — Front-end Implementation Contract

## 1. Purpose and scope

This file is the implementation contract for every Agent working on the front-end of the **Commune-Level Policy Beneficiary Management System**.

The repository currently has no front-end source code. Agents must:

1. Read and analyze the complete SRS.
2. Initialize a new React project from scratch.
3. Build the complete interactive user interface described by the SRS.
4. Use Mock APIs instead of connecting to a real back-end.
5. Implement realistic authentication, authorization, workflows, validation, and state changes.
6. Test, build, run, and visually verify the application.
7. Finish the entire front-end in one continuous assignment without waiting for approval after each feature.

This is an academic demonstration system. It is independent from existing government systems, does not integrate with VNeID, and is not intended for real deployment or commercialization. External services such as OCR, Email, SMS, AI Chatbot, Digital Signature, and file storage must be simulated through replaceable service interfaces and Mock APIs.

The final result must be structured and maintainable like a real front-end project. It must not be a collection of static prototype pages created only to look usable.

### 1.1 Canonical project locations

The expected Windows locations supplied by the project owner are:

```text
Project/front-end root:
D:\FPT대학교\3\SU26\SEP\front-end

SRS and supporting context directory:
D:\FPT대학교\3\SU26\SEP\front-end\context
```

When this file is placed at the front-end project root, treat the directory containing `AGENTS.md` as the canonical project root and `./context` as the canonical requirements directory. This relative interpretation takes precedence when the Agent runs in WSL, a container, a remote workspace, or another environment where the Windows drive path is not mounted directly.

Read every relevant file under `context/` recursively, including SRS documents, exported diagrams, screen lists, supporting tables, and revision notes. Do not initialize the application inside `context/`. Do not create an accidental nested `front-end/front-end` directory. Initialize the application directly in the project root while preserving `context/` and all input files.

---

## 2. Instruction priority

When sources disagree, use this priority:

1. The user's latest explicit instruction.
2. The actor and authorization clarification in this file.
3. The latest version of the SRS.
4. Approved Figma/UI specifications, if provided.
5. Technical assumptions documented by the Agents.

The SRS remains the primary source for functional requirements, Use Cases, Business Rules, Messages, fields, workflows, and user-visible behavior. However, a grouped actor in the SRS must not automatically be treated as one system role.

If multiple SRS files exist, identify the latest version from the document version, filename, or revision history. Record which file and version were used. If two versions materially conflict and the latest version cannot be determined, report the conflict; otherwise make a documented, conservative assumption and continue.

The `context/` directory may contain complementary files rather than one single document. A requirement found in a supporting screen-flow, Business Rule table, Message table, or actor clarification must be traced together with the related SRS Use Case. Do not ignore a context file merely because its filename does not contain `SRS`.

Do not overwrite, move, or delete the SRS, Figma exports, reference images, or other input documents.

---

## 3. Continuous execution requirement

Complete the whole assignment in one continuous workflow:

1. Discover and read all relevant source documents.
2. Produce the requirement and authorization matrices.
3. Design the information architecture and route map.
4. Initialize the project.
5. Establish the design system and shared foundations.
6. Implement authentication, roles, permissions, and route guards.
7. Implement the Mock API infrastructure.
8. Implement every feature and screen in the SRS.
9. Connect all cross-role workflows.
10. Add automated tests.
11. Run lint, tests, and the production build.
12. Start the application and inspect it visually.
13. Fix all discovered defects.
14. Reconcile the implementation against the complete SRS.

Do not stop after presenting an analysis or plan. Do not ask the user to assign individual features. Ask a question only when a genuine contradiction makes correct implementation impossible. For a non-blocking gap, select the safest reasonable assumption, record it, and continue.

“Complete the whole system at once” means one continuous assignment. It does not mean putting the entire system into one component, one file, or one unstructured code generation step. Internally implement it module by module and keep the application buildable throughout the work.

---

## 4. Project initialization

Initialize the application directly in the project root described in Section 1.1. The intended layout is:

```text
front-end/
├── AGENTS.md
├── context/
├── docs/
├── public/
├── src/
├── package.json
└── ...
```

Use this baseline stack:

- React.
- Vite.
- TypeScript.
- npm with `package-lock.json`.
- React Router.
- Axios.
- TanStack Query for asynchronous API state.
- React Hook Form and Zod for forms and validation.
- Mock Service Worker (MSW) for Mock APIs.
- Vitest and React Testing Library.
- ESLint and Prettier.
- Ant Design as the single component library when no approved Figma or UI library is supplied.
- A single chart library only when required by report and dashboard screens.

Do not install overlapping libraries. In particular:

- Do not mix multiple component libraries.
- Do not use both Axios and Fetch for the same API layer.
- Do not install a second form or validation library.
- Do not add Redux unless a documented requirement cannot be handled cleanly by TanStack Query, React context, and local state.
- Do not add a dependency merely to replace a small, clear utility.

Every added dependency must solve a concrete problem and be listed with its purpose in the final report.

Required scripts:

```json
{
  "dev": "Start the development server",
  "build": "Create the production build",
  "preview": "Preview the production build",
  "lint": "Run static analysis",
  "test": "Run the test suite",
  "test:coverage": "Run tests with coverage"
}
```

Use the actual executable commands required by the selected packages. The descriptions above are requirements, not literal script values.

Create `.env.example` with at least:

```dotenv
VITE_API_BASE_URL=/api
VITE_ENABLE_MOCK_API=true
```

No secret, private key, real credential, or sensitive personal information may be stored in front-end source code or client-exposed environment variables.

---

## 5. Business context and feature scope

The system supports the end-to-end management of commune-level policy beneficiaries, including:

- Citizen policy discovery and eligibility checking.
- Citizen application submission and document upload.
- Application intake and paper-document digitalization.
- OCR-assisted extraction and review.
- Application appraisal, review, approval, signing, decision issuance, and archiving.
- Beneficiary and benefit history management.
- Policy and benefit-rule management.
- Monitoring and reporting.
- Citizen notifications, support, feedback, and AI assistance.
- User, role, permission, workflow, audit, backup, restore, and configuration management.
- Sponsor, funding, inventory, allocation, and support-item distribution management.

At minimum, reconcile the SRS against these feature groups:

- FE-01 Citizen Submission.
- FE-02 Intake & Digitalization.
- FE-03 Verification & Processing.
- FE-04 Signing, Approval & Decision.
- FE-05 Result & Archive.
- FE-06 Beneficiary Management.
- FE-07 Policy & Subsidy.
- FE-08 Monitoring & Reporting.
- FE-09 Citizen Portal & Chatbot.
- FE-10 User, Role & Security.
- FE-11 Donor & Resource Support.

The latest SRS determines the final screen list. Do not limit implementation to representative screens. Do not add a Delete operation when the SRS only defines Create, Read, and Update.

---

## 6. Actor groups versus real system roles

### 6.1 Core rule

The SRS uses five main actor groups to keep its diagrams and specifications compact:

1. Citizen.
2. Reception Officer.
3. Processing & Approval Officer.
4. Management Officer.
5. System Administrator.

These are documentation-level actor groups, not necessarily the complete list of login roles.

The implemented demo must have at least these seven distinct system roles:

```text
CITIZEN
RECEPTION_OFFICER
APPRAISAL_OFFICER
HEAD_OF_DIVISION
COMMUNE_LEADER
MANAGEMENT_OFFICER
SYSTEM_ADMINISTRATOR
```

The `Processing & Approval Officer` actor group contains three different people:

```text
PROCESSING_APPROVAL_OFFICER actor group
├── APPRAISAL_OFFICER
├── HEAD_OF_DIVISION
└── COMMUNE_LEADER
```

`PROCESSING_APPROVAL_OFFICER` may be represented as an actor-group identifier for documentation or grouping, but it must not be assigned to a normal demo user as an all-powerful combined login role.

| SRS actor group               | Concrete system role   | Main responsibility                                                                                                                                     |
| ----------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Citizen                       | `CITIZEN`              | Discover policies, check eligibility, submit and track applications, provide additional documents, and use citizen support functions.                   |
| Reception Officer             | `RECEPTION_OFFICER`    | Receive applications, create intake records, digitize paper records, manage supporting documents, perform OCR, and issue receipt slips.                 |
| Processing & Approval Officer | `APPRAISAL_OFFICER`    | Appraise documents and eligibility, reject invalid/ineligible applications, or forward valid applications to the Head of Division.                      |
| Processing & Approval Officer | `HEAD_OF_DIVISION`     | Review appraisal results, reject or forward applications to the Commune Leader, and manage/configure policies and benefit rules as assigned by the SRS. |
| Processing & Approval Officer | `COMMUNE_LEADER`       | Conduct the final review, make the final approval decision, and digitally sign the decision.                                                            |
| Management Officer            | `MANAGEMENT_OFFICER`   | Manage beneficiaries, benefit history, sponsors, funds, inventory, allocation, distribution, and operational reports.                                   |
| System Administrator          | `SYSTEM_ADMINISTRATOR` | Manage users, roles, permissions, workflows, configuration, audit logs, backup, and restore.                                                            |

### 6.2 Appraisal Officer — Cán bộ thẩm định

The Appraisal Officer is an employee of the Culture and Social Affairs Division. Responsibilities include, subject to the exact SRS flow:

- Receive applications that are ready for appraisal.
- Review citizen information, application data, and supporting documents.
- Assess document validity and policy eligibility.
- Perform or review benefit calculations when assigned by the SRS.
- Request additional information when this role is responsible for doing so.
- Reject applications that are invalid or ineligible.
- Submit valid applications to the Head of Division.

The role must have its own:

- Dashboard.
- Navigation menu.
- Work queue.
- Routes.
- Pages or page wrappers.
- Action panel.
- Permissions.

It must not receive Head of Division or Commune Leader actions.

### 6.3 Head of Division — Trưởng phòng

The Head of Division receives applications after the Appraisal Officer submits them. Responsibilities include, subject to the exact SRS flow:

- View applications awaiting division-head review.
- Review the documents, appraisal result, eligibility result, and benefit calculation.
- Reject an application when the SRS permits it.
- Approve and forward an application to the Commune Leader.
- Manage and configure policies.
- Configure benefit rules when assigned by the SRS.

The role must have its own dashboard, navigation, queue, routes, review actions, and policy-management screens. It must not have the Commune Leader's final signing action.

### 6.4 Commune Leader — Lãnh đạo xã

The Commune Leader receives applications after the Head of Division forwards them. Responsibilities include, subject to the exact SRS flow:

- View applications awaiting final review.
- Review the complete application, appraisal result, and Head of Division opinion.
- Make the final decision defined by the SRS.
- Perform final approval.
- Digitally sign or simulate signing the approval decision.
- Reject or return an application only when the SRS explicitly permits it.

The role must have its own dashboard, navigation, final-approval queue, routes, final-review page, signing page or signing action panel, and permissions. It must not receive policy configuration or initial appraisal screens unless the SRS explicitly grants those permissions.

### 6.5 How to resolve grouped SRS steps

Whenever an SRS Use Case names `Processing & Approval Officer`, inspect every step to identify the concrete job title responsible for it. Use:

- The person named in the step.
- The workflow stage.
- The current application status.
- The sender of the application.
- The next recipient.
- The action and its output.
- The related screen.
- The Business Rule and Message references.

Do not grant the entire Use Case to all three roles automatically.

If one Use Case spans multiple concrete roles, split its ownership at step level and provide separate routes, pages, page wrappers, action panels, or permissions as necessary. Shared read-only components may be reused. For example:

```text
ApplicationSummary             shared read-only component
AppraisalActionPanel           APPRAISAL_OFFICER actions
HeadReviewActionPanel          HEAD_OF_DIVISION actions
FinalApprovalActionPanel       COMMUNE_LEADER actions
```

Do not create one combined page that exposes every action and merely changes a label.

The same actor-group analysis must be applied to any other grouped actor discovered in the SRS. A job title that represents a different person, work queue, approval authority, or stage must be modeled as a distinct role or permission set even when the Use Case Diagram groups it under one actor.

---

## 7. Authorization model

Use three separate concepts:

```text
ActorGroup  = documentation grouping
SystemRole  = real login role
Permission  = allowed operation
```

Authorization for an action must satisfy all of the following:

```text
authenticated user
+ correct system role
+ required permission
+ allowed workflow stage/status
+ access to the current work queue or record
```

Do not authorize an action based on a hidden or visible button alone. Enforce the same rule in:

1. Navigation configuration.
2. Route guards.
3. Page/action rendering.
4. Mock API handlers.

Derive the final permission list from the SRS. A starting vocabulary may include:

```text
APPLICATION_VIEW
APPLICATION_CREATE
APPLICATION_INTAKE
APPLICATION_APPRAISE
APPLICATION_REQUEST_SUPPLEMENT
APPLICATION_REJECT_AT_APPRAISAL
APPLICATION_SUBMIT_TO_HEAD
APPLICATION_REVIEW_AS_HEAD
APPLICATION_REJECT_AS_HEAD
APPLICATION_SUBMIT_TO_COMMUNE_LEADER
APPLICATION_FINAL_REVIEW
APPLICATION_FINAL_APPROVE
DECISION_DIGITALLY_SIGN
DECISION_ISSUE
POLICY_VIEW
POLICY_CREATE
POLICY_UPDATE
BENEFIT_RULE_VIEW
BENEFIT_RULE_CONFIGURE
BENEFICIARY_VIEW
BENEFICIARY_UPDATE
REPORT_VIEW
SPONSOR_MANAGE
FUNDING_MANAGE
INVENTORY_MANAGE
USER_MANAGE
ROLE_MANAGE
PERMISSION_MANAGE
AUDIT_LOG_VIEW
BACKUP_MANAGE
RESTORE_MANAGE
```

Do not keep a permission that is not supported by the SRS or an explicit user instruction.

If the SRS's public application status is too broad to identify the responsible internal queue, preserve the public status and introduce a separate internal `workflowStage`, `currentHandlerRole`, or equivalent field in the mock domain model. Do not silently change a citizen-visible status merely to simplify authorization.

Every state-changing action must produce a processing-history entry containing:

- User identity.
- Job title/system role.
- Action.
- Previous status/stage.
- New status/stage.
- Timestamp.
- Comment, reason, or decision note when applicable.

---

## 8. Routing and navigation

Use a clear route tree. A recommended starting structure is:

```text
/auth/*
/citizen/*
/reception/*
/appraisal/*
/division-head/*
/commune-leader/*
/management/*
/administration/*
```

Adjust individual routes to match the final SRS screen names and navigation flow.

Each system role must have:

- A role-appropriate landing page.
- A role-appropriate dashboard.
- A dedicated navigation configuration.
- Relevant work queues.
- Protected routes.
- Permission checks.
- Only the actions allowed at its workflow stage.

Implement appropriate 401, 403, and 404 pages. Directly entering a URL must not bypass authorization.

A development-only demo-account switcher is allowed, but it must not appear in a production build. Normal demo login accounts must still work through the authentication UI.

---

## 9. Required SRS analysis artifacts

Before implementation, create and maintain these files under `docs/`:

### 9.1 `docs/frontend-requirement-matrix.md`

Use at least these columns:

| Requirement/UC ID | Actor Group | Concrete System Role | Step/Flow | Screen | Route | Action | Business Rule | Message | Mock API | UI State | Test | Status |
| ----------------- | ----------- | -------------------- | --------- | ------ | ----- | ------ | ------------- | ------- | -------- | -------- | ---- | ------ |

### 9.2 `docs/role-permission-matrix.md`

Use at least these columns:

| Actor Group | System Role | Permission | Screen/Route | Allowed Status/Stage | Allowed Action | Denied Roles |
| ----------- | ----------- | ---------- | ------------ | -------------------- | -------------- | ------------ |

### 9.3 `docs/route-map.md`

Document every public and protected route, its page, layout, role, permission, and navigation parent.

### 9.4 `docs/demo-guide.md`

Document demo accounts, workflows, reset instructions, Mock API behavior, and how to run the application.

Each SRS requirement must end with one of these traceability statuses:

- `Implemented`.
- `Simulated`.
- `Non-screen requirement`.
- `Blocked`.
- `Not applicable`, with justification.

Never omit a requirement silently.

---

## 10. Recommended source architecture

Use a feature-based architecture similar to:

```text
<project-root>/
├── docs/
├── context/
├── public/
├── src/
│   ├── app/
│   │   ├── providers/
│   │   ├── router/
│   │   └── config/
│   ├── layouts/
│   ├── features/
│   │   ├── auth/
│   │   ├── citizen/
│   │   ├── reception/
│   │   ├── appraisal/
│   │   ├── division-head/
│   │   ├── commune-leader/
│   │   ├── applications/
│   │   ├── approvals/
│   │   ├── decisions/
│   │   ├── beneficiaries/
│   │   ├── policies/
│   │   ├── reports/
│   │   ├── sponsors/
│   │   ├── funding/
│   │   ├── inventory/
│   │   └── administration/
│   ├── shared/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── constants/
│   │   ├── permissions/
│   │   ├── types/
│   │   ├── utils/
│   │   └── validation/
│   ├── services/
│   │   └── api/
│   ├── mocks/
│   │   ├── handlers/
│   │   ├── data/
│   │   ├── store/
│   │   └── scenarios/
│   ├── assets/
│   └── styles/
├── .env.example
├── package.json
└── README.md
```

Do not create empty folders solely to match this tree. Adapt it when the implemented feature boundaries require a clearer structure.

Separate:

- Route page.
- Presentational component.
- Feature component.
- Form schema.
- Feature hook.
- API service.
- DTO/domain type and mapping.
- Permission definition.
- Mock handler.
- Seed data.
- Automated test.

Avoid oversized components and duplicated feature logic. Do not introduce abstractions without a real reuse or separation need.

---

## 11. Mock API architecture

Use this dependency direction:

```text
React page/component
→ feature hook
→ API service
→ shared Axios client
→ HTTP request
→ MSW handler
→ mock store
```

Pages and components must never import mock records directly.

Mock endpoints must resemble replaceable REST APIs and use typed request/response contracts. If back-end DTOs or API documentation later become available, align the front-end contracts without leaking DTO shapes throughout presentation components.

Mock API requirements:

- Authentication and session handling.
- Role and permission retrieval.
- List and detail endpoints.
- Create and Update operations required by the SRS.
- Search, filter, sort, and pagination.
- Document upload metadata and preview behavior.
- OCR request, processing delay, result, correction, and save behavior.
- Application workflow transitions.
- Supplement requests.
- Appraisal, rejection, forwarding, final approval, signing, issuance, and archiving.
- Beneficiary and benefit-history operations.
- Policy and benefit-rule operations.
- Sponsor, funding, allocation, inventory, receipt, and distribution operations.
- Dashboard and report data.
- User, role, permission, audit, backup, restore, and configuration operations.
- Notification, Email, SMS, Chatbot, Digital Signature, local-file-storage, and OCR simulations where required.

Mock behavior must include:

- Realistic asynchronous delay.
- Success responses.
- Empty results.
- Field validation errors.
- Business-rule errors.
- Authorization errors.
- Server/network error scenarios.
- Consistent updates across screens.
- A reset-to-seed-data function.

Mock data may persist in `localStorage` or another browser-side store so a workflow can continue across routes and reloads. Keep seed data separate from mutable state. Never use real personal data.

All Mock API authorization checks must reject actions performed by an incorrect role, without a required permission, or at an invalid workflow stage.

---

## 12. Demo accounts

Create at least one demo account for every concrete system role:

1. Citizen.
2. Reception Officer.
3. Appraisal Officer.
4. Head of Division.
5. Commune Leader.
6. Management Officer.
7. System Administrator.

Publish the non-sensitive demo credentials in `README.md` and `docs/demo-guide.md`.

After login, each account must see the correct:

- Dashboard.
- Navigation.
- Work queue.
- Routes.
- Actions.
- Data scope.

Do not create a shared `Processing & Approval Officer` demo account that receives the combined permissions of the Appraisal Officer, Head of Division, and Commune Leader.

---

## 13. Minimum screen coverage

Derive the authoritative screen list from the latest SRS. At minimum, verify whether the following screens are required and implement every one that is in scope.

### 13.1 Citizen

- Login.
- Registration.
- Forgot Password.
- Change Password.
- Citizen Dashboard.
- Policy List.
- Policy Detail.
- Eligibility Checker.
- Application Submission.
- Supporting Document Upload.
- My Applications.
- Application Detail.
- Application Status Tracking.
- Additional Document Submission.
- Notifications.
- AI Chatbot.
- Support Request.
- Feedback/Complaint.
- Citizen Profile.

### 13.2 Reception Officer

- Reception Dashboard.
- Application Intake List.
- Create Application Intake.
- Application Intake Detail.
- Supporting Document Upload.
- OCR Scan.
- OCR Result Review.
- Digital Document Management.
- Request Additional Documents, when assigned by the SRS.
- Receipt Slip.
- Print Receipt Slip.

### 13.3 Appraisal Officer

- Appraisal Dashboard.
- Pending Appraisal Queue.
- Application and Document Review.
- Eligibility Evaluation.
- Benefit Calculation or Calculation Review.
- Supplement Request, when assigned by the SRS.
- Appraisal Rejection.
- Appraisal Result/Proposal.
- Submit to Head of Division.
- Appraisal History.

### 13.4 Head of Division

- Head of Division Dashboard.
- Pending Head Review Queue.
- Review Application Detail.
- Review Appraisal Result.
- Review Benefit Calculation.
- Head Rejection.
- Approve and Forward to Commune Leader.
- Policy List and Detail.
- Policy Form.
- Benefit Rule Configuration.

### 13.5 Commune Leader

- Commune Leader Dashboard.
- Pending Final Approval Queue.
- Final Review Detail.
- Review Appraisal and Head Opinion.
- Final Approval.
- Digital Signature Simulation.
- Signed Decision Preview.
- Final Rejection or Return only when permitted by the SRS.

### 13.6 Management Officer

- Management Dashboard.
- Beneficiary List.
- Beneficiary Profile.
- Beneficiary Status Update.
- Benefit History.
- Sponsor Management.
- Sponsor Profile.
- Funding Record List.
- Funding Ledger.
- Fund Allocation Form.
- Support Items.
- Item Receipts.
- Inventory Balance.
- Inventory Adjustment.
- Item Allocation Plan Form.
- Item Distribution.
- Distribution History.
- Report List, Detail, Form, and Draft Detail when required.

### 13.7 System Administrator

- Administrator Dashboard.
- User Management and User Detail.
- Role Management.
- Permission Management.
- Workflow Configuration.
- System Configuration.
- Email/SMS/OCR configuration.
- Audit Logs.
- Backup Settings.
- Backup System Data.
- Restore Management.

If an SRS screen combines several items above, it may remain one well-designed page. If the SRS assigns the items to different concrete roles or workflow stages, they must not be collapsed into one unauthorized page.

---

## 14. Interactive demonstration requirements

The application must be an interactive demo, not a static visual prototype.

Every primary action must work through Mock APIs, including as applicable:

- Login and logout.
- Role-based redirect.
- Navigation and deep links.
- Search, filtering, sorting, and pagination.
- Opening list items and details.
- Form validation and submission.
- Create and Update operations.
- Upload validation and preview.
- OCR processing and editable extraction results.
- Requesting supplemental documents.
- Submitting supplemental documents.
- Appraisal and benefit evaluation.
- Rejecting with a required reason.
- Forwarding between work queues.
- Final approval and signing simulation.
- Decision preview, issuance, and archive transition.
- Notifications and processing timeline updates.
- Beneficiary status management.
- Policy and rule configuration.
- Sponsor, funding, inventory, allocation, and distribution operations.
- Dashboard charts and report filters.
- Chatbot demo conversation.
- Backup and restore progress simulation.

Do not leave a button without a handler. Do not replace an in-scope action with “Coming soon”, `TODO`, or a success toast that does not update state.

Use the exact application statuses defined by the SRS. The expected general direction is:

```text
Submitted
→ Supplement Required, when applicable
→ Under Review
→ Head Review/Approval stage
→ Final Approval stage
→ Decision Issued
→ Archived
```

Names and valid transitions must ultimately match the latest SRS. Invalid transitions must be rejected by the Mock API.

---

## 15. UI language and design system

Use English for:

- File and folder names.
- Components.
- Functions.
- Variables.
- Hooks.
- Types.
- Routes and internal identifiers.

Use Vietnamese for all user-facing content:

- Page titles.
- Navigation labels.
- Form labels.
- Buttons.
- Validation messages.
- Errors.
- Confirmation dialogs.
- Notifications.
- Status labels.

When the SRS defines an `MSG-ID`, display the exact Vietnamese message associated with that ID. Keep a centralized message catalogue so the same message is not rewritten inconsistently.

Use Figma when provided. Otherwise create a restrained, professional public-administration design with one consistent design system covering:

- Color tokens.
- Typography.
- Spacing.
- Borders and radius.
- Elevation.
- Buttons.
- Forms.
- Tables.
- Pagination.
- Modal and Drawer.
- Tabs and Breadcrumbs.
- Toasts and Notifications.
- Confirmation dialogs.
- Status badges.
- File uploader.
- Loading indicator and skeleton.
- Empty state.
- Error state.
- Timeline/history.

Do not choose arbitrary colors and spacing independently on each page. Do not duplicate common table, form, modal, status, or feedback patterns.

---

## 16. React implementation rules

- Keep route pages focused on orchestration.
- Keep presentation components free from transport and mock-data knowledge.
- Put asynchronous data access in feature hooks and API services.
- Use local state for local UI state.
- Use TanStack Query for API-backed state.
- Use React context only for genuinely cross-cutting client state such as authentication or theme.
- Do not duplicate derived state.
- Do not use `useEffect` to calculate values that can be derived during render.
- Do not make every small block a shared component.
- Extract a shared component when it represents a stable design-system element or real repeated behavior.
- Keep business constants and mappings centralized.
- Use stable keys for lists.
- Lazy-load major role or feature route groups when appropriate.
- Do not use unsafe HTML rendering for untrusted content.
- Do not log authentication tokens or personal information.

Shared information components are encouraged, but role-specific action surfaces must remain explicitly authorized.

---

## 17. Forms, Business Rules, and Messages

Every form must be derived from its SRS fields and Business Rules.

Requirements:

- Visible label for every field.
- Required-field indication.
- Zod validation aligned with Business Rules.
- Field-level error display.
- Clear distinction between validation, business, authorization, and system errors.
- Dependent fields that update correctly.
- Prevention of duplicate submission.
- Disabled/loading state during submission.
- Confirmation for important or irreversible workflow actions.
- Required reason for rejection or return actions when specified.
- Exact SRS Vietnamese messages.

Do not invent validation that changes the business meaning. Do not relax a Business Rule merely to make a demo flow easier.

---

## 18. Required UI states

Every screen that retrieves or mutates data must handle, where applicable:

- Initial state.
- Loading state.
- Success state.
- Empty state.
- Field validation error.
- Business-rule error.
- Authorization error.
- Network/server error.
- Disabled/submitting state.
- Retry state.

Do not implement only the successful path.

---

## 19. Responsive design, accessibility, and security

Visually verify at least mobile, tablet, and desktop layouts.

Requirements:

- Responsive navigation and sidebar.
- No accidental horizontal overflow.
- Large tables have a deliberate small-screen strategy.
- Forms, drawers, and modals remain within the viewport.
- Semantic HTML.
- Inputs associated with labels.
- Keyboard-accessible primary actions.
- Visible focus states.
- Accessible names for icon-only controls.
- Focus management for dialogs.
- Color is not the only status indicator.
- Images have appropriate alternative text.
- No client-side secret storage.
- No raw server/internal error displayed to users.
- No exposure of authentication or personal data in logs.

Front-end route and button guards improve the user experience, but Mock API authorization is still mandatory to simulate real server enforcement.

---

## 20. Testing requirements

Use Vitest and React Testing Library unless an explicitly approved equivalent has been selected.

Test user behavior rather than internal implementation details.

Minimum automated coverage must include:

- Authentication success and failure.
- Correct landing page for every system role.
- Protected routes.
- Role and permission guards.
- Appraisal Officer denied from Head of Division routes.
- Head of Division denied from final-signature actions.
- Commune Leader denied from policy configuration without permission.
- Reception-to-Appraisal handoff.
- Appraisal-to-Head handoff.
- Head-to-Commune-Leader handoff.
- Final approval and digital-signature simulation.
- Rejection at every stage permitted by the SRS.
- Invalid workflow transition rejection.
- Form validation.
- Loading, empty, business-error, authorization-error, and server-error states.
- Mock API state updates reflected across related screens.
- At least one complete Citizen workflow.
- At least one beneficiary-management workflow.
- At least one sponsor/funding/inventory workflow.

Avoid tests that exist only to increase coverage without verifying meaningful behavior.

---

## 21. Verification workflow

Before completion:

1. Install dependencies successfully.
2. Run the linter.
3. Run all automated tests.
4. Run the production build.
5. Start the application.
6. Log in with every demo account.
7. Verify each role's dashboard, menu, routes, queues, and actions.
8. Execute the critical workflows from start to finish.
9. Verify mobile, tablet, and desktop layouts.
10. Inspect the browser console.
11. Fix every discovered defect within scope.
12. Repeat lint, tests, and production build after the final fix.
13. Reconcile every SRS requirement against `docs/frontend-requirement-matrix.md`.

Do not claim a command passed unless it was actually run successfully. Record any environment limitation precisely.

---

## 22. Definition of Done

The assignment is complete only when all of the following are true:

- The project has been initialized from scratch under the agreed location.
- The latest SRS has been read in full.
- Every in-scope screen has been implemented.
- There is no in-scope blank page, `TODO`, or “Coming soon” placeholder.
- At least seven concrete system roles exist.
- Appraisal Officer, Head of Division, and Commune Leader are separate roles.
- Each of those three roles has its own dashboard, navigation, queue, routes, permissions, and actions.
- No normal user has an all-in-one Processing & Approval Officer role.
- Permissions are enforced in navigation, routes, actions, and Mock API handlers.
- Workflow stage/status is enforced for every state-changing action.
- Mock APIs are fully separated from presentation code.
- Disabling MSW can later allow real APIs to replace mocks without rewriting pages.
- Demo data remains consistent across screens and workflows.
- Primary workflows can be demonstrated from beginning to end.
- Business Rules and Vietnamese Messages follow the SRS.
- All required loading, empty, success, and error states exist.
- The design is consistent and responsive.
- Basic accessibility requirements are satisfied.
- There are no abnormal browser-console errors.
- There are no unused imports, dead primary actions, or direct page-level mock-data imports.
- Lint passes.
- Automated tests pass.
- Production build passes.
- Requirement, role-permission, route, and demo documents are complete.

If an item cannot be completed, record:

1. Requirement or Use Case ID.
2. Affected role and screen.
3. Reason.
4. What was simulated or completed.
5. What remains.

Never omit an incomplete requirement from the final report.

---

## 23. Final handoff report

At completion, provide a concise but evidence-based report containing:

1. Project architecture.
2. SRS file and version used.
3. Route map.
4. Screen list by concrete system role.
5. Role-permission summary.
6. Demo accounts.
7. Demonstrable end-to-end workflows.
8. Commands for setup, start, test, build, and mock-data reset.
9. Dependencies added and the reason for each.
10. Lint, test, and production-build results.
11. Requirement coverage totals.
12. Assumptions made.
13. Remaining limitations or blocked requirements.

Do not finish with only “completed” or a list of files. Include the verification evidence above.

---

## 24. Start instruction

Begin by locating and reading the complete latest SRS. Identify the concrete job title responsible for every grouped-actor step, especially all steps assigned to `Processing & Approval Officer`. Create the traceability and role-permission matrices, then continue immediately to project initialization and full implementation.

Do not stop after analysis. Do not wait for feature-by-feature approval. Continue until the full Definition of Done has been evaluated.
