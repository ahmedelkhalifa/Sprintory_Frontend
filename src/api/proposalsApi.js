import api from "./client";

// The assistant's proposals (R35, PMP-200), see the backend's docs/ai-docs.md §15 (summary in docs/archive/dev-docs/proposals.md).
// A proposal is a stored draft of a change that nothing has applied yet. It belongs to one user in one project: anyone
// else, and an unknown id, gets 404. None of these calls uses the LLM, so they work with the assistant turned off.
// Every success answers the proposal itself.
const proposalsPath = (projectId) => `/projects/${projectId}/ai/proposals`;

// the proposal as it is now (also how the card finds out what happened after a network error)
export const getProposal = (projectId, proposalId, signal) =>
  api.get(`${proposalsPath(projectId)}/${proposalId}`, { signal }).then((res) => res.data);

// body { items?, confirmations?, confirmationText?, inputs? } (utils/proposal.js applyBody). `200` whenever the proposal
// reached a final status, FAILED too (the card shows `failureReason`); `409` with a *_CONFIRMATION_REQUIRED code while a
// confirmation is missing, `400` for a wrong typed text, items or inputs (the proposal stays PENDING after both)
export const applyProposal = (projectId, proposalId, body) =>
  api.post(`${proposalsPath(projectId)}/${proposalId}/apply`, body).then((res) => res.data);

// works in a read-only project too; on a proposal that isn't PENDING it changes nothing
export const cancelProposal = (projectId, proposalId) =>
  api.post(`${proposalsPath(projectId)}/${proposalId}/cancel`).then((res) => res.data);

// turns a suggested action of an insight into a proposal: send its `type` and `parameters` back unchanged. `201`;
// `400` for a type that can't be applied or a change that is no change ("MOB-42 has several assignees. …")
export const createProposalFromInsight = (projectId, { type, parameters }) =>
  api.post(proposalsPath(projectId), { type, parameters }).then((res) => res.data);
