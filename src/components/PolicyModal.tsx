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
            <p className="text-xs text-zinc-400">Flimzkie Computer Programming Services • Privacy, Revenue Share & Ad Guidelines</p>
          </div>
        </div>

        {/* Policy Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-4 border-b border-zinc-800 shrink-0">
          {[
            { id: 'privacy', label: 'Privacy Policy' },
            { id: 'terms', label: 'Terms of Service' },
            { id: 'monetization', label: 'Creator Monetization & 70/30' },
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
              <p>Ang KwentongGabi (pinapatakbo ng Flimzkie Computer Programming Services) ay nakatuon sa pagprotekta sa personal na impormasyon ng bawat tagapakinig at creator.</p>
              <p>1. <strong>Kinokolektang Impormasyon:</strong> Pangalan, email address, merchant checkout reference numbers, at audio recordings na iyong in-upload.</p>
              <p>2. <strong>Paggamit ng Datos:</strong> Ginamit ang mga datos upang mapagana ang audio streaming, secure wallet credits, at admin moderation.</p>
              <p>3. <strong>Seguridad:</strong> Nakaprotekta ang database at storage sa pamamagitan ng Supabase Cloud security at secure HTTPS encryption.</p>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3">
              <h4 className="font-bold text-zinc-100">Terms of Service (Mga Tuntunin ng Serbisyo)</h4>
              <p>Sa paggamit ng KwentongGabi, sumasang-ayon ka sa mga sumusunod:</p>
              <p>1. <strong>Pangkalahatang Nilalaman:</strong> Lahat ng kwento sa public feed at Featured Collection ay dapat sumunod sa maayos at SFW community guidelines ng platform.</p>
              <p>2. <strong>Pag-uugali:</strong> Ipinagbabawal ang pag-upload ng labag sa batas, karahasan, o mapanirang-puri na content.</p>
              <p>3. <strong>Admin Control:</strong> Ang KwentongGabi Admin ay may karapatang suriin, alisin, o i-ban ang anumang post o account na lumalabag sa patakaran.</p>
            </div>
          )}

          {activeTab === 'monetization' && (
            <div className="space-y-3">
              <h4 className="font-bold text-zinc-100">Creator Upgrade Pass & 70/30 Revenue Share</h4>
              <p>1. <strong>70% Creator / 30% Platform Split:</strong> Ang mga creator ay tumatanggap ng 70% ng kabuuang kita mula sa mga paid audio unlocks at tips, habang ang 30% ay para sa platform maintenance.</p>
              <p>2. <strong>Checkout at Payout Review:</strong> Ang mga web credit top-up at Creator Upgrade Pass ay dumadaan sa neutral merchant checkout at manual scheduled review ng admin. Ang Creator Earnings / Payout Request ay pinoproseso rin sa pamamagitan ng manual scheduled review.</p>
            </div>
          )}

          {activeTab === 'ads' && (
            <div className="space-y-3">
              <h4 className="font-bold text-zinc-100">Ad Monetization & SFW Banner Ad Guidelines</h4>
              <p>1. <strong>Ad Placements:</strong> Ang KwentongGabi ay gumagamit ng piling SFW partner banners at sponsor placements na matatagpuan sa pampublikong feed nang hindi hinaharangan ang audio player.</p>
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
