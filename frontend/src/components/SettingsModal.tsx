import { useEffect, useState } from 'react';
import {
  X,
  Cpu,
  Layers,
  KeyRound,
  Check,
  AlertCircle,
  Loader2,
  ExternalLink,
  Eye,
  EyeOff,
  Activity,
  Sliders,
} from 'lucide-react';

import { db } from '../db';
import { testConnection, type TestConnectionResult } from '../api/client';
import { Button } from './ui/Button';
import { IconButton } from './ui/IconButton';

interface Props {
  onClose: () => void;
}

type TabType = 'provider' | 'retrieval' | 'keys';

const GROQ_PRESET_MODELS = [
  { id: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B (Recommended)' },
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Ultra-fast)' },
  { id: 'groq/compound-mini', label: 'Groq Compound Mini' },
  { id: 'openai/gpt-oss-20b', label: 'GPT OSS 20B' },
  { id: 'custom', label: 'Custom Model Name...' },
];

const OLLAMA_PRESET_MODELS = [
  { id: 'llama3.2', label: 'Llama 3.2 (Default)' },
  { id: 'mistral', label: 'Mistral 7B' },
  { id: 'deepseek-r1', label: 'DeepSeek R1' },
  { id: 'phi3', label: 'Phi 3 Mini' },
  { id: 'qwen2.5', label: 'Qwen 2.5' },
  { id: 'custom', label: 'Custom Model Name...' },
];

