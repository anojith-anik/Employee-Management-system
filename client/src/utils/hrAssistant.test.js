import assert from "node:assert/strict";
import test from "node:test";
import { answerHRQuestion } from "./hrAssistant.js";

const employee = { _id: "employee-1", firstName: "Ravi", lastName: "Kumar", email: "ravi@example.com" };
const coworker = { _id: "employee-2", firstName: "Mina", lastName: "Shah", email: "mina@example.com" };
const state = {
  employees: [employee, coworker],
  leaveBalances: {
    "employee-1": { ANNUAL: 4 },
    "employee-2": { ANNUAL: 19 },
  },
  leaves: [],
  attendance: [],
  payslips: [],
  shifts: [],
};
const employeeUser = { employeeId: employee._id, email: employee.email };

test("employee balance answers only use that employee's balance", () => {
  const answer = answerHRQuestion("What is my leave balance?", {
    state,
    user: employeeUser,
    canManage: false,
  });

  assert.match(answer.text, /annual: 4 days/i);
  assert.doesNotMatch(answer.text, /19/);
});

test("employee requests for another employee's private balance are declined", () => {
  const answer = answerHRQuestion("What is Mina Shah's leave balance?", {
    state,
    user: employeeUser,
    canManage: false,
  });

  assert.match(answer.text, /only show your own private leave information/i);
  assert.doesNotMatch(answer.text, /19/);
});

test("HR managers can look up an explicitly named employee's balance", () => {
  const answer = answerHRQuestion("What is Mina Shah's leave balance?", {
    state,
    user: { role: "HR_MANAGER" },
    canManage: true,
  });

  assert.match(answer.text, /Mina's available leave balance/i);
  assert.match(answer.text, /annual: 19 days/i);
});
