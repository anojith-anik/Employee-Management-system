import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

const suggestedQuestions = [
  "How do I request leave?",
  "Where can I find my payslip?",
  "I forgot to clock in",
];

const getDemoAnswer = (question) => {
  const text = question.toLowerCase();

  if (text.includes("leave") || text.includes("holiday") || text.includes("time off")) {
    return "You can start a request from Leave Management. Your available balance and approval rules depend on your company policy—please confirm those details with HR.";
  }
  if (text.includes("payslip") || text.includes("pay slip") || text.includes("salary") || text.includes("payday")) {
    return "Payslips are available from the Payslips section. This demo can’t access or display personal payroll information.";
  }
  if (text.includes("clock") || text.includes("attendance") || text.includes("check in") || text.includes("check-in")) {
    return "If you missed a clock-in, contact your manager or HR so they can advise you on the correction process. This demo can’t view or edit attendance records.";
  }
  if (text.includes("profile") || text.includes("details") || text.includes("address")) {
    return "For a change to your personal details, contact HR or check the profile options in Settings. This demo does not update employee records.";
  }
  if (text.includes("policy") || text.includes("rule") || text.includes("entitlement")) {
    return "I’m not connected to your organization’s policy documents yet, so I can’t confirm a specific rule. Please check with HR.";
  }

  return "I’m a chat UI demo, not connected to live HR data or policy documents yet. Try one of the sample questions, or ask HR for information specific to your situation.";
};

const HRAssistant = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi! I can help you explore common HR questions. This is a demo and isn’t connected to live employee data.",
    },
  ]);
  const messagesContainer = useRef(null);

  useEffect(() => {
    if (messagesContainer.current) {
      messagesContainer.current.scrollTop = messagesContainer.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendQuestion = (value) => {
    const trimmedQuestion = value.trim();
    if (!trimmedQuestion) return;

    setMessages((currentMessages) => [
      ...currentMessages,
      { role: "user", text: trimmedQuestion },
      { role: "assistant", text: getDemoAnswer(trimmedQuestion) },
    ]);
    setQuestion("");
  };

  return (
    <div className="fixed bottom-5 right-5 z-[40] flex flex-col items-end gap-3">
      {isOpen && (
        <section
          aria-label="HR assistant demo"
          className="flex h-[min(620px,calc(100dvh_-_110px))] max-h-[calc(100vh_-_110px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          role="dialog"
        >
          <header className="flex shrink-0 items-center justify-between bg-indigo-600 px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-white/15">
                <Icon name="sparkles" size={19} />
              </span>
              <div>
                <h2 className="text-sm font-semibold">HR Assistant</h2>
                <p className="text-[11px] text-indigo-100">Demo · sample answers only</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close HR assistant"
              className="rounded-lg p-2 text-indigo-100 transition hover:bg-white/15 hover:text-white"
            >
              <Icon name="close" size={18} />
            </button>
          </header>

          <div
            ref={messagesContainer}
            aria-live="polite"
            className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950"
          >
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              Demo only: no live records or company policies are connected.
            </div>
            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  message.role === "user"
                    ? "ml-auto rounded-br-md bg-indigo-600 text-white"
                    : "mr-auto rounded-bl-md border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                {message.text}
              </div>
            ))}
            {messages.length === 1 && (
              <div className="space-y-2 pt-1">
                {suggestedQuestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => sendQuestion(suggestion)}
                    className="block rounded-full border border-indigo-200 bg-white px-3 py-2 text-left text-xs text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-900 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              sendQuestion(question);
            }}
            className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
          >
            <input
              aria-label="Ask the HR assistant"
              autoComplete="off"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask an HR question..."
              className="!min-w-0 !flex-1 !rounded-xl !bg-slate-50 !py-2.5 !text-sm dark:!bg-slate-800"
            />
            <button
              type="submit"
              disabled={!question.trim()}
              aria-label="Send question"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon name="send" size={17} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close HR assistant" : "Open HR assistant"}
        aria-expanded={isOpen}
        className="flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:-translate-y-0.5 hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        <Icon name={isOpen ? "close" : "sparkles"} size={16} />
        <span>{isOpen ? "Close assistant" : "Ask HR"}</span>
      </button>
    </div>
  );
};

export default HRAssistant;
