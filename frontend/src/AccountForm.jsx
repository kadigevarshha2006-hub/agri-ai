import React, { useState } from "react";

export default function AccountForm({ api, onSuccess, close }) {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = { email: form.get("email"), password: form.get("password") };
    setBusy(true);
    setError("");
    try {
      if (register) await api.post("/auth/register", { ...credentials, full_name: form.get("name") });
      const { data } = await api.post("/auth/login", credentials);
      if (!data.access_token || !data.user?.id) throw Error();
      onSuccess(data);
    } catch (err) {
      const detail = err.response?.data?.detail || err.response?.data?.error?.message;
      setError(typeof detail === "string" ? detail : "Could not complete sign-in. Check the connection and account details.");
    } finally { setBusy(false); }
  }
  return <div className="modal-overlay"><section className="modal-content" role="dialog" aria-modal="true" aria-label="Account">
    <form onSubmit={submit} className="account-form">
      <h2>{register ? "Create a farmer account" : "Sign in"}</h2>
      {register && <label>Name<input className="form-control" name="name" required minLength="2"/></label>}
      <label>Email<input className="form-control" name="email" type="email" required autoComplete="username"/></label>
      <label>Password<input className="form-control" name="password" type="password" required minLength={register ? 6 : 1} autoComplete={register ? "new-password" : "current-password"}/></label>
      {error && <p role="alert">{error}</p>}
      <button className="btn-primary" disabled={busy}>{register ? "Create account" : "Sign in"}</button>
      <button type="button" onClick={() => { setRegister(!register); setError(""); }}>{register ? "Use existing account" : "Register a farmer account"}</button>
      <button type="button" onClick={close}>Close</button>
    </form></section></div>;
}
