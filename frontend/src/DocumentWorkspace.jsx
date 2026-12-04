import React, { useEffect, useRef, useState } from "react";

export default function DocumentWorkspace({ docs, listError, api, reload, signedIn, signIn, summary }) {
  const [search, setSearch] = useState("");
  const [id, setId] = useState(null);
  const [reading, setReading] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const shown = docs.filter(doc => doc.name.toLowerCase().includes(search.toLowerCase()));
  const selectedId = id ?? (summary ? docs.find(doc => doc.processing_status === "completed")?.id : null);

  useEffect(() => {
    let live = true;
    setReading(null);
    setMessage("");
    if (selectedId) {
      api.get(`/documents/${selectedId}/reading`).then(({data}) => {
        if (!Array.isArray(data.passages)) throw Error();
        if (live) setReading(data);
      }).catch(() => { if (live) setMessage("Could not read this document. Check its processing status."); });
    }
    return () => { live = false; };
  }, [api, selectedId]);

  async function upload(file) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    form.append("is_public", "false");
    setBusy(true);
    try {
      const {data} = await api.post("/documents/upload", form);
      if (!data.id) throw Error();
      await reload();
      setMessage("Upload received. Refresh the list to see indexing progress.");
    } catch { setMessage("Upload failed. Check your sign-in, file type and size (25 MB maximum)."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  async function download() {
    try {
      const response = await api.get(`/documents/${selectedId}/reading?pdf=true`, { responseType: "blob" });
      if (!response.data.type.includes("application/pdf")) throw Error();
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `summary-${selectedId}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setMessage("The PDF could not be downloaded. Please retry."); }
  }

  return <section className="card-box document-workspace">
    <h2>{summary ? "Document summaries" : "Document Library"}</h2>
    <p>{summary ? "Read up to five opening sentences from indexed passages, with their page numbers." : "Sample records contain project excerpts. Uploaded files are indexed separately."}</p>
    {listError && <p role="status">{listError}</p>}
    <button className="view-all-link" onClick={reload}>Refresh list</button>
    {summary ? <label>Document<select className="form-control" value={selectedId || ""} onChange={e => setId(Number(e.target.value))}>
      {docs.filter(d => d.processing_status === "completed").map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label> : <>
      <input type="file" ref={input} hidden accept=".pdf,.docx,.doc,.txt,.md" onChange={e => upload(e.target.files[0])}/>
      <button className="btn-primary" disabled={busy} onClick={() => signedIn ? input.current.click() : signIn()}>{busy ? "Uploading…" : "Upload Agricultural Document"}</button>
      <input className="form-control" placeholder="Search manuals by title" aria-label="Search documents" value={search} onChange={e => setSearch(e.target.value)}/>
      <ul>{shown.map(doc => <li key={doc.id}><div><strong>{doc.name}</strong><br/><small>{doc.source_kind === "sample" ? "Project sample" : "Uploaded document"} · {doc.processing_status} · {doc.total_chunks} passages</small></div>
        <button className="view-all-link" disabled={doc.processing_status !== "completed"} onClick={() => setId(doc.id)}>Preview</button></li>)}</ul>
      {!shown.length && !listError && <p>No matching documents.</p>}
    </>}
    {message && <p role="status">{message}</p>}
    {reading && <article aria-label={summary ? "Summary" : "Document preview"}>
      <h3>{reading.name}</h3>
      {(summary ? reading.highlights : reading.passages).map((line, i) => <p key={i}><strong>Page {line.page}</strong> · {line.text}</p>)}
      {!reading.passages.length && <p>No indexed text is available.</p>}
      {summary && reading.highlights.length > 0 && <button className="btn-primary" onClick={download}>Download Summary</button>}
    </article>}
  </section>;
}
