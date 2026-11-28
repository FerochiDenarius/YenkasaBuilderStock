import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Paperclip, RefreshCw, RotateCcw, Send, X } from 'lucide-react';
import { feedbackApi, type FeedbackReport } from './api';
import type { AuthSession } from '@yenkasa/contracts';

type Attachment = { name: string; type: string; size: number; data: string; preview: string };
const statuses = ['ALL', 'NEW', 'OPEN', 'IN_PROGRESS', 'AWAITING_INFORMATION', 'RESOLVED', 'CLOSED'];
const statusLabel = (value: string) => value.replaceAll('_', ' ');
const readFile = (file: File): Promise<Attachment> => new Promise((resolve, reject) => {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return reject(new Error('Choose a PNG, JPEG or WebP image.'));
  if (file.size > 5 * 1024 * 1024) return reject(new Error('Attachments must be 5 MB or smaller.'));
  const reader = new FileReader();
  reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, data: String(reader.result).split(',')[1] || '', preview: URL.createObjectURL(file) });
  reader.onerror = () => reject(new Error('The attachment could not be read.'));
  reader.readAsDataURL(file);
});

export function FeedbackPage({ session }: { session: AuthSession }) {
  const emptyForm = { category: 'GENERAL_FEEDBACK', subject: '', description: '', severity: 'LOW', module: '' };
  const [form, setForm] = useState(emptyForm);
  const [reports, setReports] = useState<FeedbackReport[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selected, setSelected] = useState<FeedbackReport | null>(null);
  const [reply, setReply] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const update = (key: keyof typeof emptyForm, value: string) => setForm(current => ({ ...current, [key]: value }));
  const load = async () => {
    setLoading(true);
    try {
      const result = await feedbackApi.list(session);
      setReports(result.reports || []);
      if (result.message) setMessage(result.message);
    } catch {
      setError('Feedback history is temporarily unavailable. Your saved reports remain safe.');
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [session.userId]);
  const visibleReports = useMemo(() => statusFilter === 'ALL' ? reports : reports.filter(report => report.status === statusFilter), [reports, statusFilter]);
  const chooseFile = async (file?: File) => {
    if (!file) return;
    try { setAttachment(await readFile(file)); setError(''); } catch (caught) { setError(caught instanceof Error ? caught.message : 'The attachment could not be used.'); }
  };
  const clearForm = () => { setForm(emptyForm); setAttachment(null); setError(''); setMessage(''); };
  const submit = async () => {
    setError(''); setMessage('');
    if (!form.subject.trim() || !form.description.trim()) { setError('Enter a subject and describe what happened before sending.'); return; }
    setSaving(true);
    try {
      const result = await feedbackApi.submit({ ...form, branchId: session.branchId, attachmentName: attachment?.name, attachmentType: attachment?.type, attachmentData: attachment?.data }, session);
      setMessage(result.message); clearForm(); await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'We could not save your feedback.'); }
    finally { setSaving(false); }
  };
  const sendReply = async () => {
    if (!selected || !reply.trim()) return;
    setSaving(true); setError('');
    try {
      const result = await feedbackApi.reply({ branchId: session.branchId, reportId: selected.id, message: reply.trim() }, session);
      setMessage(result.message); setReply(''); await load();
      const refreshed = await feedbackApi.list(session); setSelected(refreshed.reports.find(report => report.id === selected.id) || selected);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Your reply could not be saved.'); }
    finally { setSaving(false); }
  };
  return <section className="page-content feedback-page">
    <div className="page-title"><div><span className="eyebrow">Help &amp; Support</span><h1>Feedback &amp; Support</h1><p>Report bugs, request features or get help from the Yenkasa development team.</p></div><button className="secondary-button" type="button" onClick={() => void load()}><RefreshCw size={16} /> Refresh</button></div>
    <div className="content-grid">
      <section className="card"><h2><MessageSquare size={20} /> Submit Feedback</h2><p className="hint">Company, branch, signed-in user, device and application details are included automatically. Never include passwords or payment information.</p>
        <div className="form-grid"><label>Category<select value={form.category} onChange={event => update('category', event.target.value)}><option value="BUG">Bug report</option><option value="FEATURE_REQUEST">Feature request</option><option value="GENERAL_FEEDBACK">General feedback</option><option value="PERFORMANCE">Performance issue</option><option value="SYSTEM_ERROR">System error</option></select></label><label>Priority<select value={form.severity} onChange={event => update('severity', event.target.value)}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="CRITICAL">Critical</option></select></label><label>Current module<input value={form.module} onChange={event => update('module', event.target.value)} placeholder="e.g. Cashier & Payments" /></label><label>Subject<input value={form.subject} onChange={event => update('subject', event.target.value)} placeholder="What do you need help with?" /></label><label className="wide">Description<textarea maxLength={2000} value={form.description} onChange={event => update('description', event.target.value)} placeholder="Tell us what happened, what you expected and how to reproduce it." /><small>{form.description.length}/2,000</small></label></div>
        <div className="feedback-attachment" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void chooseFile(event.dataTransfer.files[0]); }}><Paperclip size={17} /><span>{attachment ? `${attachment.name} (${Math.ceil(attachment.size / 1024)} KB)` : 'Attach an optional screenshot (PNG, JPEG or WebP, max 5 MB)'}</span><button type="button" className="link-button" onClick={() => fileInput.current?.click()}>{attachment ? 'Replace' : 'Browse'}</button>{attachment && <button type="button" className="icon-button" onClick={() => setAttachment(null)} aria-label="Remove attachment"><X size={15} /></button>}<input ref={fileInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={event => void chooseFile(event.target.files?.[0])} />{attachment && <img src={attachment.preview} alt="Selected attachment preview" />}</div>
        {error && <p className="form-error">{error}</p>}{message && <p className="saved">{message}</p>}<div className="feedback-actions"><button className="secondary-button" type="button" onClick={clearForm} disabled={saving}><RotateCcw size={15} /> Clear form</button><button className="primary-button" type="button" disabled={saving} onClick={() => void submit()}><Send size={16} />{saving ? 'Sending…' : 'Submit Feedback'}</button></div>
      </section>
      <section className="card"><div className="feedback-list-header"><div><h2>My Feedback</h2><p className="hint">Only reports submitted by your account are shown.</p></div></div><div className="feedback-filters">{statuses.map(status => <button type="button" className={statusFilter === status ? 'filter-active' : ''} onClick={() => setStatusFilter(status)} key={status}>{status === 'ALL' ? `All (${reports.length})` : statusLabel(status)}</button>)}</div>{loading ? <p className="empty-state">Loading your reports…</p> : visibleReports.length === 0 ? <p className="empty-state">No feedback reports yet.</p> : <div className="feedback-report-list">{visibleReports.map(report => <button type="button" className="feedback-report-row" key={report.id} onClick={() => setSelected(report)}><span><strong>{report.reference}</strong><b>{report.title}</b><small>{statusLabel(report.category)} · {new Date(report.submittedAt).toLocaleString()}</small></span><em>{statusLabel(report.status)}</em><span className="message-count">{report.messages.length} replies ›</span></button>)}</div>}</section>
    </div>
    {selected && <div className="feedback-conversation"><div className="feedback-conversation-panel"><div className="feedback-conversation-header"><div><strong>{selected.reference}</strong><h2>{selected.title}</h2><span>{statusLabel(selected.category)} · {statusLabel(selected.status)}</span></div><button type="button" className="icon-button" onClick={() => setSelected(null)} aria-label="Close report"><X /></button></div><p className="conversation-description">{selected.description}</p>{selected.attachments.map(item => item.signedUrl && <a key={item.id} href={item.signedUrl} target="_blank" rel="noreferrer">View {item.fileName}</a>)}<div className="conversation-messages">{selected.messages.length === 0 ? <p className="empty-state">No response yet. The development team will reply here.</p> : selected.messages.map(item => <div className={item.author_type === 'DEVELOPER' ? 'message developer' : 'message'} key={item.id}><strong>{item.author_name || (item.author_type === 'DEVELOPER' ? 'Yenkasa development team' : 'You')}</strong><p>{item.message}</p><small>{new Date(item.created_at).toLocaleString()}</small></div>)}</div>{selected.status !== 'CLOSED' && <div className="conversation-reply"><textarea value={reply} onChange={event => setReply(event.target.value)} placeholder="Add information or reply to the development team…" /><button className="primary-button" type="button" disabled={saving || !reply.trim()} onClick={() => void sendReply()}><Send size={15} /> Send Reply</button></div>}</div></div>}
  </section>;
}
