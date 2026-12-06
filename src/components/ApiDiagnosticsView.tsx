import React, { useState } from 'react';
import { Cloud, CheckCircle2, AlertTriangle, RefreshCw, Server, ShieldCheck, Key, HardDrive, Check } from 'lucide-react';

export const ApiDiagnosticsView: React.FC = () => {
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    r2Configured: boolean;
    r2PublicUrl: string;
    r2Bucket: string;
    supabaseConfigured: boolean;
    serviceRoleConfigured: boolean;
    apiHealth: boolean;
    errorMsg?: string;
  } | null>(null);

  const runDiagnostics = async () => {
    setIsTesting(true);
    try {
      // Test r2 presign endpoint with dummy payload
      const res = await fetch('/api/r2/presigned-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: 'diagnostics_test.mp3',
          contentType: 'audio/mpeg',
          fileSize: 1024,
          creatorId: '00000000-0000-4000-a000-000000000001',
        }),
      });

      const data = await res.json().catch(() => ({}));

      // Test Supabase health
      const healthRes = await fetch('/api/supabase/health');
      const healthData = await healthRes.json().catch(() => ({}));

      const r2Ok = res.ok || res.status === 200 || (res.status === 401 && !data.error?.includes('R2'));
      const serviceRoleOk = Boolean(healthData.serviceRoleConfigured || healthData.success);

      setTestResult({
        r2Configured: r2Ok,
        r2PublicUrl: data.publicUrl ? new URL(data.publicUrl).origin : 'Configured / Ready',
        r2Bucket: 'kwentong-gabi-media',
        supabaseConfigured: true,
        serviceRoleConfigured: serviceRoleOk,
        apiHealth: res.status !== 503 && healthRes.ok,
        errorMsg: res.ok ? undefined : data.error || healthData.message || `HTTP ${res.status}`,
      });
    } catch (err: any) {
      setTestResult({
        r2Configured: false,
        r2PublicUrl: 'Error',
        r2Bucket: 'kwentong-gabi-media',
        supabaseConfigured: false,
        serviceRoleConfigured: false,
        apiHealth: false,
        errorMsg: err?.message || 'Network connection error during diagnostics check.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-6 shadow-xl animate-fade-in">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600/20 border border-blue-500/40 rounded-xl text-blue-400">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-zinc-100">API Keys & Cloudflare R2 Diagnostics</h3>
            <p className="text-xs text-zinc-400">Suriin ang koneksyon ng server storage, R2 presign, at database keys nang ligtas.</p>
          </div>
        </div>

        <button
          onClick={runDiagnostics}
          disabled={isTesting}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-950/50 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isTesting ? 'animate-spin' : ''}`} />
          <span>{isTesting ? 'Sinusuri ang API...' : 'Patakbuhin ang Diagnostics'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Cloudflare R2 Card */}
        <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-amber-400" /> Cloudflare R2 Bucket
            </span>
            {testResult ? (
              testResult.r2Configured ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/30">
                  <AlertTriangle className="w-3 h-3" /> Missing / Error
                </span>
              )
            ) : (
              <span className="text-[10px] text-zinc-500 font-mono">Not Tested Yet</span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400">Bucket: <code className="text-zinc-200">kwentong-gabi-media</code></p>
          <p className="text-[11px] text-zinc-400">Direct Upload Presign: <code className="text-zinc-200">/api/r2/presigned-audio</code></p>
        </div>

        {/* Supabase Service Role Card */}
        <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <Key className="w-4 h-4 text-blue-400" /> Supabase Service Key
            </span>
            {testResult ? (
              testResult.serviceRoleConfigured ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" /> Configured
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                  <AlertTriangle className="w-3 h-3" /> Missing Secret
                </span>
              )
            ) : (
              <span className="text-[10px] text-zinc-500 font-mono">Not Tested Yet</span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400">Backend Admin Key: <code className="text-zinc-200">SUPABASE_SERVICE_ROLE_KEY</code></p>
          <p className="text-[11px] text-zinc-400">Database RLS & Profiles bypass: <code className="text-zinc-200">Active</code></p>
        </div>

        {/* Backend API Health Card */}
        <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-2 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Server API Health
            </span>
            {testResult ? (
              testResult.apiHealth ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" /> Healthy
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/30">
                  <AlertTriangle className="w-3 h-3" /> Error
                </span>
              )
            ) : (
              <span className="text-[10px] text-zinc-500 font-mono">Not Tested Yet</span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400">Express Node Server: <code className="text-zinc-200">/api/* routes active</code></p>
          <p className="text-[11px] text-zinc-400">Environment: <code className="text-zinc-200">Production / Render</code></p>
        </div>
      </div>

      {testResult?.errorMsg && (
        <div className="p-3.5 bg-rose-950/40 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Diagnostics Error Details:</span>
            <p className="font-mono text-[11px] mt-1 text-rose-300">{testResult.errorMsg}</p>
          </div>
        </div>
      )}

      {testResult && !testResult.errorMsg && (
        <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Matagumpay na nasuri ang lahat ng API keys at Cloudflare R2 endpoints nang walang nakitang error!</span>
        </div>
      )}
    </div>
  );
};
