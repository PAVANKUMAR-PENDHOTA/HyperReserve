import { Link, Outlet } from 'react-router-dom';
import { ShieldCheck, Zap } from 'lucide-react';

export default function RequireLoginLayout() {
  return <div className="auth-layout"><div className="auth-aside"><Link to="/login" className="flex items-center gap-3"><div className="brand-mark"><ShieldCheck className="h-5 w-5" /></div><span className="text-lg font-bold tracking-tight text-white">HyperReserve</span></Link><div className="auth-aside-copy"><div className="auth-icon"><Zap /></div><p className="eyebrow text-indigo-200">FLASH-SALE INVENTORY</p><h1>Every seat.<br />Accounted for.</h1><p>Real-time availability, secure holds and a checkout flow built to keep inventory honest under pressure.</p></div><div className="text-xs text-slate-400">Enterprise reservation platform</div></div><div className="auth-main"><Outlet /></div></div>;
}
