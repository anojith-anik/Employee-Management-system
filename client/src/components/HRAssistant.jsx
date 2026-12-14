import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon";
import { answerHRQuestion } from "../utils/hrAssistant";
import { canManageHR, useHR } from "../store/HRStore";

const HRAssistant = ({ isOpen, onClose }) => {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Ask about leave, attendance, your latest payslip, or your next shift. I use only HR records available to your account.",
    },
  ]);
  const messagesContainer = useRef(null);
  const navigate = useNavigate();
  const state = useHR();
  const currentUser = JSON.parse(sessionStorage.getItem("emsUser") || "{}");
  const manager = canManageHR(currentUser.role);
  const suggestedQuestions = manager
    ? ["How many active employees?", "What leave requests need review?", "Review pending registrations"]
    : ["What’s my leave balance?", "Where can I find my payslip?", "I forgot to clock in"];

  useEffect(() => {
    if (messagesContainer.current) {
      messagesContainer.current.scrollTop = messagesContainer.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendQuestion = (value) => {
    const trimmedQuestion = value.trim();
    if (!trimmedQuestion) return;

    const answer = answerHRQuestion(trimmedQuestion, {
      state,
      user: currentUser,
      canManage: manager,
    });
    setMessages((currentMessages) => [
      ...currentMessages,
      { role: "user", text: trimmedQuestion },
      { role: "assistant", ...answer },
    ]);
    setQuestion("");
  };

  return (
    isOpen && (
      <div className="fixed right-3 top-[76px] z-[45] sm:right-6">
        <section
          aria-label="HR assistant"
          className="flex h-[min(620px,calc(100dvh_-_92px))] max-h-[calc(100vh_-_92px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          role="dialog"
        >
          <header className="flex shrink-0 items-center justify-between bg-indigo-600 px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-white/15">
                <Icon name="sparkles" size={19} />
              </span>
              <div>
                <h2 className="text-sm font-semibold">HR Assistant</h2>
                <p className="text-[11px] text-indigo-100">Local assistant · no external AI</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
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
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs leading-relaxed text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">
              Answers use only the records your account is allowed to see. Company policy documents are not connected.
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
                <p>{message.text}</p>
                {message.actions?.map((action) => (
                  <button
                    key={`${action.label}-${action.path}`}
                    type="button"
                    onClick={() => {
                      navigate(action.path);
                      onClose();
                    }}
                    className="mt-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700"
                  >
                    {action.label}
                  </button>
                ))}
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
      </div>
    )
  );
};

export default HRAssistant;
