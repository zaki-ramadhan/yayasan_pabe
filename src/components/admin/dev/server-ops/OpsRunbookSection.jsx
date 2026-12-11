"use client";

import { useState } from "react";
import { toast } from "@/hooks/useToast";
import { cn } from "@/lib/utils";
import { BashCodeBlock } from "./BashCodeBlock";

function InlineCodeText({ text }) {
  const parts = String(text || "").split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith("`") && part.endsWith("`") ? (
          <code
            key={idx}
            className="rounded-md bg-slate-200/70 px-2 py-0.5 font-mono font-medium text-slate-800"
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export function OpsRunbookSection({ sections = [] }) {
  const firstStep = sections[0]?.items?.[0] || null;
  const [selectedId, setSelectedId] = useState(firstStep?.id || "");
  const [copiedId, setCopiedId] = useState(null);

  let activeStep = firstStep;
  let activeNote = sections[0]?.note || "";

  for (const sec of sections) {
    const found = sec.items?.find((item) => item.id === selectedId);
    if (found) {
      activeStep = found;
      activeNote = sec.note || "";
      break;
    }
  }

  const handleCopy = async (id, command) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedId(id);
      toast.success("Perintah disalin ke clipboard");
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      toast.error("Gagal menyalin perintah");
    }
  };

  if (!activeStep) return null;

  return (
    <section className="pt-4 border-t border-slate-200/80 flex flex-col md:flex-row gap-4 md:gap-6">
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200/80 pb-4 md:pb-0 md:pr-5 space-y-3.5">
        {sections.map((section, idx) => (
          <div
            key={section.id}
            className={cn(
              "space-y-1.5",
              idx > 0 && "pt-3.5 border-t border-slate-200/80"
            )}
          >
            <p className="px-2.5 text-xs font-medium text-slate-700">
              {section.title}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const isSelected = item.id === activeStep.id;
                const shortLabel =
                  item.shortTitle || item.title.replace(/\s*\([^)]*\)/g, "").trim();
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      "w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer truncate",
                      isSelected
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
                    )}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-medium text-slate-900">
            {activeStep.title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {activeStep.description}
          </p>
        </div>

        <BashCodeBlock
          command={activeStep.command}
          isCopied={copiedId === activeStep.id}
          onCopy={() => handleCopy(activeStep.id, activeStep.command)}
        />

        {activeNote && (
          <p className="text-xs text-slate-600 border-t border-slate-200/70 pt-3 leading-relaxed">
            <InlineCodeText text={activeNote} />
          </p>
        )}
      </div>
    </section>
  );
}
