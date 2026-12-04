import React, { useCallback, useEffect, useState } from "react";

export default function Consultations({ api, expert }) {
  const path = expert ? "/expert/cases" : "/farmer/expert-requests";
  const [cases, setCases] = useState([]);
  const [current, setCurrent] = useState(null);
  const [message, setMessage] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try { const {data} = await api.get(path); setCases(data.items); setMessage(""); }
    catch { setMessage("Case list unavailable."); }
  }, [api, path]);
  useEffect(() => { refresh(); }, [refresh]);
  async function open(id) {
    setBusy(true);
    try { const {data} = await api.get(`${path}/${id}`); setCurrent(data); setText(""); setMessage(""); }
    catch { setMessage("Could not open this case."); }
    finally { setBusy(false); }
  }
  async function send(e) {
    e.preventDefault(); setBusy(true);
    try {
      if (current) {
        const action = expert ? "response" : "follow-up";
        const payload = expert ? { expert_response: text } : { message: text };
        await api.post(`${path}/${current.id}/${action}`, payload);
        await open(current.id);
      } else {
        await api.post(path, { question: text, crop_name: "Unspecified", category: "General consultation" });
      }
      setText(""); await refresh();
    } catch { setMessage("Could not save your message. Please retry."); }
    finally { setBusy(false); }
  }
  return <section className="card-box document-workspace"><h2>{expert ? "Expert case queue" : "My consultations"}</h2>
    <button onClick={refresh}>Refresh cases</button>
    {message && <p role="status">{message}</p>}
    <ul>{cases.map(c => <li key={c.id}><button disabled={busy} onClick={() => open(c.id)}>#{c.id} · {c.question} · {c.status}</button></li>)}</ul>
    {current && <article><h3>{current.question}</h3><p>{current.status}</p>
      {current.responses?.map(r => <p key={r.id}>{r.expert_name} · {r.response}</p>)}
      {current.followups?.map(f => <p key={f.id}>{f.sender_name} · {f.message}</p>)}
      <button onClick={() => {setCurrent(null); setText("");}}>Back to list</button></article>}
    {(current || !expert) && <form onSubmit={send}><label>{current ? (expert ? "Expert response" : "Follow-up") : "New question"}
      <textarea className="form-control" disabled={busy} required minLength={current && !expert ? 2 : 5} maxLength={current && !expert ? 2000 : 5000} value={text} onChange={e => setText(e.target.value)}/></label>
      <button className="btn-primary" disabled={busy}>Send</button></form>}
  </section>;
}
