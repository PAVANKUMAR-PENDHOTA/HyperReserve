import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../api/authApi';
import { getApiError } from '../api/http';
import { useAuthStore } from '../stores/authStore';
import { Button, Field, Input } from '../components/ui';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const setSession = useAuthStore((state) => state.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: ({ user, token }) => { setSession(user, token); toast.success(`Welcome back, ${user.name.split(' ')[0]}`); navigate((location.state as { from?: string } | null)?.from || '/dashboard', { replace: true }); },
    onError: (error) => toast.error(getApiError(error, 'Login failed. Check your details.')),
  });
  return <div className="auth-card-wrap"><div className="auth-card"><div className="mb-8"><p className="eyebrow">WELCOME BACK</p><h2>Sign in to your workspace</h2><p className="mt-2 text-sm text-slate-500">Use your HyperReserve account to continue.</p></div>
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ email: email.trim(), password }); }}>
      <Field label="Email address"><div className="input-icon-wrap"><Mail className="input-icon" /><Input type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} /></div></Field>
      <Field label="Password"><div className="input-icon-wrap"><LockKeyhole className="input-icon" /><Input type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required maxLength={128} /><button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff /> : <Eye />}</button></div></Field>
      <Button className="w-full justify-center" type="submit" loading={mutation.isPending}>Sign in <ArrowRight className="h-4 w-4" /></Button>
    </form>
    <p className="mt-6 text-center text-sm text-slate-500">New to HyperReserve? <Link className="font-semibold text-brand-600 hover:text-brand-700" to="/register">Create an account</Link></p>
  </div><p className="mt-6 text-center text-xs text-slate-400">Your access is governed by your assigned workspace permissions.</p></div>;
}

export function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const setSession = useAuthStore((state) => state.setSession);
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: ({ user, token }) => { setSession(user, token); toast.success('Your customer account is ready.'); navigate('/events', { replace: true }); },
    onError: (error) => toast.error(getApiError(error, 'Could not create your account.')),
  });
  return <div className="auth-card-wrap"><div className="auth-card"><div className="mb-8"><p className="eyebrow">GET STARTED</p><h2>Create your account</h2><p className="mt-2 text-sm text-slate-500">Registration creates a CUSTOMER account. Elevated roles are assigned by an administrator.</p></div>
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ name: name.trim(), email: email.trim(), password }); }}>
      <Field label="Full name"><div className="input-icon-wrap"><UserRound className="input-icon" /><Input autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={100} /></div></Field>
      <Field label="Email address"><div className="input-icon-wrap"><Mail className="input-icon" /><Input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} /></div></Field>
      <Field label="Password" hint="Use at least 12 characters."><div className="input-icon-wrap"><LockKeyhole className="input-icon" /><Input type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Create a strong password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={12} maxLength={128} /><button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff /> : <Eye />}</button></div></Field>
      <Button className="w-full justify-center" type="submit" loading={mutation.isPending}>Create account <ArrowRight className="h-4 w-4" /></Button>
    </form>
    <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <Link className="font-semibold text-brand-600" to="/login">Sign in</Link></p>
  </div></div>;
}
