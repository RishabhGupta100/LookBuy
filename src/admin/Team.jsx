import { Copy, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, LoadError, Sheet, useToast } from '../components/ui.jsx';
import { api, patch, post, remove } from '../lib/api.js';
import { timeAgo } from '../lib/dates.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useForm } from '../pages/Auth.jsx';
import { Status, useAdmin } from './shared.jsx';

function TemporaryPassword({ email, password }) {
  const toast = useToast();
  const copy = () => navigator.clipboard.writeText(password).then(() => toast('Password copied'), () => toast('Copy did not work. Select the text instead', 'bad'));
  return (
    <div className="stack">
      <p>Give this temporary password to {email} privately. It is shown only once, and they choose their own when they sign in.</p>
      <div className="secret"><code>{password}</code><Button variant="plain" onClick={copy}><Copy size={16} /> Copy</Button></div>
    </div>
  );
}

const RoleField = ({ roles, ...props }) => (
  <Field label="Role" as="select" help={roles.find((role) => role.id === props.value)?.description} {...props}>
    {roles.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
  </Field>
);

function AddMember({ roles, onClose, onAdded }) {
  const [result, setResult] = useState(null);
  const { bind, busy, onSubmit, general } = useForm({ name: '', email: '', role: 'support' }, async (form) => {
    setResult(await post('/admin/team', form));
    onAdded();
  });
  return (
    <Sheet title={result ? `${result.member.name} was added` : 'Add a team member'} onClose={onClose}>
      {result ? <TemporaryPassword email={result.member.email} password={result.temporaryPassword} /> : (
        <form className="stack" onSubmit={onSubmit}>
          <Field label="Name" required maxLength={80} autoComplete="off" {...bind('name')} />
          <Field label="Email" type="email" required autoComplete="off" {...bind('email')} />
          <RoleField roles={roles} {...bind('role')} />
          {general}
          <div><Button type="submit" busy={busy}>Add member</Button></div>
        </form>
      )}
    </Sheet>
  );
}

function EditMember({ member, roles, onClose, onSaved }) {
  const [role, setRole] = useState(member.role);
  const [password, setPassword] = useState('');
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState('');
  const toast = useToast();
  const path = `/admin/team/${member.id}`;
  const run = async (name, request, message, after) => {
    setBusy(name);
    try {
      const data = await request();
      if (message) toast(message);
      onSaved();
      after?.(data);
    } catch (error) {
      toast(error.message, 'bad');
    }
    setBusy('');
  };
  const suspended = member.status === 'suspended';
  return (
    <Sheet title={member.name} onClose={onClose}>
      {(close) => password ? <TemporaryPassword email={member.email} password={password} /> : removing ? (
        <div className="stack">
          <p>{member.name} loses admin access at once. Their past actions stay in the audit log.</p>
          <div className="row wrap"><Button variant="danger" busy={busy === 'remove'} onClick={() => run('remove', () => remove(path), 'Team member removed', close)}>Remove from team</Button><Button variant="plain" onClick={() => setRemoving(false)}>Cancel</Button></div>
        </div>
      ) : (
        <div className="stack">
          <p className="muted">{member.email}</p>
          <RoleField roles={roles} value={role} onChange={setRole} />
          <div className="row wrap">
            <Button busy={busy === 'role'} disabled={role === member.role || Boolean(busy)} onClick={() => run('role', () => patch(path, { role }), 'Role changed', close)}>Save role</Button>
            <Button variant="plain" busy={busy === 'status'} disabled={Boolean(busy)} onClick={() => run('status', () => patch(path, { status: suspended ? 'active' : 'suspended' }), suspended ? 'Access restored' : 'Access suspended', close)}>{suspended ? 'Restore access' : 'Suspend access'}</Button>
            <Button variant="plain" busy={busy === 'password'} disabled={Boolean(busy)} onClick={() => run('password', () => post(`${path}/reset-password`), '', (data) => setPassword(data.temporaryPassword))}>Reset password</Button>
            <Button variant="quiet" onClick={() => setRemoving(true)}>Remove</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export default function Team() {
  useTitle('Team');
  const { admin } = useAdmin();
  const { data, error, reload } = useLoad(() => api('/admin/team'));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <div className="skeleton" style={{ height: 320 }} aria-busy="true" />;
  return (
    <>
      <div className="page-head"><h1>Team</h1><Button onClick={() => setAdding(true)}><Plus size={18} /> Add member</Button></div>
      <div className="panel table-wrap">
        <table className="table">
          <thead><tr><th>Member</th><th>Role</th><th>Last sign-in</th><th>Status</th></tr></thead>
          <tbody>
            {data.team.map((member) => (
              <tr key={member.id}>
                <td data-label="Member">{member.id === admin.id ? <strong>{member.name} (you)</strong> : <button type="button" className="cell-link" onClick={() => setEditing(member)}>{member.name}</button>}<span className="muted small">{member.email}</span></td>
                <td data-label="Role">{member.roleLabel}</td>
                <td data-label="Last sign-in">{timeAgo(member.lastLoginAt)}</td>
                <td data-label="Status">{member.mustChangePassword && member.status === 'active' ? <span className="tag">Password not set</span> : <Status status={member.status} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 style={{ margin: '40px 0 16px' }}>What each role can do</h2>
      <dl className="roles">{data.roles.map((role) => <div key={role.id}><dt>{role.label}</dt><dd className="muted">{role.description}</dd></div>)}</dl>
      {adding && <AddMember roles={data.roles} onClose={() => setAdding(false)} onAdded={reload} />}
      {editing && <EditMember member={editing} roles={data.roles} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}
