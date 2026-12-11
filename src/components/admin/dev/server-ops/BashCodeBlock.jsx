"use client";

import { toast } from "@/hooks/useToast";

const TOKEN_REGEX =
  /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|&&|\|\||2>&1|>>|[|>]|--?[a-zA-Z0-9-]+|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?)/g;

const COMMAND_KEYWORDS = new Set([
  "cd",
  "chmod",
  "crontab",
  "git",
  "docker",
  "df",
]);

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="w-3.5 h-3.5 text-emerald-400 shrink-0"
    >
      <path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function highlightBashLine(line, lineIdx) {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("#")) {
    return (
      <span key={lineIdx} className="text-emerald-400/85">
        {line}
      </span>
    );
  }

  const parts = line.split(TOKEN_REGEX);
  let seenCommand = false;

  return (
    <span key={lineIdx}>
      {parts.map((part, idx) => {
        if (!part) return null;

        if (part.startsWith('"') || part.startsWith("'")) {
          return (
            <span key={idx} className="text-amber-300">
              {part}
            </span>
          );
        }
        if (
          part === "&&" ||
          part === "||" ||
          part === "|" ||
          part === ">" ||
          part === ">>" ||
          part === "2>&1"
        ) {
          seenCommand = false;
          return (
            <span key={idx} className="text-fuchsia-300">
              {part}
            </span>
          );
        }
        if (part.startsWith("-")) {
          return (
            <span key={idx} className="text-sky-300">
              {part}
            </span>
          );
        }
        if (part.startsWith("$")) {
          return (
            <span key={idx} className="text-orange-300">
              {part}
            </span>
          );
        }

        if (!seenCommand && part.trim()) {
          const firstWordMatch = part.match(/^(\s*)(\S+)([\s\S]*)$/);
          if (firstWordMatch) {
            seenCommand = true;
            const [, lead, word, rest] = firstWordMatch;
            const isCmd =
              COMMAND_KEYWORDS.has(word) || word.startsWith("./") || word.startsWith("/");
            if (isCmd) {
              return (
                <span key={idx}>
                  {lead}
                  <span className="text-cyan-300">{word}</span>
                  <span className="text-slate-100">{rest}</span>
                </span>
              );
            }
          }
        }

        return (
          <span key={idx} className="text-slate-100">
            {part}
          </span>
        );
      })}
    </span>
  );
}

async function handleLineClick(event, line) {
  if (typeof window === "undefined") return;
  const selection = window.getSelection();
  if (selection) {
    const range = document.createRange();
    range.selectNodeContents(event.currentTarget);
    selection.removeAllRanges();
    selection.addRange(range);
  }
  try {
    await navigator.clipboard.writeText(line);
    toast.success("Baris perintah disalin");
  } catch {
    toast.error("Gagal menyalin baris perintah");
  }
}

export function BashCodeBlock({ command, isCopied, onCopy }) {
  const lines = String(command || "").split("\n");

  return (
    <div className="rounded-xl bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800">
        <span className="text-xs font-mono text-slate-300">bash</span>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
        >
          {isCopied && <CheckIcon />}
          <span>{isCopied ? "Tersalin" : "Salin"}</span>
        </button>
      </div>
      <pre className="p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
        <code>
          {lines.map((line, idx) => (
            <div
              key={idx}
              onClick={line.trim() ? (e) => handleLineClick(e, line) : undefined}
              className={
                line.trim()
                  ? "cursor-pointer hover:bg-slate-800/60 px-1.5 -mx-1.5 rounded whitespace-pre"
                  : "whitespace-pre"
              }
            >
              {highlightBashLine(line, idx)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
