import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ShieldCheck, UserCog } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../api/adminApi';
import { getApiError } from '../api/http';
import { Button, Card, Field, Input, PageHeading } from '../components/ui';

const roles = ['ADMIN', 'EVENT_MANAGER', 'CUSTOMER', 'SUPPORT'] as const;
export default function AdminPanel() {
  const [userId, setUserId] = useState('');
  const [roleName, setRoleName] = useState<(typeof roles)[number]>('CUSTOMER');
  const mutation = useMutation({
    mutationFn: adminApi.assignRole,
    onSuccess: (result) => { toast.success(`${result.roleName} assigned to ${result.userId}.`); setUserId(''); },
    onError: (error) => toast.error(getApiError(error, 'Role assignment failed.')),
  });
  return <div className="space-y-6"><PageHeading eyebrow="ACCESS CONTROL" title="Administration" description="Assign predefined roles. Permissions are resolved by the backend on every authenticated request." />
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"><Card><div className="mb-5 flex items-center gap-3"><div className="feature-icon"><UserCog /></div><div><h2 className="section-title">Assign a role</h2><p className="section-subtitle">The user must already exist in the system.</p></div></div><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ userId: userId.trim(), roleName }); }}><Field label="User MongoDB ID"><Input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="24-character user ObjectId" minLength={24} maxLength={24} required /></Field><Field label="Role"><select className="input" value={roleName} onChange={(e) => setRoleName(e.target.value as (typeof roles)[number])}>{roles.map((role) => <option key={role} value={role}>{role.replace('_', ' ')}</option>)}</select></Field><Button type="submit" loading={mutation.isPending} className="w-full justify-center sm:w-auto">Assign role</Button></form></Card>
      <Card><div className="mb-4 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand-600" /><h2 className="section-title">Role boundaries</h2></div><div className="space-y-3">{roles.map((role) => <div key={role} className="role-row"><div><p className="text-sm font-semibold text-ink-900">{role.replace('_', ' ')}</p><p className="text-xs text-slate-500">{role === 'ADMIN' ? 'Full platform administration' : role === 'EVENT_MANAGER' ? 'Events, seats and inventory oversight' : role === 'CUSTOMER' ? 'Browse, hold and pay for own seats' : 'Reservation support and release access'}</p></div><span className="role-dot" /></div>)}</div><p className="mt-4 text-xs leading-5 text-slate-500">Never assign ADMIN to a user unless the access has been approved. Role assignment is audited by the backend application logs.</p></Card>
    </div>
  </div>;
}
