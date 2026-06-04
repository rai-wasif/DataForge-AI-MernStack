import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { useParams } from "react-router-dom";
import Loader from "../components/Loader";
import api from "../services/api";

export default function ChatPage() {
  const { projectId } = useParams();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);

  useEffect(() => {
    api
      .get(`/chat/${projectId}`)
      .then((response) => setMessages(response.data.session?.messages || []))
      .catch((err) => setError(err.message));
  }, [projectId]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function sendMessage(event) {
    event.preventDefault();
    if (!input.trim()) return;
    const text = input.trim();
    setInput("");
    setBusy(true);
    setError("");
    setMessages((current) => [...current, { role: "user", content: text }]);
    try {
      const response = await api.post(`/chat/${projectId}`, { message: text });
      setMessages(response.data.session?.messages || [{ role: "assistant", content: response.data.answer }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack chat-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Grounded assistant</span>
          <h1>AI data analyst</h1>
          <p>Ask questions using stored EDA, metrics, fit diagnostics, and feature importance context.</p>
        </div>
      </header>

      <section className="chat-shell">
        <div className="chat-feed" ref={listRef}>
          {!messages.length ? (
            <div className="assistant-intro">
              <Sparkles size={24} />
              <h2>Ask about your dataset or model</h2>
              <p>Try: Why did the best model win? Which features matter most? Is this dataset imbalanced?</p>
            </div>
          ) : null}
          {messages.map((message, index) => (
            <article className={`chat-bubble ${message.role}`} key={`${message.role}-${index}`}>
              <span>{message.role}</span>
              <p>{message.content}</p>
            </article>
          ))}
          {busy ? <Loader label="Analyst is reviewing context" /> : null}
        </div>

        <form className="chat-input" onSubmit={sendMessage}>
          <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask a grounded project question" />
          <button className="icon-button" type="submit" disabled={busy || !input.trim()} title="Send">
            <Send size={18} />
          </button>
        </form>
        {error ? <p className="form-error">{error}</p> : null}
      </section>
    </div>
  );
}
