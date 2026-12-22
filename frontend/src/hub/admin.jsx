import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from './modals';
import { ICONS, SPARK } from './icons';
import { BUGS_CHANGED_EVENT, TOOLS, isVideoMediaUrl, setApiTools } from './data';
import { Raw } from './parts';
import { apiFetch } from '../auth';

const API_BASE = '/api';

const ROLE_LABEL = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  LEAD: 'Lead',
  CO_LEAD: 'Co-lead',
  HR: 'HR',
  TA: 'TA',
  USER: 'Employee',
};

const ROLE_OPTIONS = Object.keys(ROLE_LABEL).sort();
const STATUS_OPTIONS = ['Active', 'Inactive'];
const ICON_VIEW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>';
const ICON_EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>';
const ICON_DELETE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
const ICON_BACK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
const ICON_EXTERNAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
const ICON_GUIDE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>';
const ICON_DEMO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
const ICON_CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const ICON_BUG_EMPTY = '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:12px"><circle cx="12" cy="12" r="10"/><path d="M8 15h8M9 9h.01M15 9h.01"/></svg>';

const iso = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;

const errText = (result, fallback) =>
  result?.error || result?.message || result?.detail || fallback;

const authHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
});

const uploadToolImage = async (file, token) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiFetch(`${API_BASE}/tools/media`, {
    method: 'POST',
    headers: authHeaders(token),
    body: formData,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.success === false) {
    throw new Error(errText(result, 'Unable to upload the tool image.'));
  }
  return result?.data?.object_ref || null;
};

const mapApiUser = (user) => ({
  id: user.id,
  apiUser: true,
  name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.hs_email_id,
  ldap: user.ldap || '',
  email: user.hs_email_id,
  role: ROLE_LABEL[user.role] || user.role || 'Employee',
  rawRole: user.role,
  project: user.projectname || user.team || '—',
  level: user.level || '—',
  status: user.status || '',
  fromTeamsphere: !!user.from_teamsphere,
  raw: user,
});

const formatBugDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const findToolByIdOrName = (tools = [], value = '') => {
  const normalized = String(value).toLowerCase().replace(/[^a-z0-9]/g, '');
  return (
    tools.find((tool) => tool.id === value) ||
    tools.find(
      (tool) =>
        String(tool.name).toLowerCase().replace(/[^a-z0-9]/g, '') === normalized
    ) ||
    null
  );
};

const configsFromTools = (tools = []) =>
  Object.fromEntries(
    tools.map((tool) => [
      tool.id,
      {
        enabled: !!tool.enabled,
        manual: tool.manual || '',
        videoUrl: tool.videoUrl || '',
        demoLink: tool.demoLink || '',
        apiId: tool.apiId,
      },
    ])
  );

function Field({ label, value, onChange, type = 'text', required, invalid, readOnly, labelStyle, children }) {
  return (
    <div className={`ff${invalid ? ' invalid' : ''}`}>
      {children || (
        <input
          type={type}
          placeholder=" "
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          readOnly={readOnly}
        />
      )}
      <label style={labelStyle}>{label}</label>
      {required ? <p className="err">Required</p> : null}
    </div>
  );
}

function SelectField({ label, value, onChange, options, required, invalid, labelStyle }) {
  return (
    <div className={`ff${invalid ? ' invalid' : ''}`}>
      <select value={value} onChange={(event) => onChange(event.target.value)} required={required}>
        {options.map((option) => (
          <option key={option.value ?? option} value={option.value ?? option}>
            {option.label ?? option}
          </option>
        ))}
      </select>
      <label style={labelStyle}>{label}</label>
      {required ? <p className="err">Required</p> : null}
    </div>
  );
}

const EMPTY_TOOL_EDIT = {
  name: '',
  link: '',
  demo_link: '',
  description: '',
  user_guide_url: '',
  video_url: '',
  image_url: '',
  poc_id: '',
  is_product_live: false,
  is_upcoming: false,
};

