import { useState } from 'react';
import {
  Check,
  Copy,
  Headphones,
  Mic,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import {
  parseSiriCommand,
  SIRI_SHORTCUT_RECIPES,
  type SiriIntent,
} from '../lib/siriIntents';

interface SiriShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  onRunIntent: (intent: SiriIntent) => void;
}

export function SiriShortcutsModal({
  open,
  onClose,
  onRunIntent,
}: SiriShortcutsModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [testPhrase, setTestPhrase] = useState('');

  if (!open) return null;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-app-url';

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const handleTestCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseSiriCommand(testPhrase);
    if (!parsed) return;
    onRunIntent(parsed);
    setTestPhrase('');
    onClose();
  };

  const apiEndpointExample = `${origin}/api/siri?q=`;

  return (
    <div
      className="absolute inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-md p-3 pb-7"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[30px] p-5 liquid-glass-sheet text-zinc-950 dark:text-white max-h-[84%] overflow-y-auto no-scrollbar animate-sheet-up space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#FA2D48] via-[#AF52DE] to-[#0A84FF] flex items-center justify-center text-white shrink-0">
                <Mic size={14} />
              </span>
              <span>Siri & Apple Shortcuts</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
              Control Sonora hands-free with Siri voice playback and Apple Shortcuts deep links.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Siri and Shortcuts"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 transition-colors shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        {/* Built-in iOS System Media Controls */}
        <div className="p-3.5 rounded-2xl border border-black/8 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] flex items-start gap-2.5">
          <Headphones size={16} className="text-[#FA2D48] mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Live AirPods, CarPlay & Siri Controls</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Active automatically while playing. Try “Hey Siri, pause”, “skip”, “go back 15 seconds”, or “what song is this?”.
            </p>
          </div>
        </div>

        {/* Quick Phrase Tester */}
        <form onSubmit={handleTestCommand} className="space-y-2">
          <label
            htmlFor="siri-command-test"
            className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400"
          >
            Try a Shortcut Phrase
          </label>
          <div className="flex items-center gap-2">
            <input
              id="siri-command-test"
              type="text"
              value={testPhrase}
              onChange={(e) => setTestPhrase(e.target.value)}
              placeholder='e.g. "play SZA", "shuffle favorites", "lyrics"'
              className="flex-1 min-w-0 h-10 px-3.5 rounded-2xl text-sm bg-black/5 dark:bg-white/10 text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FA2D48]/50"
            />
            <button
              type="submit"
              disabled={!testPhrase.trim()}
              className="h-10 px-4 rounded-2xl bg-[#FA2D48] text-white text-xs font-semibold hover:bg-[#E0203B] active:scale-95 transition-all disabled:opacity-40 shrink-0"
            >
              Run
            </button>
          </div>
        </form>

        {/* Ready-Made Shortcut URLs */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Ready-Made Shortcuts
          </p>
          <div className="space-y-2">
            {SIRI_SHORTCUT_RECIPES.map((recipe) => {
              const fullUrl = `${origin}${recipe.path}`;
              const isCopied = copiedId === recipe.id;
              return (
                <div
                  key={recipe.id}
                  className="p-3 rounded-2xl border border-black/8 dark:border-white/10 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{recipe.title}</p>
                      <p className="text-[11px] text-[#FA2D48] font-medium mt-0.5 truncate">
                        “{recipe.spokenPhrase}”
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!recipe.isTemplate && (
                        <button
                          type="button"
                          onClick={() => {
                            onRunIntent(recipe.intent);
                            onClose();
                          }}
                          aria-label={`Test ${recipe.title}`}
                          className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center transition-colors"
                        >
                          <Play size={12} className="fill-current ml-0.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void copyText(recipe.id, fullUrl)}
                        className="h-8 px-2.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        {isCopied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        <span>{isCopied ? 'Copied' : 'Copy URL'}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {recipe.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Shortcuts JSON API */}
        <div className="p-3.5 rounded-2xl border border-black/8 dark:border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#FA2D48]" />
              <p className="text-sm font-semibold">Shortcuts JSON Helper</p>
            </div>
            <button
              type="button"
              onClick={() => void copyText('siri-api', apiEndpointExample)}
              className="h-7 px-2.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-[11px] font-semibold flex items-center gap-1 transition-colors"
            >
              {copiedId === 'siri-api' ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
              <span>{copiedId === 'siri-api' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Use <span className="font-semibold text-zinc-800 dark:text-zinc-200">Get Contents of URL</span> with{' '}
            <span className="font-mono text-[11px] break-all">/api/siri?q=</span> (or{' '}
            <span className="font-mono text-[11px]">?mode=top</span> /{' '}
            <span className="font-mono text-[11px]">?mode=radio</span>) to read back{' '}
            <span className="font-mono text-[11px]">spokenText</span> with Siri’s Speak Text action.
          </p>
        </div>

        {/* 3-Step iPhone Setup */}
        <div className="space-y-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed pt-1 border-t border-black/8 dark:border-white/10">
          <p className="font-semibold text-zinc-800 dark:text-zinc-200">
            Add to iPhone in 3 steps
          </p>
          <p>1. Open the Apple <span className="font-semibold text-zinc-800 dark:text-zinc-200">Shortcuts</span> app and tap <span className="font-semibold">+</span>.</p>
          <p>2. Add <span className="font-semibold text-zinc-800 dark:text-zinc-200">Open URL</span> and paste any copied link above (for voice commands, put <span className="font-semibold text-zinc-800 dark:text-zinc-200">Dictate Text</span> right before it and append the dictated text).</p>
          <p>3. Name the shortcut what you want to say to Siri (Apple Intelligence triggers shortcuts by name automatically). Note: native App Intents require an Xcode `.ipa` build; web apps integrate through Shortcuts & iOS Media Controls.</p>
        </div>
      </div>
    </div>
  );
}
