---
name: qa-maker-checker
description: Enforce the Maker-Checker verification loop for business logic changes without adding external mutation-testing dependencies. Use whenever modifying services, store state, calculations, validations, or existing tests.
---

# QA Maker-Checker Protocol

## 1. Roles & Separation of Context
- **Maker (Implementation Agent)**:
  - Edits only production code (`src/app/**` excluding `*.spec.ts` and `e2e/**`).
  - Runs `pnpm run test:ci` and `pnpm run test:e2e`.
  - **Hard Stop Rule**: If an existing test fails after a code change, the Maker **MUST NOT** edit or weaken that test's assertions to make it pass. Either fix the production code or stop and report the contract conflict.
- **Checker (Independent QA Subagent)**:
  - Launch via `invoke_subagent` (`TypeName: "research"` for read-only audit, or `"self"` when new tests must be authored) with a **fresh, clean context**.
  - Pass ONLY: (1) the user's original requirement, and (2) `git diff` (do not share the Maker's reasoning).

## 2. Checker Audit Checklist
1. **Logic & Regression Review**:
   - Inspect changed business logic in `src/app/services/`, `src/app/store/`, `src/app/utils/` for edge cases (empty arrays, `0`, negative numbers, missing/invalid dates, division by zero, boundary clamping).
2. **Test Integrity Audit**:
   - Confirm no `.skip`, `.only`, `xit`, `fit`, `xdescribe`, `fdescribe`, or `xtest` were added.
   - Confirm existing `expect(...)` assertions were not silently weakened (e.g., replaced with `toBeDefined()` or `toBeTruthy()`).
   - Confirm new tests verify observable behavior and edge cases from the requirement, not tautological copies of the Maker's code.
3. **Verdict**:
   - Return `REJECT` with exact file/line findings if any regression, missing edge case, or test-tampering is found. Maker fixes code before re-checking.
   - Return `PASS` only when all checks (`pnpm run lint`, `pnpm run test:coverage`, `pnpm run build`, `pnpm run test:e2e`) succeed cleanly.
