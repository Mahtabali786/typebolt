import {
  attemptParamsSchema,
  importGuestTestsRequestSchema,
  issueTestRequestSchema,
  submitTestRequestSchema,
} from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { importGuestTests } from "./tests.import.js";
import { getSharedCard, issueTest, setResultShared, submitTest } from "./tests.service.js";

export const testsController = {
  issue: handle({ body: issueTestRequestSchema, auth: "required", status: 201 }, ({ body, auth }) =>
    issueTest(auth, body),
  ),
  importGuest: handle({ body: importGuestTestsRequestSchema, auth: "required" }, ({ body, auth }) =>
    importGuestTests(auth, body),
  ),
  submit: handle(
    { params: attemptParamsSchema, body: submitTestRequestSchema, auth: "required" },
    ({ params, body, auth }) => submitTest(auth, params.attemptId, body),
  ),
  share: handle({ params: attemptParamsSchema, auth: "required" }, ({ params, auth }) =>
    setResultShared(auth, params.attemptId, true),
  ),
  unshare: handle({ params: attemptParamsSchema, auth: "required" }, async ({ params, auth }) => {
    await setResultShared(auth, params.attemptId, false);
  }),
  sharedCard: handle({ params: attemptParamsSchema }, ({ params }) =>
    getSharedCard(params.attemptId),
  ),
};
