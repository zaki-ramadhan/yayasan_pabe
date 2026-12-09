"use client";

import { CheckIcon } from "@solar-icons/react/linear/check";
import { RestartIcon } from "@solar-icons/react/linear/restart";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const CATEGORY_BADGE_STYLES = {
	Autentikasi: "bg-sky-50 text-sky-700",
	"Donasi & Rutin": "bg-emerald-50 text-emerald-700",
	Relawan: "bg-amber-50 text-amber-700",
	Karier: "bg-violet-50 text-violet-700",
};

/**
 * Kartu pemicu uji coba untuk satu template email sistem.
 *
 * @param {object} props
 * @param {{ key: string, category: string, label: string, description: string }} props.template
 * @param {boolean} props.isSending
 * @param {boolean} props.disabled
 * @param {{ ok: boolean, message: string, provider?: string, failover?: boolean }|undefined} props.result
 * @param {(templateKey: string) => void} props.onTrigger
 * @param {(templateKey: string) => void} props.onReset
 */
export function EmailTestCard({
	template,
	isSending,
	disabled,
	result,
	onTrigger,
	onReset,
}) {
	const isSuccess = Boolean(result?.ok);
	const badgeStyle =
		CATEGORY_BADGE_STYLES[
			template
				.category
		] ||
		"bg-slate-50 text-slate-700";

	return (
		<div className="bg-white border border-slate-200/90 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 shadow-2xs min-w-0">
			<div className="space-y-1.5 min-w-0">
				<div className="flex items-start justify-between gap-2">
					<h3 className="text-sm font-semibold text-slate-900 leading-snug break-words">
						{
							template.label
						}
					</h3>
					<span
						className={cn(
							"inline-flex items-center shrink-0 rounded-md px-2 py-1 text-[11px] font-medium leading-none",
							badgeStyle,
						)}
					>
						{
							template.category
						}
					</span>
				</div>
				<p className="text-xs text-slate-600 leading-relaxed break-words">
					{
						template.description
					}
				</p>
			</div>

			{isSuccess ? (
				<div className="flex items-center gap-1.5">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled
						className="flex-1 justify-center border-emerald-200 bg-emerald-50 text-emerald-700 opacity-100"
					>
						<CheckIcon className="w-4 h-4 shrink-0" />
						<span>
							Terkirim
							(
							{
								result.provider
							}

							)
						</span>
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={
							disabled ||
							isSending
						}
						onClick={() =>
							onReset(
								template.key,
							)
						}
						aria-label={`Reset status ${template.label}`}
						title="Reset untuk kirim ulang"
						className="px-2.5 shrink-0 text-slate-600 hover:text-slate-900"
					>
						<RestartIcon className="w-4 h-4" />
					</Button>
				</div>
			) : (
				<Button
					type="button"
					variant="outline"
					size="sm"
					isLoading={
						isSending
					}
					loadingText="Mengirim..."
					disabled={
						disabled
					}
					onClick={() =>
						onTrigger(
							template.key,
						)
					}
					className="w-full justify-center"
				>
					{result &&
					!result.ok
						? "Coba Lagi"
						: "Kirim Test"}
				</Button>
			)}
		</div>
	);
}
