import { useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Languages,
  Loader2,
  PlusCircle,
  X,
} from 'lucide-react';
import type { ThemePalette } from '../utils/themes';

interface TranslateDrawerProps {
  theme: ThemePalette;
  onClose: () => void;
  onAddAsTask: (text: string) => void;
}

export function TranslateDrawer({ theme, onClose, onAddAsTask }: TranslateDrawerProps) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [youdaoTip, setYoudaoTip] = useState('');

  const runTranslate = async (textOverride?: string) => {
    const target = (textOverride ?? query).trim();
    if (!target) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await window.devNoteAPI?.translateText(target);
      if (res?.ok) {
        setResult(res.result);
        setSourceLabel(res.source ?? '');
      } else {
        setResult('');
        setErrorMsg(res?.error ?? '翻译失败，请直接打开有道客户端');
      }
    } catch {
      setErrorMsg('翻译服务暂不可用');
    } finally {
      setLoading(false);
    }
  };

  const handlePasteAndTranslate = async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) return;
      setQuery(clip);
      void runTranslate(clip);
    } catch {
      // ignore
    }
  };

  const handleOpenYoudao = async () => {
    const res = await window.devNoteAPI?.openYoudao(query.trim() || undefined);
    if (res?.ok) {
      setYoudaoTip(query.trim() ? '已复制词句并唤起有道' : '已唤起网易有道翻译');
      setTimeout(() => setYoudaoTip(''), 2200);
    } else {
      setErrorMsg(res?.error ?? '未找到有道快捷方式，可在设置里重新指定');
    }
  };

  const handleCopyResult = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className={`mx-3 mt-2 mb-1 rounded-xl border p-2.5 shadow-sm transition-all ${theme.cardBg} ${theme.cardBorder}`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
          <Languages className={`w-3.5 h-3.5 ${theme.accentText}`} />
          <span className={`text-[11px] font-semibold ${theme.textPrimary}`}>快捷翻译</span>
          {youdaoTip && <span className="text-[10px] text-emerald-600">{youdaoTip}</span>}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleOpenYoudao()}
            title="一键打开本地网易有道翻译客户端（若有输入词会自动复制到剪贴板）"
            className="h-6 px-2 rounded-md text-[10px] font-medium bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
            打开有道
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer ${theme.textMuted} hover:bg-black/5`}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div
        className={`flex items-center gap-1 rounded-lg border px-2 py-1 ${theme.inputBg} ${theme.cardBorder}`}
      >
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              void runTranslate();
            }
          }}
          placeholder="输入中/英文按 Enter 秒译..."
          className={`flex-1 bg-transparent text-xs outline-none ${theme.textPrimary} placeholder:opacity-45`}
        />
        <button
          type="button"
          onClick={() => void handlePasteAndTranslate()}
          title="粘贴剪贴板并翻译"
          className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${theme.textMuted} hover:bg-black/5`}
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={!query.trim() || loading}
          onClick={() => void runTranslate()}
          className={`px-2 py-0.5 rounded-md text-[11px] font-medium text-white cursor-pointer disabled:opacity-40 ${theme.accentBg}`}
        >
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : '译'}
        </button>
      </div>

      {errorMsg && <div className="mt-1.5 text-[11px] text-rose-500 px-0.5">{errorMsg}</div>}

      {result && (
        <div
          className={`mt-1.5 rounded-lg px-2 py-1.5 text-xs leading-relaxed border ${theme.inputBg} ${theme.cardBorder}`}
        >
          <div className={`select-text break-words ${theme.textPrimary}`}>{result}</div>
          <div className="flex items-center justify-between mt-1 pt-1 border-t border-slate-200/60">
            <span className={`text-[10px] ${theme.textMuted}`}>{sourceLabel || '中英互译'}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyResult()}
                className={`inline-flex items-center gap-0.5 text-[10px] cursor-pointer ${theme.textSecondary} hover:opacity-80`}
              >
                {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                {copied ? '已复制' : '复制'}
              </button>
              <button
                type="button"
                onClick={() => onAddAsTask(`${query.trim()} (${result})`)}
                className={`inline-flex items-center gap-0.5 text-[10px] cursor-pointer ${theme.accentText} hover:opacity-80`}
              >
                <PlusCircle className="w-3 h-3" />
                记为任务
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