function ToolEditModal({ open, tool, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_TOOL_EDIT);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !tool) return;
    const raw = tool.raw || {};
    setForm({
      name: raw.name || tool.name || '',
      link: raw.link || tool.url || '',
      demo_link: raw.demo_link || tool.demoLink || '',
      description: raw.description || tool.desc || '',
      user_guide_url: raw.user_guide_url || tool.manual || '',
      video_url: raw.video_url || tool.videoUrl || '',
      image_url: raw.image_url || tool.imageUrl || '',
      poc_id: raw.poc_id ?? '',
      is_product_live: raw.is_product_live ?? !!tool.enabled,
      is_upcoming: raw.is_upcoming ?? !!tool.soon,
    });
    setError('');
    setBusy(false);
  }, [open, tool]);

  const set = (key) => (value) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (value) {
        if (key === 'is_product_live') next.is_upcoming = false;
        if (key === 'is_upcoming') next.is_product_live = false;
      }
      return next;
    });
    if (error) setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setError('Tool name is required.');
      return;
    }
    const poc = String(form.poc_id).trim();
    const payload = {
      name,
      link: form.link.trim() || null,
      demo_link: form.demo_link.trim() || null,
      description: form.description.trim() || null,
      user_guide_url: form.user_guide_url.trim() || null,
      video_url: form.video_url.trim() || null,
      image_url: form.image_url || null,
      poc_id: poc ? Number(poc) : null,
      is_product_live: !!form.is_product_live && !form.is_upcoming,
      is_upcoming: !!form.is_upcoming,
    };
    if (payload.poc_id !== null && Number.isNaN(payload.poc_id)) {
      setError('POC ID must be a number.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave(payload);
    } catch (saveError) {
      setError(saveError.message || 'Unable to update this tool.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} className="tool-edit-modal" labelledBy="teTitle">
      <h2 id="teTitle">Edit tool</h2>
      <p className="lead">Update the tool configuration shown on the homepage.</p>
      {error ? (
        <div className="form-error show" role="alert" style={{ marginBottom: 14 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16.5v.5" />
          </svg>
          {error}
        </div>
      ) : null}
      <form onSubmit={submit} noValidate>
        <div className="tool-form">
          <Field label="Tool name *" value={form.name} onChange={set('name')} required />
          <Field label="POC ID" type="number" value={form.poc_id} onChange={set('poc_id')} />
          <Field label="App URL" value={form.link} onChange={set('link')} />
          <Field label="Demo link" value={form.demo_link} onChange={set('demo_link')} />
          <Field label="User guide URL" value={form.user_guide_url} onChange={set('user_guide_url')} />
          <Field label="Video URL" value={form.video_url} onChange={set('video_url')} />
          <div className="ff no-ic full">
            <textarea
              placeholder=" "
              value={form.description}
              onChange={(event) => set('description')(event.target.value)}
            />
            <label>Description</label>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={!!form.is_product_live}
              onChange={(event) => set('is_product_live')(event.target.checked)}
            />
            <span className="track"></span>Enabled
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={!!form.is_upcoming}
              onChange={(event) => set('is_upcoming')(event.target.checked)}
            />
            <span className="track"></span>Coming soon
          </label>
        </div>
        <div className="tool-form-actions">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className={`btn primary${busy ? ' loading' : ''}`} type="submit" disabled={busy}>
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}

const EMPTY_TOOL = {
  name: '',
  link: '',
  demo_link: '',
  video_url: '',
  user_guide_url: '',
  poc_id: '',
  description: '',
  is_product_live: false,
  is_upcoming: false,
};

function AddToolModal({ open, onClose, user, onAdded, toast }) {
  const [form, setForm] = useState(EMPTY_TOOL);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState({});

  const set = (key) => (value) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (value) {
        if (key === 'is_product_live') next.is_upcoming = false;
        if (key === 'is_upcoming') next.is_product_live = false;
      }
      return next;
    });
    if (invalid[key]) {
      setInvalid((current) => ({ ...current, [key]: false }));
    }
    if (error) setError('');
  };

  const selectImage = (event) => {
    const file = event.target.files?.[0] || null;
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : '');
    if (error) setError('');
  };

  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_TOOL);
    setImageFile(null);
    setImagePreview('');
    setSuccess('');
    setError('');
    setInvalid({});
  }, [open]);

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const submit = async (event) => {
    event.preventDefault();
    const name = String(form.name || '').trim();
    if (!name) {
      setInvalid({ name: true });
      return;
    }
    const poc = String(form.poc_id || '').trim();
    if (poc && Number.isNaN(Number(poc))) {
      setError('POC ID must be a number.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const imageUrl = imageFile ? await uploadToolImage(imageFile, user?.token) : null;
      const payload = {
        name,
        link: form.link.trim() || null,
        demo_link: form.demo_link.trim() || null,
        video_url: form.video_url.trim() || null,
        user_guide_url: form.user_guide_url.trim() || null,
        poc_id: poc ? Number(poc) : null,
        description: form.description.trim() || null,
        image_url: imageUrl,
        is_product_live: !!form.is_product_live && !form.is_upcoming,
        is_upcoming: !!form.is_upcoming,
      };
      const response = await apiFetch(`${API_BASE}/tools`, {
        method: 'POST',
        headers: { ...authHeaders(user?.token), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to add this tool.'));
      }
      setSuccess(`${name} has been added.`);
      toast?.(`Tool ${name} added`);
      await onAdded();
    } catch (submitError) {
      setError(submitError.message || 'Unable to add this tool.');
    } finally {
      setBusy(false);
    }
  };

  const previewIsVideo =
    imageFile?.type?.startsWith('video/') || isVideoMediaUrl(imageFile?.name);

  return (
    <Modal open={open} onClose={onClose} className="add-tool-modal" labelledBy="atTitle">
      {success ? (
        <div className="success show" role="status">
          <svg className="check-anim" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="32" />
            <path d="M20 33l8 8 16-17" />
          </svg>
          <h2>Tool added</h2>
          <p className="lead">{success}</p>
          <button className="btn" type="button" onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
        <>
          <h2 id="atTitle">Add new tool</h2>
          <p className="lead">Only the tool name is required. Leave the rest blank to store them as None.</p>
          {error ? (
            <div className="form-error show" role="alert" style={{ marginBottom: 14 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5M12 16.5v.5" />
              </svg>
              {error}
            </div>
          ) : null}
          <form onSubmit={submit} noValidate>
            <div className="tool-form">
              <Field label="Tool name *" value={form.name} onChange={set('name')} required invalid={invalid.name} />
              <Field label="POC ID" type="number" value={form.poc_id} onChange={set('poc_id')} />
              <Field label="App URL" value={form.link} onChange={set('link')} />
              <Field label="Demo link" value={form.demo_link} onChange={set('demo_link')} />
              <Field label="User guide URL" value={form.user_guide_url} onChange={set('user_guide_url')} />
              <Field label="Video URL" value={form.video_url} onChange={set('video_url')} />
              <div className="ff no-ic full">
                <textarea
                  placeholder=" "
                  value={form.description}
                  onChange={(event) => set('description')(event.target.value)}
                />
                <label>Description</label>
              </div>
              <label className="tool-image-field full">
                <span>Tool image, GIF or WebM (optional)</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.gif,.webm,video/webm"
                  onChange={selectImage}
                  disabled={busy}
                />
                {imagePreview ? (
                  previewIsVideo ? (
                    <video src={imagePreview} muted loop playsInline autoPlay />
                  ) : (
                    <img src={imagePreview} alt="Selected tool preview" />
                  )
                ) : null}
              </label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={form.is_product_live}
                  onChange={(event) => set('is_product_live')(event.target.checked)}
                />
                <span className="track"></span>Enabled
              </label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={form.is_upcoming}
                  onChange={(event) => set('is_upcoming')(event.target.checked)}
                />
                <span className="track"></span>Coming soon
              </label>
            </div>
            <div className="form-foot" style={{ marginTop: 20 }}>
              <button className="btn" type="button" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button
                className={`btn primary${busy ? ' loading' : ''}`}
                type="submit"
                disabled={busy}
                style={{ minHeight: 52, padding: '0 28px' }}
              >
                <span className="spinner" />
                <span className="btn-label">Save tool</span>
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}

const EMPTY_USER = {
  email: '',
  role: 'USER',
  first_name: '',
  last_name: '',
  ldap: '',
  google_email: '',
  level: '',
  team: '',
  programme_name: '',
  projectname: '',
  manager: '',
  lead: '',
};
const CREATABLE_ROLES = ['USER', 'ADMIN', 'MANAGER', 'LEAD', 'CO_LEAD', 'HR', 'TA', 'DEMO_USER'];
const EDITABLE_USER_FIELDS = [
  'first_name',
  'last_name',
  'level',
  'team',
  'programme_name',
  'projectname',
  'manager',
  'lead',
];

const editFormFromEntry = (entry) => {
  const raw = entry?.raw || {};
  return {
    email: raw.hs_email_id || entry?.email || '',
    role: entry?.rawRole || 'USER',
    ...Object.fromEntries(EDITABLE_USER_FIELDS.map((key) => [key, raw[key] || ''])),
  };
};

function AddUserModal({ open, onClose, user, onAdded, toast }) {
  const [form, setForm] = useState(EMPTY_USER);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState({});

  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (invalid[key]) {
      setInvalid((current) => ({ ...current, [key]: false }));
    }
    if (error) setError('');
  };

  const openModal = () => {
    setSuccess('');
    setError('');
    setInvalid({});
  };

  useEffect(() => {
    if (open) openModal();
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    const email = String(form.email || '').trim();
    if (!email) {
      setInvalid({ email: true });
      return;
    }

    const optional = (key) => String(form[key] || '').trim() || null;
    const payload = {
      email,
      role: form.role,
      first_name: optional('first_name'),
      last_name: optional('last_name'),
      ldap: optional('ldap'),
      google_email: optional('google_email'),
      level: optional('level'),
      team: optional('team'),
      programme_name: optional('programme_name'),
      projectname: optional('projectname'),
      manager: optional('manager'),
      lead: optional('lead'),
    };
    const row = {
      id: Date.now(),
      name: payload.first_name || email.split('@')[0],
      email,
      role: ROLE_LABEL[form.role] || form.role,
      rawRole: form.role,
      project: payload.projectname || payload.team || '—',
      level: payload.level || '—',
      status: 'Active',
      fromTeamsphere: false,
    };

    if (!user?.token) {
      onAdded(row);
      setForm(EMPTY_USER);
      setSuccess(`${email} has been added.`);
      toast(`User ${email} added`);
      return;
    }

    setBusy(true);
    try {
      const response = await apiFetch(`${API_BASE}/users`, {
        method: 'POST',
        headers: { ...authHeaders(user.token), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to add this user.'));
      }

      setForm(EMPTY_USER);
      setSuccess(`${email} has been added.`);
      toast(`User ${email} added`);
      await onAdded(row);
    } catch (submitError) {
      setError(submitError.message || 'Unable to add this user.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="add-user-modal"
      labelledBy="auTitle"
    >
      {success ? (
        <div className="success show" role="status">
          <svg className="check-anim" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="32" />
            <path d="M20 33l8 8 16-17" />
          </svg>
          <h2>User added</h2>
          <p className="lead">{success}</p>
          <button className="btn" type="button" onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
        <>
          <h2 id="auTitle">Add new user</h2>
          <p className="lead">
            Email and role are required. Other Teamsphere fields are optional and default to None. Users must reset their password at first sign-in.
          </p>
          {error ? (
            <div className="form-error show" role="alert" style={{ marginBottom: 14 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5M12 16.5v.5" />
              </svg>
              {error}
            </div>
          ) : null}
          <form onSubmit={submit} noValidate>
            <div className="user-form">
              <Field
                label="Email Address *"
                type="email"
                value={form.email}
                onChange={set('email')}
                required
                invalid={invalid.email}
              />
              <SelectField
                label="Role *"
                value={form.role}
                onChange={set('role')}
                options={CREATABLE_ROLES}
                required
              />
              <Field label="First name" value={form.first_name} onChange={set('first_name')} />
              <Field label="Last name" value={form.last_name} onChange={set('last_name')} />
              <Field label="LDAP" value={form.ldap} onChange={set('ldap')} />
              <Field label="Google email" type="email" value={form.google_email} onChange={set('google_email')} />
              <Field label="Level" value={form.level} onChange={set('level')} />
              <Field label="Team" value={form.team} onChange={set('team')} />
              <Field label="Programme name" value={form.programme_name} onChange={set('programme_name')} />
              <Field label="Project name" value={form.projectname} onChange={set('projectname')} />
              <Field label="Manager" value={form.manager} onChange={set('manager')} />
              <Field label="Lead" value={form.lead} onChange={set('lead')} />
            </div>
            <div className="form-foot" style={{ marginTop: 20 }}>
              <button className="btn" type="button" onClick={onClose}>
                Cancel
              </button>
              <button
                className={`btn primary${busy ? ' loading' : ''}`}
                type="submit"
                disabled={busy}
                style={{ minHeight: 52, padding: '0 28px' }}
              >
                <span className="spinner" />
                <span className="btn-label">Save user</span>
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}

function EditUserModal({ open, entry, user, onClose, onSaved }) {
  const [form, setForm] = useState(() => editFormFromEntry(entry));
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState({});

  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (invalid[key]) {
      setInvalid((current) => ({ ...current, [key]: false }));
    }
    if (error) setError('');
  };

  useEffect(() => {
    if (open && entry) {
      setForm(editFormFromEntry(entry));
      setSuccess('');
      setError('');
      setInvalid({});
    }
  }, [open, entry]);

  const submit = async (event) => {
    event.preventDefault();
    const email = String(form.email || '').trim();
    if (!email) {
      setInvalid({ email: true });
      return;
    }

    const optional = (key) => String(form[key] || '').trim() || null;
    const payload = {
      role: form.role,
      ...Object.fromEntries(EDITABLE_USER_FIELDS.map((key) => [key, optional(key)])),
    };

    setBusy(true);
    try {
      if (entry?.apiUser) {
        const response = await apiFetch(`${API_BASE}/users/${entry.id}`, {
          method: 'PATCH',
          headers: { ...authHeaders(user?.token), 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result?.success === false) {
          throw new Error(errText(result, 'Unable to update this user.'));
        }
      }
      setSuccess(`${email} has been updated.`);
      await onSaved({
        ...entry,
        name: `${payload.first_name || ''} ${payload.last_name || ''}`.trim() || email,
        email,
        role: ROLE_LABEL[form.role] || form.role,
        rawRole: form.role,
        project: payload.projectname || payload.team || '—',
        level: payload.level || '—',
        raw: { ...entry?.raw, ...payload, hs_email_id: email },
      });
    } catch (submitError) {
      setError(submitError.message || 'Unable to update this user.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} className="add-user-modal" labelledBy="euTitle">
      {success ? (
        <div className="success show" role="status">
          <svg className="check-anim" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="32" />
            <path d="M20 33l8 8 16-17" />
          </svg>
          <h2>User updated</h2>
          <p className="lead">{success}</p>
          <button className="btn" type="button" onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
        <>
          <h2 id="euTitle">Edit user</h2>
          <p className="lead">Update the details for {entry?.name || entry?.email}. Email cannot be changed after creation.</p>
          {error ? (
            <div className="form-error show" role="alert" style={{ marginBottom: 14 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5M12 16.5v.5" />
              </svg>
              {error}
            </div>
          ) : null}
          <form onSubmit={submit} noValidate>
            <div className="user-form">
              <Field
                label="Email Address (cannot be changed)"
                type="email"
                value={form.email}
                readOnly
              />
              <SelectField
                label="Role *"
                value={form.role}
                onChange={set('role')}
                options={CREATABLE_ROLES}
                required
              />
              <Field label="First name" value={form.first_name} onChange={set('first_name')} />
              <Field label="Last name" value={form.last_name} onChange={set('last_name')} />
              <Field label="Level" value={form.level} onChange={set('level')} />
              <Field label="Team" value={form.team} onChange={set('team')} />
              <Field label="Programme name" value={form.programme_name} onChange={set('programme_name')} />
              <Field label="Project name" value={form.projectname} onChange={set('projectname')} />
              <Field label="Manager" value={form.manager} onChange={set('manager')} />
              <Field label="Lead" value={form.lead} onChange={set('lead')} />
            </div>
            <div className="form-foot" style={{ marginTop: 20 }}>
              <button className="btn" type="button" onClick={onClose}>
                Cancel
              </button>
              <button
                className={`btn primary${busy ? ' loading' : ''}`}
                type="submit"
                disabled={busy}
                style={{ minHeight: 52, padding: '0 28px' }}
              >
                <span className="spinner" />
                <span className="btn-label">Save changes</span>
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}

export function ToolInfoPage({ user, toolId, onNavigate, toast }) {
  const [tool, setTool] = useState(() => findToolByIdOrName(TOOLS, toolId));
  const [config, setConfig] = useState({});
  const [editing, setEditing] = useState(false);

  const loadTool = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/tools`);
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to load tool.'));
      }
      const nextTools = setApiTools(result?.data?.tools || []);
      const found = findToolByIdOrName(nextTools, toolId);
      if (!found) {
        toast?.('Tool not found');
        onNavigate('admin');
        return;
      }
      setTool(found);
      setConfig(configsFromTools(nextTools)[found.id] || {});
    } catch (error) {
      toast?.(error.message || 'Unable to load tool.');
    }
  }, [toolId, onNavigate, toast]);

  useEffect(() => {
    loadTool();
  }, [loadTool]);

  const saveTool = async (payload) => {
    if (!tool?.apiId) throw new Error('Unable to update this tool.');
    const response = await apiFetch(`${API_BASE}/tools/${tool.apiId}`, {
      method: 'PUT',
      headers: { ...authHeaders(user?.token), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false) {
      throw new Error(errText(result, 'Unable to update this tool.'));
    }
    setEditing(false);
    toast?.(`${tool.name} updated`);
    await loadTool();
  };

  const deleteTool = async () => {
    if (!tool || !window.confirm(`Delete ${tool.name}?`)) return;
    if (!user?.token || !tool.apiId) {
      toast?.('Unable to delete this tool.');
      return;
    }
    try {
      const response = await apiFetch(`${API_BASE}/tools/${tool.apiId}`, {
        method: 'DELETE',
        headers: authHeaders(user.token),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to delete this tool.'));
      }
      toast?.(`${tool.name} deleted`);
      onNavigate('admin');
    } catch (error) {
      toast?.(error.message || 'Unable to delete this tool.');
    }
  };

  if (!tool) {
    return (
      <div className="admin-wrap">
        <div className="wrap">
          <button type="button" className="admin-back" onClick={() => onNavigate('admin')}>
            <Raw html={ICON_BACK} /> Back to admin
          </button>
          <div className="empty" style={{ marginTop: 18 }}>
            <b>Tool not found</b>
          </div>
        </div>
      </div>
    );
  }

  const features = tool.raw?.features || tool.features || [];
  const links = [
    { label: 'App URL', href: tool.url, icon: ICON_EXTERNAL },
    { label: 'User guide', href: config.manual, icon: ICON_GUIDE },
    { label: 'Demo link', href: config.demoLink, icon: ICON_DEMO },
    { label: 'Video URL', href: config.videoUrl, icon: ICON_DEMO },
  ].filter((link) => link.href && link.href !== '#');

  return (
    <div className="admin-wrap">
      <div className="wrap tool-info-page" style={{ '--accent': tool.accent }}>
        <button type="button" className="admin-back" onClick={() => onNavigate('admin')}>
          <Raw html={ICON_BACK} /> Back to admin
        </button>
        <div className="ti-hero">
          <div className="ti-big-icon">
            <Raw html={ICONS[tool.iconKey] || ICONS.hub} />
          </div>
          <div className="ti-hero-meta">
            <h2>{tool.name}</h2>
            <p>{tool.sub}</p>
          </div>
          <div className="ti-hero-actions">
            <button type="button" className="btn primary" onClick={() => setEditing(true)}>
              <Raw html={ICON_EDIT} /> Edit tool
            </button>
            <button
              type="button"
              className="btn"
              style={{ color: 'var(--danger)' }}
              onClick={deleteTool}
            >
              <Raw html={ICON_DELETE} /> Delete
            </button>
          </div>
        </div>
        <div className="ti-grid">
          <div className="ti-card full">
            <h3>Description</h3>
            <p style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.6, margin: 0 }}>
              {tool.desc || 'No description provided.'}
            </p>
          </div>
          {features.length ? (
            <div className="ti-card">
              <h3>Features</h3>
              <div className="ti-features">
                {features.map((feature, index) => (
                  <span key={`${feature}-${index}`}>{String(feature)}</span>
                ))}
              </div>
            </div>
          ) : null}
          <div className="ti-card">
            <h3>Status</h3>
            <div className="ti-status-row">
              {config.enabled ? (
                <span className="badge-sm ok">Enabled</span>
              ) : (
                <span className="badge-sm warn">Disabled</span>
              )}
              {tool.soon ? <span className="badge-sm muted">Coming soon</span> : null}
              <span style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 600 }}>
                Accent:{' '}
                <span
                  style={{
                    display: 'inline-block',
                    width: 16,
                    height: 16,
                    borderRadius: 6,
                    background: tool.accent,
                    verticalAlign: 'middle',
                    border: '2px solid var(--line)',
                  }}
                />
              </span>
            </div>
          </div>
          <div className="ti-card full">
            <h3>Links</h3>
            {links.length ? (
              links.map((link) => (
                <a
                  key={link.label}
                  className="ti-link"
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Raw html={link.icon} />
                  <span>{link.label}</span>
                </a>
              ))
            ) : (
              <p style={{ color: 'var(--muted)', fontSize: 14, fontWeight: 600 }}>
                No links configured yet.
              </p>
            )}
          </div>
        </div>
      </div>
      <ToolEditModal
        open={editing}
        tool={tool}
        onClose={() => setEditing(false)}
        onSave={saveTool}
      />
    </div>
  );
}

export function AdminView({ user, updatesCount = 0, onNavigate, toast }) {
  const [tab, setTab] = useState('overview');
  const [nonTeamsphereUsers, setNonTeamsphereUsers] = useState([]);
  const [nonTeamsphereTotal, setNonTeamsphereTotal] = useState(0);
  const [nonTeamspherePage, setNonTeamspherePage] = useState(1);
  const [nonTeamspherePaging, setNonTeamspherePaging] = useState({
    total: 0,
    page: 1,
    page_size: 20,
    total_pages: 1,
  });
  const [teamsphereUsers, setTeamsphereUsers] = useState([]);
  const [teamspherePage, setTeamspherePage] = useState(1);
  const [teamspherePaging, setTeamspherePaging] = useState({
    total: 0,
    page: 1,
    page_size: 20,
    total_pages: 1,
  });
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [bugList, setBugList] = useState([]);
  const [bugFilters, setBugFilters] = useState({
    search: '',
    tool: '',
    severity: '',
    status: '',
  });
  const [expandedBug, setExpandedBug] = useState(null);
  const [toolState, setToolState] = useState(() => ({
    tools: [...TOOLS],
    configs: configsFromTools(TOOLS),
  }));
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [addToolOpen, setAddToolOpen] = useState(false);
  const [editingTool, setEditingTool] = useState(null);
  const toastRef = useRef(toast);
  const nonTeamsphereRequestRef = useRef(0);
  const teamsphereRequestRef = useRef(0);
  toastRef.current = toast;

  const buildUserParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set('search', appliedSearch.slice(0, 255));
    if (roleFilter !== 'ALL') params.set('role', roleFilter);
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    return params;
  }, [appliedSearch, roleFilter, statusFilter]);

  const loadNonTeamsphereUsers = useCallback(
    async (quiet = false) => {
      if (!user?.token) {
        setNonTeamsphereUsers([]);
        setNonTeamsphereTotal(0);
        setUsersLoading(false);
        return;
      }
      const requestId = ++nonTeamsphereRequestRef.current;
      const params = buildUserParams();
      params.set('page', String(nonTeamspherePage));
      setUsersLoading(true);
      try {
        const response = await apiFetch(`${API_BASE}/users/non-teamsphere?${params}`, {
          headers: authHeaders(user.token),
        });
        const result = await response.json().catch(() => ({}));
        if (requestId !== nonTeamsphereRequestRef.current) return;
        if (!response.ok || result?.success === false) {
          throw new Error(errText(result, 'Unable to load users.'));
        }
        const paging = result?.data || {};
        const users = (paging.users || []).map(mapApiUser);
        const totalPages = Math.max(1, paging.total_pages || 1);
        setNonTeamsphereUsers(users);
        setNonTeamsphereTotal(paging.total ?? users.length);
        setNonTeamspherePaging({
          total: paging.total || 0,
          page: paging.page || 1,
          page_size: paging.page_size || 20,
          total_pages: totalPages,
        });
        setNonTeamspherePage((current) => Math.min(current, totalPages));
      } catch (error) {
        if (requestId !== nonTeamsphereRequestRef.current) return;
        setNonTeamsphereUsers([]);
        setNonTeamsphereTotal(0);
        if (!quiet) toastRef.current?.(error.message || 'Unable to load users.');
      } finally {
        if (requestId === nonTeamsphereRequestRef.current) setUsersLoading(false);
      }
    },
    [user?.token, nonTeamspherePage, buildUserParams]
  );

  const loadTeamsphereUsers = useCallback(
    async (quiet = false) => {
      if (!user?.token) {
        setTeamsphereUsers([]);
        setUsersLoading(false);
        return;
      }
      const requestId = ++teamsphereRequestRef.current;
      const params = buildUserParams();
      params.set('page', String(teamspherePage));
      setUsersLoading(true);
      try {
        const response = await apiFetch(`${API_BASE}/users/teamsphere?${params}`, {
          headers: authHeaders(user.token),
        });
        const result = await response.json().catch(() => ({}));
        if (requestId !== teamsphereRequestRef.current) return;
        if (!response.ok || result?.success === false) {
          throw new Error(errText(result, 'Unable to load users.'));
        }
        const paging = result?.data || {};
        const users = (paging.users || []).map(mapApiUser);
        const totalPages = Math.max(1, paging.total_pages || 1);
        setTeamsphereUsers(users);
        setTeamspherePaging({
          total: paging.total || 0,
          page: paging.page || 1,
          page_size: paging.page_size || 20,
          total_pages: totalPages,
        });
        setTeamspherePage((current) => Math.min(current, totalPages));
      } catch (error) {
        if (requestId !== teamsphereRequestRef.current) return;
        setTeamsphereUsers([]);
        if (!quiet) toastRef.current?.(error.message || 'Unable to load users.');
      } finally {
        if (requestId === teamsphereRequestRef.current) setUsersLoading(false);
      }
    },
    [user?.token, teamspherePage, buildUserParams]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setTeamspherePage(1);
      setNonTeamspherePage(1);
      setAppliedSearch(userSearch.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [userSearch]);

  const loadTools = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/tools`);
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to load tools.'));
      }
      const nextTools = setApiTools(result?.data?.tools || []);
      setToolState({ tools: nextTools, configs: configsFromTools(nextTools) });
    } catch (error) {
      setApiTools([]);
      setToolState({ tools: [], configs: {} });
      toastRef.current?.(error.message || 'Unable to load tools.');
    }
  }, []);

  const loadBugs = useCallback(async () => {
    try {
      const response = await apiFetch(`${API_BASE}/bugs`, {
        headers: authHeaders(user?.token),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to load bugs.'));
      }
      setBugList(Array.isArray(result?.data) ? result.data : []);
    } catch (error) {
      setBugList([]);
      toastRef.current?.(error.message || 'Unable to load bugs.');
    }
  }, [user?.token]);

  useEffect(() => {
    loadNonTeamsphereUsers();
  }, [loadNonTeamsphereUsers]);

  useEffect(() => {
    loadTeamsphereUsers();
  }, [loadTeamsphereUsers]);

  useEffect(() => {
    loadTools();
    loadBugs();
    window.addEventListener(BUGS_CHANGED_EVENT, loadBugs);
    return () => window.removeEventListener(BUGS_CHANGED_EVENT, loadBugs);
  }, [loadTools, loadBugs]);

  const allUsers = useMemo(
    () => [
      ...nonTeamsphereUsers.map((entry) => ({ ...entry, source: 'OTHER' })),
      ...teamsphereUsers.map((entry) => ({ ...entry, source: 'TEAMSPHERE' })),
    ],
    [nonTeamsphereUsers, teamsphereUsers]
  );

  const filteredOtherUsers = allUsers.filter((entry) => entry.source === 'OTHER');
  const filteredTeamsphereUsers = allUsers.filter((entry) => entry.source === 'TEAMSPHERE');

  const clearUserFilters = () => {
    setUserSearch('');
    setAppliedSearch('');
    setTeamspherePage(1);
    setNonTeamspherePage(1);
    setRoleFilter('ALL');
    setStatusFilter('ALL');
  };

  const hasUserFilters = !!userSearch || roleFilter !== 'ALL' || statusFilter !== 'ALL';

  const totalUsers = nonTeamsphereTotal + teamspherePaging.total;
  const activeUsers = allUsers.filter((entry) => entry.status === 'Active').length;
  const enabledTools = Object.values(toolState.configs).filter((config) => config.enabled).length;

  const setToolConfig = (id, patch) => {
    setToolState((current) => ({
      ...current,
      configs: {
        ...current.configs,
        [id]: { ...current.configs[id], ...patch },
      },
    }));
  };

  const toggleTool = async (id) => {
    const tool = toolState.tools.find((entry) => entry.id === id);
    const enabled = !toolState.configs[id]?.enabled;

    if (user?.token && tool?.apiId) {
      try {
        const response = await apiFetch(`${API_BASE}/tools/${tool.apiId}`, {
          method: 'PATCH',
          headers: {
            ...authHeaders(user.token),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(
            enabled
              ? { is_product_live: true, is_upcoming: false }
              : { is_product_live: false }
          ),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result?.success === false) {
          throw new Error(errText(result, 'Unable to update this tool.'));
        }
        await loadTools();
        toast?.(`${tool.name}${enabled ? ' enabled' : ' disabled'}`);
      } catch (error) {
        toast?.(error.message || 'Unable to update this tool.');
      }
      return;
    }

    setToolState((current) => ({
      ...current,
      configs: {
        ...current.configs,
        [id]: { ...current.configs[id], enabled },
      },
    }));
    toast?.(`${tool?.name || 'Tool'}${enabled ? ' enabled' : ' disabled'}`);
  };

  const deleteTool = async (id) => {
    const tool = toolState.tools.find((entry) => entry.id === id);
    if (!tool || !window.confirm(`Delete ${tool.name}?`)) return;

    if (user?.token && tool.apiId) {
      try {
        const response = await apiFetch(`${API_BASE}/tools/${tool.apiId}`, {
          method: 'DELETE',
          headers: authHeaders(user.token),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result?.success === false) {
          throw new Error(errText(result, 'Unable to delete this tool.'));
        }
        await loadTools();
      } catch (error) {
        toast?.(error.message || 'Unable to delete this tool.');
        return;
      }
    } else {
      setToolState((current) => {
        const configs = { ...current.configs };
        delete configs[id];
        return {
          tools: current.tools.filter((entry) => entry.id !== id),
          configs,
        };
      });
    }
    toast?.(`${tool.name} deleted`);
  };

  const saveTool = async (payload) => {
    const tool = editingTool;
    if (!tool) return;

    if (user?.token && tool.apiId) {
      const response = await apiFetch(`${API_BASE}/tools/${tool.apiId}`, {
        method: 'PUT',
        headers: {
          ...authHeaders(user.token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to update this tool.'));
      }
      await loadTools();
    } else {
      setToolState((current) => ({
        ...current,
        tools: current.tools.map((entry) => {
          if (entry.id !== tool.id) return entry;
          const enabled = !!payload.is_product_live;
          const upcoming = !!payload.is_upcoming;
          return {
            ...entry,
            name: payload.name,
            url: payload.link || '',
            manual: payload.user_guide_url || '',
            videoUrl: payload.video_url || '',
            demoLink: payload.demo_link || '',
            desc: payload.description || '',
            enabled,
            soon: upcoming,
            inactive: !enabled && !upcoming,
            sub: upcoming ? 'Coming soon' : enabled ? '' : 'Inactive',
            raw: { ...(entry.raw || {}), ...payload },
          };
        }),
        configs: {
          ...current.configs,
          [tool.id]: {
            ...current.configs[tool.id],
            enabled: !!payload.is_product_live,
            manual: payload.user_guide_url || '',
            videoUrl: payload.video_url || '',
            demoLink: payload.demo_link || '',
          },
        },
      }));
    }

    setEditingTool(null);
    toast?.(`${payload.name} updated`);
  };

  const filteredBugs = useMemo(() => {
    const query = bugFilters.search.trim().toLowerCase();
    return bugList.filter((bug) => {
      if (query && !`${bug.id} ${bug.title} ${bug.reporter}`.toLowerCase().includes(query)) {
        return false;
      }
      if (bugFilters.tool && bug.tool !== bugFilters.tool) return false;
      if (bugFilters.severity && bug.severity !== bugFilters.severity) return false;
      if (bugFilters.status && bug.status !== bugFilters.status) return false;
      return true;
    });
  }, [bugList, bugFilters]);

  const patchBug = async (id, patch, message) => {
    const bugId = String(id).replace(/^BUG-/, '');
    try {
      const response = await apiFetch(`${API_BASE}/bugs/${encodeURIComponent(bugId)}`, {
        method: 'PATCH',
        headers: {
          ...authHeaders(user?.token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patch),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to update bug.'));
      }
      await loadBugs();
      toast?.(message);
      return true;
    } catch (error) {
      toast?.(error.message || 'Unable to update bug.');
      return false;
    }
  };

  const cycleBugStatus = (bug) => {
    const statuses = ['open', 'progress', 'resolved'];
    const next = statuses[(statuses.indexOf(bug.status) + 1) % statuses.length];
    const label = next === 'open' ? 'Open' : next === 'progress' ? 'In progress' : 'Resolved';
    return patchBug(bug.id, { status: next }, `${bug.id}: ${label}`);
  };

  const updateBugField = (bug, key, value) =>
    patchBug(bug.id, { [key]: value }, `${bug.id} ${key}: ${value}`);

  const toggleBugDetails = (id) => {
    setExpandedBug((current) => (current === id ? null : id));
  };

  const toggleUserStatus = async (entry) => {
    if (!entry.apiUser || !user?.token) return;
    const nextStatus = entry.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const response = await apiFetch(`${API_BASE}/users/${entry.id}`, {
        method: 'PATCH',
        headers: { ...authHeaders(user.token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        throw new Error(errText(result, 'Unable to update user status.'));
      }
      const updateStatus = (current) =>
        current.map((item) =>
          item.id === entry.id
            ? { ...item, status: nextStatus, raw: { ...item.raw, status: nextStatus } }
            : item
        );
      if (entry.source === 'TEAMSPHERE') {
        setTeamsphereUsers(updateStatus);
      } else {
        setNonTeamsphereUsers(updateStatus);
      }
      toast?.(`${entry.name} marked ${nextStatus.toLowerCase()}`);
    } catch (error) {
      toast?.(error.message || 'Unable to update user status.');
    }
  };

  const removeUser = async (entry) => {
    if (!window.confirm(`Remove ${entry.name}?`)) return;
    if (entry.apiUser && user?.token) {
      try {
        const response = await apiFetch(`${API_BASE}/users/${entry.id}`, {
          method: 'DELETE',
          headers: authHeaders(user.token),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result?.success === false) {
          throw new Error(errText(result, 'Unable to remove this user.'));
        }
        await loadNonTeamsphereUsers();
        await loadTeamsphereUsers();
      } catch (error) {
        toast?.(error.message || 'Unable to remove this user.');
        return;
      }
    } else {
      setNonTeamsphereUsers((current) => current.filter((item) => item.id !== entry.id));
      setTeamsphereUsers((current) => current.filter((item) => item.id !== entry.id));
    }
    toast?.('User removed');
  };

  const addLocalUser = async (row) => {
    if (!user?.token) {
      setNonTeamsphereUsers((current) => [...current, row]);
      return;
    }
    await loadNonTeamsphereUsers();
  };

  const saveEditedUser = (updated) => {
    setNonTeamsphereUsers((current) =>
      current.map((item) =>
        item.id === updated.id ? { ...item, ...updated, source: 'OTHER' } : item
      )
    );
    toast?.('User updated');
  };

  const renderUserRows = (list, emptyText, showActions = true) => {
    const colSpan = showActions ? 8 : 7;
    if (usersLoading) {
      return (
        <tr>
          <td colSpan={colSpan}>Loading users…</td>
        </tr>
      );
    }
    if (!list.length) {
      return (
        <tr>
          <td colSpan={colSpan}>{emptyText}</td>
        </tr>
      );
    }
    return list.map((entry) => (
      <tr key={entry.id} className={entry.status === 'Inactive' ? 'row-inactive' : undefined}>
        <td style={{ fontWeight: 700 }}>{entry.name}</td>
        <td>{entry.ldap}</td>
        <td>{entry.email}</td>
        <td>{entry.role}</td>
        <td>{entry.project}</td>
        <td>{entry.level}</td>
        <td>
          <div className="status-toggle">
            <button
              type="button"
              className={`toggle ${entry.status === 'Active' ? 'on' : 'off'}`}
              aria-label="Toggle active"
              onClick={() => toggleUserStatus(entry)}
            />
            <span
              className="status-label"
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: entry.status === 'Active' ? 'var(--ok)' : 'var(--muted)',
              }}
            >
              {entry.status}
            </span>
          </div>
        </td>
        {showActions ? (
          <td>
            <div className="a-actions">
              {entry.source === 'TEAMSPHERE' ? (
                <span className="act-tip" data-tooltip="Teamsphere users cannot be edited">
                  <button
                    type="button"
                    className="act-icon"
                    disabled
                    aria-label={`${entry.name} cannot be edited`}
                  >
                    <Raw html={ICON_EDIT} />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="act-icon"
                  onClick={() => setEditingUser(entry)}
                  title="Edit"
                  aria-label={`Edit ${entry.name}`}
                >
                  <Raw html={ICON_EDIT} />
                </button>
              )}
              {entry.source !== 'TEAMSPHERE' && entry.rawRole !== 'SUPER_ADMIN' ? (
                <button
                  type="button"
                  className="act-icon danger"
                  onClick={() => removeUser(entry)}
                  title="Remove"
                  aria-label={`Remove ${entry.name}`}
                >
                  <Raw html={ICON_DELETE} />
                </button>
              ) : null}
            </div>
          </td>
        ) : null}
      </tr>
    ));
  };

  const toolName = (tool) => tool.name;

  return (
    <div className="admin-wrap">
      <div className="wrap">
        <div style={{ marginBottom: 22 }}>
          <p className="crumb">
            <a href="#top">Home</a> / Admin
          </p>
          <h1 className="admin-title">Admin panel</h1>
        </div>
        <nav className="admin-nav" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'overview'}
            onClick={() => setTab('overview')}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tools'}
            onClick={() => setTab('tools')}
          >
            Tools<span className="cnt">{toolState.tools.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'users'}
            onClick={() => setTab('users')}
          >
            Users<span className="cnt">{totalUsers}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bugs'}
            onClick={() => setTab('bugs')}
          >
            Bugs<span className="cnt">{bugList.length}</span>
          </button>
        </nav>

        <div className="a-panel" hidden={tab !== 'overview'}>
          <div className="stat-row">
            <div className="stat">
              <b>{totalUsers}</b>
              <span>Total users</span>
            </div>
            <div className="stat">
              <b>{activeUsers}</b>
              <span>Active users</span>
            </div>
            <div className="stat">
              <b>{enabledTools}</b>
              <span>Tools enabled</span>
            </div>
            <div className="stat">
              <b>{updatesCount}</b>
              <span>Published updates</span>
            </div>
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 14 }}>Your tools</h3>
          <div className="card-grid">
            {toolState.tools.map((tool) => {
              const config = toolState.configs[tool.id] || { enabled: false };
              return (
                <div className="a-card" key={tool.id} style={{ '--accent': tool.accent }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                    <span
                      className="tc-mini"
                      style={{ width: 48, height: 48, borderRadius: 16 }}
                    >
                      <Raw html={ICONS[tool.iconKey] || ICONS.hub} />
                    </span>
                    <div>
                      <h3>{tool.name}</h3>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>
                        {tool.sub}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`toggle ${config.enabled ? 'on' : 'off'}`}
                      onClick={() => toggleTool(tool.id)}
                      style={{ marginLeft: 'auto' }}
                      aria-label={`${config.enabled ? 'Disable' : 'Enable'} ${toolName(tool)}`}
                    />
                  </div>
                  <p style={{ fontSize: 14, color: 'var(--muted)', margin: '6px 0 12px' }}>
                    {tool.desc}
                  </p>
                  <div className="a-actions">
                    <button
                      type="button"
                      className="act-icon"
                      onClick={() => onNavigate(`admin/tool-info:${tool.id}`)}
                      title="View"
                      aria-label={`View ${tool.name}`}
                    >
                      <Raw html={ICON_VIEW} />
                    </button>
                    <button
                      type="button"
                      className="act-icon"
                      onClick={() => setEditingTool(tool)}
                      title="Edit"
                      aria-label={`Edit ${tool.name}`}
                    >
                      <Raw html={ICON_EDIT} />
                    </button>
                    {!tool.soon ? (
                      <button
                        type="button"
                        className="act-icon danger"
                        onClick={() => deleteTool(tool.id)}
                        title="Delete"
                        aria-label={`Delete ${tool.name}`}
                      >
                        <Raw html={ICON_DELETE} />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="a-panel" hidden={tab !== 'tools'}>
          <div className="a-head">
            <h2>Tools</h2>
            <button
              type="button"
              className="btn primary"
              onClick={() => setAddToolOpen(true)}
            >
              <Raw html={SPARK} />
              Add new tool
            </button>
          </div>
          <div className="table-scroll">
          <table className="a-table">
            <thead>
              <tr>
                <th>Tool</th>
                <th>Enabled</th>
                <th>User guide URL</th>
                <th>Video URL</th>
                <th>Demo link</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {toolState.tools.map((tool) => {
                const config = toolState.configs[tool.id] || {};
                return (
                  <tr key={tool.id}>
                    <td style={{ fontWeight: 700 }}>{tool.name}</td>
                    <td>
                      <button
                        type="button"
                        className={`toggle ${config.enabled ? 'on' : 'off'}`}
                        onClick={() => toggleTool(tool.id)}
                        aria-label={`${config.enabled ? 'Disable' : 'Enable'} ${tool.name}`}
                      />
                    </td>
                    <td>
                      <div className="url-row">
                        <input
                          value={config.manual || ''}
                          onChange={(event) =>
                            setToolConfig(tool.id, { manual: event.target.value })
                          }
                          placeholder="Paste URL"
                        />
                      </div>
                    </td>
                    <td>
                      <div className="url-row">
                        <input
                          value={config.videoUrl || ''}
                          onChange={(event) =>
                            setToolConfig(tool.id, { videoUrl: event.target.value })
                          }
                          placeholder="Paste URL"
                        />
                      </div>
                    </td>
                    <td>
                      <div className="url-row">
                        <input
                          value={config.demoLink || ''}
                          onChange={(event) =>
                            setToolConfig(tool.id, { demoLink: event.target.value })
                          }
                          placeholder="Paste URL"
                        />
                      </div>
                    </td>
                    <td>
                      <div className="a-actions">
                        <button
                          type="button"
                          className="act-icon"
                          onClick={() => onNavigate(`admin/tool-info:${tool.id}`)}
                          title="View"
                          aria-label={`View ${tool.name}`}
                        >
                          <Raw html={ICON_VIEW} />
                        </button>
                        <button
                          type="button"
                          className="act-icon"
                          onClick={() => setEditingTool(tool)}
                          title="Edit"
                          aria-label={`Edit ${tool.name}`}
                        >
                          <Raw html={ICON_EDIT} />
                        </button>
                        <button
                          type="button"
                          className="act-icon danger"
                          onClick={() => deleteTool(tool.id)}
                          title="Delete"
                          aria-label={`Delete ${tool.name}`}
                        >
                          <Raw html={ICON_DELETE} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>

        <div className="a-panel" hidden={tab !== 'users'}>
          <div className="a-head">
            <h2>Users</h2>
            <button
              type="button"
              className="btn primary"
              onClick={() => setAddUserOpen(true)}
            >
              <Raw html={SPARK} />
              Add new user
            </button>
          </div>
          <div className="a-user-filters">
            <div className="search a-user-search">
              <svg
                className="icon s-ic"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <label className="sr" htmlFor="userSearch">
                Search users
              </label>
              <input
                id="userSearch"
                type="search"
                placeholder="Search"
                autoComplete="off"
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
              />
            </div>
            <select
              className="a-user-select"
              value={roleFilter}
              onChange={(event) => {
                setTeamspherePage(1);
                setNonTeamspherePage(1);
                setRoleFilter(event.target.value);
              }}
              aria-label="Filter by role"
            >
              <option value="ALL">All roles</option>
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABEL[role] || role}
                </option>
              ))}
            </select>
            <select
              className="a-user-select"
              value={statusFilter}
              onChange={(event) => {
                setTeamspherePage(1);
                setNonTeamspherePage(1);
                setStatusFilter(event.target.value);
              }}
              aria-label="Filter by member status"
            >
              <option value="ALL">All members</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            {hasUserFilters ? (
              <button type="button" className="btn sm" onClick={clearUserFilters}>
                Clear
              </button>
            ) : null}
          </div>
          <p className="a-user-count">
            Showing <b>{allUsers.length}</b> of <b>{totalUsers}</b> users
          </p>
          <section className="a-user-section">
            <div className="a-subhead">
              <h3>Users not from Teamsphere</h3>
              <span className="badge-sm muted">{nonTeamsphereTotal}</span>
            </div>
            <div className="table-scroll">
            <table className="a-table a-user-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>LDAP</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Project</th>
                  <th>Level</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {renderUserRows(filteredOtherUsers, 'No users match your search or filters.')}
              </tbody>
            </table>
            </div>
            <div className="a-pagination">
              <span>
                Page {nonTeamspherePaging.page} of {nonTeamspherePaging.total_pages} ·{' '}
                {nonTeamspherePaging.page_size} users per page
              </span>
              <div className="a-pagination-actions">
                <button
                  type="button"
                  className="btn sm"
                  disabled={usersLoading || nonTeamspherePaging.page <= 1}
                  onClick={() =>
                    setNonTeamspherePage((current) => Math.max(1, current - 1))
                  }
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn sm"
                  disabled={
                    usersLoading ||
                    nonTeamspherePaging.page >= nonTeamspherePaging.total_pages
                  }
                  onClick={() =>
                    setNonTeamspherePage((current) =>
                      Math.min(nonTeamspherePaging.total_pages, current + 1)
                    )
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </section>

          <section className="a-user-section">
            <div className="a-subhead">
              <h3>Users from Teamsphere</h3>
              <span className="badge-sm muted">{teamspherePaging.total}</span>
            </div>
            <div className="table-scroll">
            <table className="a-table a-user-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>LDAP</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Project</th>
                  <th>Level</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {renderUserRows(filteredTeamsphereUsers, 'No users match your search or filters.')}
              </tbody>
            </table>
            </div>
            <div className="a-pagination">
              <span>
                Page {teamspherePaging.page} of {teamspherePaging.total_pages} ·{' '}
                {teamspherePaging.page_size} users per page
              </span>
              <div className="a-pagination-actions">
                <button
                  type="button"
                  className="btn sm"
                  disabled={usersLoading || teamspherePaging.page <= 1}
                  onClick={() => setTeamspherePage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn sm"
                  disabled={
                    usersLoading || teamspherePaging.page >= teamspherePaging.total_pages
                  }
                  onClick={() =>
                    setTeamspherePage((current) =>
                      Math.min(teamspherePaging.total_pages, current + 1)
                    )
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        </div>

        <div className="a-panel" hidden={tab !== 'bugs'}>
          <div className="a-head">
            <h2>Bugs</h2>
          </div>
          <div className="admin-bar">
            <div className="admin-search">
              <svg
                className="s-ic"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                id="bugSearch"
                type="search"
                placeholder="Search bugs..."
                value={bugFilters.search}
                onChange={(event) =>
                  setBugFilters((current) => ({ ...current, search: event.target.value }))
                }
              />
            </div>
            <select
              className="admin-filter"
              aria-label="Filter by tool"
              value={bugFilters.tool}
              onChange={(event) =>
                setBugFilters((current) => ({ ...current, tool: event.target.value }))
              }
            >
              <option value="">All tools</option>
              {[
                { id: 'Hub', name: 'Hub' },
                ...toolState.tools.map((tool) => ({ id: tool.name, name: tool.name })),
              ].map((tool) => (
                <option key={tool.id} value={tool.id}>
                  {tool.name}
                </option>
              ))}
            </select>
            <select
              className="admin-filter"
              aria-label="Filter by severity"
              value={bugFilters.severity}
              onChange={(event) =>
                setBugFilters((current) => ({ ...current, severity: event.target.value }))
              }
            >
              <option value="">All severities</option>
              <option value="Blocker">Blocker</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              className="admin-filter"
              aria-label="Filter by status"
              value={bugFilters.status}
              onChange={(event) =>
                setBugFilters((current) => ({ ...current, status: event.target.value }))
              }
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="progress">In progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
          <div id="bugsListAdmin">
            {filteredBugs.length ? (
              filteredBugs.map((bug) => (
                <React.Fragment key={bug.id}>
                  <div className="bug-row" data-bug-id={bug.id}>
                    <span className="bug-id">{bug.id}</span>
                    <div className="bug-info">
                      <h4>{bug.title}</h4>
                      <p>
                        {bug.tool} &middot; {bug.reporter} &middot;{' '}
                        {formatBugDate(bug.date)}
                      </p>
                    </div>
                    <span className={`sev-badge ${bug.severity.toLowerCase()}`}>
                      {bug.severity}
                    </span>
                    <button
                      type="button"
                      className={`bug-status ${bug.status}`}
                      onClick={() => cycleBugStatus(bug)}
                    >
                      {bug.status === 'open'
                        ? 'Open'
                        : bug.status === 'progress'
                          ? 'In progress'
                          : 'Resolved'}
                    </button>
                    <button
                      type="button"
                      className="act-icon"
                      onClick={() => toggleBugDetails(bug.id)}
                      title="Expand details"
                      aria-label={`Expand details for ${bug.id}`}
                    >
                      <Raw html={ICON_CHEVRON} />
                    </button>
                  </div>
                  <div
                    className="bug-detail"
                    id={`bd-${bug.id}`}
                    hidden={expandedBug !== bug.id}
                  >
                    <div className="bd-row">
                      <span className="bd-label">Description</span>
                      <span>{bug.desc}</span>
                    </div>
                    <div className="bd-row">
                      <span className="bd-label">Reporter</span>
                      <span>{bug.reporter}</span>
                    </div>
                    <div className="bd-row">
                      <span className="bd-label">Tool</span>
                      <span>{bug.tool}</span>
                    </div>
                    <div className="bd-row">
                      <span className="bd-label">Reported</span>
                      <span>{formatBugDate(bug.date)}</span>
                    </div>
                    <div className="bd-actions">
                      <label htmlFor={`bug-sev-${bug.id}`}>Severity</label>
                      <select
                        id={`bug-sev-${bug.id}`}
                        value={bug.severity}
                        onChange={(event) =>
                          updateBugField(bug, 'severity', event.target.value)
                        }
                      >
                        <option value="Blocker">Blocker</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                      <label htmlFor={`bug-status-${bug.id}`}>Status</label>
                      <select
                        id={`bug-status-${bug.id}`}
                        value={bug.status}
                        onChange={(event) =>
                          updateBugField(bug, 'status', event.target.value)
                        }
                      >
                        <option value="open">Open</option>
                        <option value="progress">In progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                  </div>
                </React.Fragment>
              ))
            ) : (
              <div
                className="empty"
                style={{ textAlign: 'center', padding: 40, color: 'var(--muted)' }}
              >
                <Raw html={ICON_BUG_EMPTY} />
                <b>No bugs match your filters</b>
                <br />
                Try adjusting your filters.
              </div>
            )}
          </div>
        </div>
      </div>

      <AddUserModal
        open={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        user={user}
        onAdded={addLocalUser}
        toast={toast}
      />
      <EditUserModal
        open={!!editingUser}
        entry={editingUser}
        user={user}
        onClose={() => setEditingUser(null)}
        onSaved={saveEditedUser}
      />
      <AddToolModal
        open={addToolOpen}
        onClose={() => setAddToolOpen(false)}
        user={user}
        onAdded={loadTools}
        toast={toast}
      />
      <ToolEditModal
        open={!!editingTool}
        tool={editingTool}
        onClose={() => setEditingTool(null)}
        onSave={saveTool}
      />
    </div>
  );
}
