import React, { useState } from 'react';
import { Shield, FileText, DollarSign, X } from 'lucide-react';

interface PolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPolicy?: 'privacy' | 'terms' | 'monetization' | 'ads';
}

export const PolicyModal: React.FC<PolicyModalProps> = ({
  isOpen,
  onClose,
  initialPolicy = 'privacy',
}) => {
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms' | 'monetization' | 'ads'>(initialPolicy);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-2xl p-6 bg-zinc-900 border border-rose-500/30 rounded-2xl shadow-2xl max-h-[85vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 border-b border-zinc-800 pb-3">
          <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-zinc-100">KwentongGabi Policies & Monetization</h3>
            <p className="text-xs text-zinc-400">Legal, Privacy, Creator Revenue & Ad Monetization Guidelines</p>
          </div>
        </div>

        {/* Policy Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-4 border-b border-zinc-800 shrink-0">
          {[
            { id: 'privacy', label: 'Privacy Policy' },
            { id: 'terms', label: 'Terms of Service' },
            { id: 'monetization', label: 'Creator Monetization & 50/50' },
            { id: 'ads', label: 'Ad Monetization Policy' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-rose-600 text-white shadow'
                  : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Box */}
        <div className="flex-1 overflow-y-auto space-y-4 text-xs md:text-sm text-zinc-300 pr-2 leading-relaxed">
          {activeTab === 'privacy' && (
            <div className="space-y-3">
              <h4 className="font-bold text-zinc-100">Privacy Policy (Patakaran sa Privacy)</h4>
              <p>Ang KwentongGabi ay nakatuon sa pagprotekta sa personal na impormasyon ng bawat tagapakinig at creator (kabilang ang account ni derfflim sa derflimsenein@gmaill.com).</p>
              <p>1. <strong>Kinokolektang Impormasyon:</strong> Pangalan, email address, GCash payment reference numbers, at audio/video recordings na iyong in-upload.</p>
              <p>2. <strong>Paggamit ng Datos:</strong> Ginamit ang mga datos upang mapagana ang audio streaming, secure wallet credits, at admin moderation.</p>
              <p>3. <strong>Seguridad:</strong> Nakaprotekta ang database at storage sa pamamagitan ng Supabase Cloud security at secure HTTPS encryption.</p>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3">
              <h4 className="font-bold text-zinc-100">Terms of Service (Mga Tuntunin ng Serbisyo)</h4>
              <p>Sa paggamit ng KwentongGabi, sumasang-ayon ka sa mga sumusunod:</p>
              <p>1. <strong>Edad:</strong> Ang mga kwento sa 18+ Mature Vault ay para lamang sa mga edad 18 pataas.</p>
              <p>2. <strong>Pag-uugali:</strong> Ipinagbabawal ang pag-upload ng labag sa batas, karahasan, o mapanirang-puri na content.</p>
              <p>3. <strong>Admin Control:</strong> Ang may-ari at admin ng app (derfflim) ay may karapatang suriin, alisin, o i-ban ang anumang post o account na lumalabag sa patakaran.</p>
            </div>
          )}

          {activeTab === 'monetization' && (
            <div className="space-y-3">
              <h4 className="font-bold text-zinc-100">Creator Monetization & 50/50 Split (Tips & Video/Audio Unlocks)</h4>
              <p>1. <strong>50% Creator / 50% Platform Split:</strong> Ang mga creator ay tumatanggap ng 50% ng kabuuang kita mula sa mga paid audio/video unlocks at tips, habang ang 50% ay para sa platform maintenance.</p>
              <p>2. <strong>Pagtanggap ng Bayad:</strong> Ang mga top-up at creator pass ay dumadaan sa secure GCash verification (09281814822) at inaaprubahan ng admin.</p>
            </div>
          )}

          {activeTab === 'ads' && (
            <div className="space-y-3">
              <h4 className="font-bold text-zinc-100">Ad Monetization & SFW Banner Ad Guidelines</h4>
              <p>1. <strong>Ad Placements:</strong> Ang KwentongGabi ay handa na para sa digital ad monetization (Google AdSense, banner ads, at sponsor spots) na matatagpuan sa mga pampublikong feed.</p>
              <p>2. <strong>Family-Friendly Ads (SFW):</strong> Ang lahat ng lumalabas na ad banners ay sinasala upang matiyak na ligtas at angkop sa pangkalahatang audience.</p>
            </div>
          )}
        </div>

        <div className="pt-4 mt-4 border-t border-zinc-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold rounded-xl"
          >
            Isara
          </button>
        </div>
      </div>
    </div>
  );
};
