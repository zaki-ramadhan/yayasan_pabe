"use client";

import { useCallback, useState } from "react";
import { toast } from "@/hooks/useToast";
import { CheckCircleIcon } from "@solar-icons/react/bold/check-circle";
import { DangerTriangleIcon } from "@solar-icons/react/bold/danger-triangle";
import { Button } from "@/components/ui/Button";
import { EmailTestCard } from "./EmailTestCard";

/**
 * Halaman internal developer untuk menguji pengiriman seluruh template email.
 */
export function AdminTestEmailView({
  initialTemplates = [],
  initialProviders = null,
  initialRecipients = [],
  defaultRecipient = "",
}) {
  const [templates] = useState(initialTemplates);
  const [providers] = useState(initialProviders);
  const [recipients] = useState(initialRecipients);
  const [selectedTo, setSelectedTo] = useState(
    defaultRecipient && initialRecipients.includes(defaultRecipient)
      ? defaultRecipient
      : initialRecipients[0] || ""
  );
  const [sendingKeys, setSendingKeys] = useState({});
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [results, setResults] = useState({});

  const sendSingle = useCallback(
    async (templateKey, { silentToast = false } = {}) => {
      if (!selectedTo) return false;
      setSendingKeys((prev) => ({ ...prev, [templateKey]: true }));
      if (!silentToast) {
        toast.info("Mengirim email test...");
      }
      try {
        const res = await fetch("/api/admin/dev/test-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ templateKey, to: selectedTo }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.message || "Gagal mengirim email.");
        }
        const provider = json.data?.provider || "unknown";
        const target = json.data?.to || selectedTo;
        setResults((prev) => ({
          ...prev,
          [templateKey]: {
            ok: true,
            provider,
            failover: Boolean(json.data?.failover),
            message: `Tujuan: ${target}`,
          },
        }));
        if (!silentToast) {
          toast.success("Email test berhasil dikirim");
        }
        return true;
      } catch (err) {
        const errMsg = err?.message || "Pengiriman gagal.";
        setResults((prev) => ({
          ...prev,
          [templateKey]: {
            ok: false,
            message: errMsg,
          },
        }));
        if (!silentToast) {
          toast.error("Gagal mengirim email test");
        }
        return false;
      } finally {
        setSendingKeys((prev) => ({ ...prev, [templateKey]: false }));
      }
    },
    [selectedTo]
  );

  const handleRunAll = async () => {
    if (!selectedTo || templates.length === 0) return;
    setIsRunningAll(true);
    toast.info("Mengirim semua email test...");
    let successCount = 0;
    for (const item of templates) {
      const ok = await sendSingle(item.key, { silentToast: true });
      if (ok) successCount += 1;
    }
    setIsRunningAll(false);
    const failedCount = templates.length - successCount;
    if (failedCount === 0) {
      toast.success("Semua email test berhasil dikirim");
    } else {
      toast.error("Sebagian email test gagal dikirim");
    }
  };

  const handleResetResult = useCallback((templateKey) => {
    setResults((prev) => {
      const next = { ...prev };
      delete next[templateKey];
      return next;
    });
  }, []);

  if (templates.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
        Belum ada template email yang terdaftar untuk diuji.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h1 className="text-base sm:text-lg font-semibold text-slate-900">
              Test Email Sistem (Khusus Developer)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Tujuan pengiriman dibatasi hanya ke 2 akun email developer terdaftar.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            isLoading={isRunningAll}
            loadingText="Mengirim Semua..."
            disabled={!selectedTo}
            onClick={handleRunAll}
            className="shrink-0"
          >
            {`Test Semua (${templates.length})`}
          </Button>
        </div>

        <div className="space-y-1.5 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              {providers?.resendConfigured ? (
                <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <DangerTriangleIcon className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              Resend: {providers?.resendConfigured ? "Aktif" : "Belum diset"}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              {providers?.brevoConfigured ? (
                <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <DangerTriangleIcon className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              Brevo: {providers?.brevoConfigured ? "Aktif" : "Belum diset"}
            </span>
          </div>
          {providers?.resendFrom && (
            <p className="text-slate-500 break-all">
              Pengirim: {providers.resendFrom}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-700">Kirim ke:</span>
          {recipients.map((email) => (
            <button
              key={email}
              type="button"
              onClick={() => setSelectedTo(email)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                selectedTo === email
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {email}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {templates.map((template) => (
          <EmailTestCard
            key={template.key}
            template={template}
            isSending={Boolean(sendingKeys[template.key])}
            disabled={isRunningAll || !selectedTo}
            result={results[template.key]}
            onTrigger={sendSingle}
            onReset={handleResetResult}
          />
        ))}
      </div>
    </div>
  );
}