export default function SettingsModal({ onClose }: Props) {
  const [activeTab, setActiveTab] = useState<TabType>('provider');
  const [provider, setProvider] = useState('groq');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [reranker, setReranker] = useState('none');
  const [model, setModel] = useState('');
  const [customModelInput, setCustomModelInput] = useState('');
  const [temperature, setTemperature] = useState(0.3);
  const [topK, setTopK] = useState(4);
  const [saved, setSaved] = useState(false);

  // Ping test state
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);

  useEffect(() => {
    async function load() {
      const s = await db.settings.get('default');
      const prov = s?.provider || 'groq';
      setProvider(prov);
      setReranker(s?.reranker || 'none');
      setTemperature(s?.temperature ?? 0.3);
      setTopK(s?.topK ?? 4);

      const savedModel = s?.model || (prov === 'groq' ? 'qwen/qwen3.8-27b' : 'llama3.2');
      const presets = prov === 'groq' ? GROQ_PRESET_MODELS : OLLAMA_PRESET_MODELS;
      const isPreset = presets.some((m) => m.id === savedModel);

      if (isPreset) {
        setModel(savedModel);
      } else {
        setModel('custom');
        setCustomModelInput(savedModel);
      }

      const k = await db.keys.get(prov);
      if (k?.apiKey) setApiKey(k.apiKey);
    }
    void load();
  }, []);

  const handleProviderChange = async (newProvider: string) => {
    setProvider(newProvider);
    setTestResult(null);

    // Switch default model for provider
    if (newProvider === 'groq') {
      setModel('qwen/qwen3.8-27b');
    } else {
      setModel('llama3.2');
    }

    const k = await db.keys.get(newProvider);
    setApiKey(k?.apiKey || '');
  };

  const getEffectiveModel = () => {
    if (model === 'custom') {
      return customModelInput.trim() || (provider === 'groq' ? 'qwen/qwen3.8-27b' : 'llama3.2');
    }
    return model;
  };

  async function handleTestConnection() {
    setTestingConnection(true);
    setTestResult(null);
    try {
      const effModel = getEffectiveModel();
      const res = await testConnection(provider, apiKey.trim(), effModel);
      setTestResult(res);
    } catch (err: any) {
      setTestResult({
        status: 'error',
        message: err.message || 'Connection test failed',
      });
    } finally {
      setTestingConnection(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const effModel = getEffectiveModel();

    await db.settings.put({
      id: 'default',
      provider,
      theme: 'dark',
      reranker,
      model: effModel,
      temperature,
      topK,
    });

    if (provider === 'groq') {
      await db.keys.put({ provider, apiKey: apiKey.trim() });
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const currentPresets = provider === 'groq' ? GROQ_PRESET_MODELS : OLLAMA_PRESET_MODELS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0c0d14]/95 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] backdrop-blur-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Sliders size={16} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white tracking-wide">TubeRAG Settings</h2>
              <p className="text-xs text-white/40">Configure intelligence, retrieval, and API credentials</p>
            </div>
          </div>
          <IconButton onClick={onClose} type="button" aria-label="Close">
            <X size={18} />
          </IconButton>
        </div>

        {/* Categorized Tab Navigation */}
        <div className="px-6 pt-4 pb-2">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.03] p-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setActiveTab('provider')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all ${
                activeTab === 'provider'
                  ? 'bg-white/10 text-white shadow-sm border border-white/10 font-semibold'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.02]'
              }`}
            >
              <Cpu size={14} className={activeTab === 'provider' ? 'text-indigo-400' : ''} />
              <span>AI Provider</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('retrieval')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all ${
                activeTab === 'retrieval'
                  ? 'bg-white/10 text-white shadow-sm border border-white/10 font-semibold'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.02]'
              }`}
            >
              <Layers size={14} className={activeTab === 'retrieval' ? 'text-cyan-400' : ''} />
              <span>Retrieval</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('keys')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all ${
                activeTab === 'keys'
                  ? 'bg-white/10 text-white shadow-sm border border-white/10 font-semibold'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.02]'
              }`}
            >
              <KeyRound size={14} className={activeTab === 'keys' ? 'text-amber-400' : ''} />
              <span>API Keys</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex-1 flex flex-col justify-between p-6 pt-2">
          <div className="space-y-4 min-h-[290px]">
            {/* TAB 1: AI Provider */}
            {activeTab === 'provider' && (
              <div className="space-y-4 animate-in fade-in-50 duration-150">
                {/* Provider Selector Cards */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Engine Provider
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleProviderChange('groq')}
                      className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all ${
                        provider === 'groq'
                          ? 'border-indigo-500/50 bg-indigo-500/[0.08] text-white shadow-[0_0_15px_rgba(99,102,241,0.15)]'
                          : 'border-white/[0.06] bg-white/[0.02] text-white/60 hover:bg-white/[0.04] hover:text-white/80'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <span className="font-semibold text-sm text-white">Groq Cloud</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">
                          Fastest
                        </span>
                      </div>
                      <span className="text-[11px] text-white/50">LPU inference, low latency</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleProviderChange('ollama')}
                      className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all ${
                        provider === 'ollama'
                          ? 'border-cyan-500/50 bg-cyan-500/[0.08] text-white shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                          : 'border-white/[0.06] bg-white/[0.02] text-white/60 hover:bg-white/[0.04] hover:text-white/80'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <span className="font-semibold text-sm text-white">Ollama</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">
                          Local
                        </span>
                      </div>
                      <span className="text-[11px] text-white/50">Runs privately on your device</span>
                    </button>
                  </div>
                </div>

                {/* Model Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Model Selection
                  </label>
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none [&>option]:bg-[#0D0D14] [&>option]:text-white"
                  >
                    {currentPresets.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  {model === 'custom' && (
                    <input
                      type="text"
                      value={customModelInput}
                      onChange={(e) => setCustomModelInput(e.target.value)}
                      placeholder={provider === 'groq' ? 'e.g. llama-3.3-70b-versatile' : 'e.g. mistral:latest'}
                      className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-indigo-500 focus:outline-none"
                    />
                  )}
                </div>

                {/* Temperature Slider */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wider text-white/60">
                      Temperature
                    </label>
                    <span className="font-mono text-xs font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                      {temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="1.0"
                    step="0.05"
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full accent-indigo-500 h-1.5 bg-white/10 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-white/40">
                    <span>Precise & factual (0.0)</span>
                    <span>Balanced (0.3)</span>
                    <span>Creative (1.0)</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Retrieval Settings */}
            {activeTab === 'retrieval' && (
              <div className="space-y-4 animate-in fade-in-50 duration-150">
                {/* Reranker Card Picker */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Re-Ranking Engine
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setReranker('none')}
                      className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all ${
                        reranker === 'none'
                          ? 'border-indigo-500/50 bg-indigo-500/[0.08] text-white shadow-[0_0_15px_rgba(99,102,241,0.15)]'
                          : 'border-white/[0.06] bg-white/[0.02] text-white/60 hover:bg-white/[0.04] hover:text-white/80'
                      }`}
                    >
                      <span className="font-semibold text-sm text-white mb-1">None (Fastest)</span>
                      <span className="text-[11px] text-white/50 leading-tight">
                        Standard Vector + Full-text RRF blend
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReranker('flashrank')}
                      className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all ${
                        reranker === 'flashrank'
                          ? 'border-cyan-500/50 bg-cyan-500/[0.08] text-white shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                          : 'border-white/[0.06] bg-white/[0.02] text-white/60 hover:bg-white/[0.04] hover:text-white/80'
                      }`}
                    >
                      <span className="font-semibold text-sm text-white mb-1">FlashRank CPU</span>
                      <span className="text-[11px] text-white/50 leading-tight">
                        Lightweight cross-encoder scoring
                      </span>
                    </button>
                  </div>
                </div>

                {/* Top-K Retrieval Slider */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-white/60">
                        Top-K Passage Chunks
                      </label>
                      <p className="text-[11px] text-white/40">Number of video transcript excerpts provided to LLM</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                      {topK} Chunks
                    </span>
                  </div>
                  <input
                    type="range"
                    min="3"
                    max="10"
                    step="1"
                    value={topK}
                    onChange={(e) => setTopK(parseInt(e.target.value, 10))}
                    className="w-full accent-cyan-400 h-1.5 bg-white/10 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-white/40">
                    <span>3 (Concise context)</span>
                    <span>5 (Standard)</span>
                    <span>10 (Broad context)</span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-white/60 flex items-start gap-2">
                  <Layers size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                  <span>
                    Higher Top-K increases answering breadth across multi-topic videos but uses more prompt tokens.
                  </span>
                </div>
              </div>
            )}

            {/* TAB 3: API Keys */}
            {activeTab === 'keys' && (
              <div className="space-y-4 animate-in fade-in-50 duration-150">
                {provider === 'groq' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-white/60">
                        Groq API Key (BYOK)
                      </label>
                      <a
                        href="https://console.groq.com/keys"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        Get Key <ExternalLink size={11} />
                      </a>
                    </div>
                    <div className="relative">
                      <input
                        type={showApiKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => {
                          setApiKey(e.target.value);
                          setTestResult(null);
                        }}
                        placeholder="gsk_..."
                        className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 pr-10 font-mono text-xs text-white placeholder:text-white/30 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/80"
                      >
                        {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <p className="text-[11px] text-white/40">
                      Stored exclusively in your browser's local IndexedDB. Never sent to third-party databases.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-white/70 space-y-2">
                    <div className="flex items-center gap-2 text-cyan-400 font-medium">
                      <Activity size={15} />
                      <span>Ollama Local Host</span>
                    </div>
                    <p className="text-white/50 text-[11px] leading-relaxed">
                      TubeRAG connects to your local Ollama daemon at <code className="text-white/80 font-mono bg-white/5 px-1 py-0.5 rounded">http://localhost:11434</code>.
                      No API key is required. Ensure Ollama is running in the background.
                    </p>
                  </div>
                )}

                {/* Test Connection Button & Status */}
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-white/50">Validate API reachability:</span>
                    <button
                      type="button"
                      disabled={testingConnection}
                      onClick={handleTestConnection}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-white transition-all disabled:opacity-50"
                    >
                      {testingConnection ? (
                        <>
                          <Loader2 size={13} className="animate-spin text-indigo-400" />
                          <span>Pinging...</span>
                        </>
                      ) : (
                        <>
                          <Activity size={13} className="text-emerald-400" />
                          <span>Test Connection</span>
                        </>
                      )}
                    </button>
                  </div>

                  {testResult && (
                    <div
                      className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs animate-in fade-in duration-150 ${
                        testResult.status === 'ok'
                          ? 'border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-300'
                          : 'border-rose-500/30 bg-rose-500/[0.08] text-rose-300'
                      }`}
                    >
                      {testResult.status === 'ok' ? (
                        <Check size={14} className="shrink-0 mt-0.5 text-emerald-400" />
                      ) : (
                        <AlertCircle size={14} className="shrink-0 mt-0.5 text-rose-400" />
                      )}
                      <div className="leading-tight">
                        <span className="font-semibold">
                          {testResult.status === 'ok'
                            ? `✓ Connected (${testResult.latency_ms ?? 0}ms)`
                            : 'Connection Failed'}
                        </span>
                        <p className="text-[11px] opacity-80 mt-0.5">{testResult.message}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-white/[0.08] mt-4 flex items-center justify-between">
            <span className="text-[11px] text-white/30">Auto-saved to client storage</span>
            <Button
              type="submit"
              size="md"
              className="px-5 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 shadow-lg shadow-indigo-500/20"
            >
              {saved ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-200">
                  <Check size={14} /> Saved!
                </span>
              ) : (
                'Save Settings'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
