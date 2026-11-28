import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { feedbackApi } from './api';
import type { AuthSession } from '@yenkasa/contracts';

export function FeedbackPage({ session }: { session: AuthSession }) {
  const [form, setForm] = useState({ category: 'GENERAL_FEEDBACK', subject: '', description: '', severity: 'LOW', module: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const update = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));
  const submit = async () => {
    setError(''); setMessage('');
    if (!form.subject.trim() || !form.description.trim()) { setError('Enter a subject and describe what happened before sending.'); return; }
    setSaving(true);
    try { const result = await feedbackApi.submit({ ...form, branchId: session.branchId }, session); setMessage(result.message); setForm(current => ({ ...current, subject: '', description: '' })); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'We could not save your feedback.'); }
    finally { setSaving(false); }
  };
  return <section className="page-content feedback-page"><div className="page-title"><div><span className="eyebrow">Help &amp; Support</span><h1>Feedback &amp; Support</h1><p>Report bugs, request features or send feedback to the Yenkasa development team.</p></div></div><div className="content-grid"><section className="card"><h2><MessageSquare size={20} /> Submit Feedback</h2><p className="hint">Your company, branch, account role, application version and device identity are attached automatically. Do not include passwords or payment information.</p><div className="form-grid"><label>Category<select value={form.category} onChange={e => update('category', e.target.value)}><option value="BUG">Bug report</option><option value="FEATURE_REQUEST">Feature request</option><option value="GENERAL_FEEDBACK">General feedback</option><option value="PERFORMANCE">Performance issue</option></select></label><label>Priority<select value={form.severity} onChange={e => update('severity', e.target.value)}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="CRITICAL">Critical</option></select></label><label>Current module<input value={form.module} onChange={e => update('module', e.target.value)} placeholder="e.g. Cashier & Payments" /></label><label>Subject<input value={form.subject} onChange={e => update('subject', e.target.value)} placeholder="What do you need help with?" /></label><label className="wide">Description<textarea value={form.description} onChange={e => update('description', e.target.value)} placeholder="Tell us what happened, what you expected and how we can reproduce it." /></label></div>{error && <p className="form-error">{error}</p>}{message && <p className="saved">{message}</p>}<button className="primary-button" type="button" disabled={saving} onClick={() => void submit()}><Send size={16} />{saving ? 'Sending…' : 'Send Feedback'}</button></section><section className="card"><h2>My Feedback</h2><p className="hint">Pending submissions are safely held in the offline telemetry queue and will be synchronized when the connection returns.</p><div className="feedback-notice">Offline-ready<br /><small>Your report is not lost if the internet is unavailable.</small></div></section></div></section>;
}
