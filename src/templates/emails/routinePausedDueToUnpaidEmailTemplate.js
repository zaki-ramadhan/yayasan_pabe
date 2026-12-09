import { buildBaseEmailHtml } from "./baseEmailTemplate";
import {
  buildEmailHeading,
  buildEmailCtaButton,
  buildEmailKeyValueTable,
  EMAIL_FONT_STACK,
} from "./emailComponents";
import { formatRupiah } from "@/lib/formatters";

const INVOICE_STATUS_LABELS = {
  EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan",
  PENDING: "Belum Dibayar",
};

function formatInvoiceDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function buildUnpaidInvoicesTableHtml(unpaidInvoices = []) {
  if (!Array.isArray(unpaidInvoices) || unpaidInvoices.length === 0) return "";

  const rowsHtml = unpaidInvoices
    .map((inv) => {
      const statusLabel = INVOICE_STATUS_LABELS[inv?.status] || inv?.status || "Belum Lunas";
      const amountLabel = inv?.amount > 0 ? formatRupiah(inv.amount) : "-";
      return `
        <tr>
          <td style="padding: 9px 10px; font-size: 13px; color: #111827; border-top: 1px solid #e5e7eb; font-family: ${EMAIL_FONT_STACK};">
            ${inv?.invoiceId || "-"}
          </td>
          <td style="padding: 9px 10px; font-size: 13px; color: #4b5563; border-top: 1px solid #e5e7eb; font-family: ${EMAIL_FONT_STACK};">
            ${formatInvoiceDate(inv?.createdAt)}
          </td>
          <td style="padding: 9px 10px; font-size: 13px; color: #111827; font-weight: 600; text-align: right; border-top: 1px solid #e5e7eb; font-family: ${EMAIL_FONT_STACK};">
            ${amountLabel}
          </td>
          <td style="padding: 9px 10px; font-size: 13px; color: #b91c1c; font-weight: 600; text-align: right; border-top: 1px solid #e5e7eb; font-family: ${EMAIL_FONT_STACK};">
            ${statusLabel}
          </td>
        </tr>
      `;
    })
    .join("");

  return `
    <div style="margin: 20px 0 22px 0;">
      <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 700; color: #374151; text-transform: uppercase; letter-spacing: 0.04em; font-family: ${EMAIL_FONT_STACK};">
        Rincian Tagihan Belum Terselesaikan
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        <thead>
          <tr style="background-color: #f9fafb;">
            <th align="left" style="padding: 9px 10px; font-size: 12px; font-weight: 600; color: #4b5563; font-family: ${EMAIL_FONT_STACK};">No. Tagihan</th>
            <th align="left" style="padding: 9px 10px; font-size: 12px; font-weight: 600; color: #4b5563; font-family: ${EMAIL_FONT_STACK};">Tanggal</th>
            <th align="right" style="padding: 9px 10px; font-size: 12px; font-weight: 600; color: #4b5563; font-family: ${EMAIL_FONT_STACK};">Nominal</th>
            <th align="right" style="padding: 9px 10px; font-size: 12px; font-weight: 600; color: #4b5563; font-family: ${EMAIL_FONT_STACK};">Status</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
}

/**
 * Membuat konten HTML email pemberitahuan jeda otomatis jadwal donasi rutin
 * karena adanya 3 tagihan berturut-turut yang kedaluwarsa tanpa pelunasan.
 *
 * @param {object} params
 * @param {string} params.donorName - Nama donatur
 * @param {string} params.programTitle - Judul program donasi
 * @param {number} [params.amount] - Nominal komitmen donasi
 * @param {string} [params.frequencyText] - Keterangan jadwal komitmen
 * @param {Array<{ invoiceId: string, amount?: number, status?: string, createdAt?: Date|string }>} [params.unpaidInvoices] - Daftar tagihan belum lunas
 * @param {string} params.resumeUrl - Tautan untuk mengaktifkan kembali jadwal di dashboard
 * @param {string} [params.logoUrl] - URL logo publik
 * @returns {string} Markup HTML email lengkap
 */
export function buildRoutinePausedDueToUnpaidEmailHtml({
  donorName,
  programTitle,
  amount = 0,
  frequencyText = "",
  unpaidInvoices = [],
  resumeUrl,
  logoUrl,
}) {
  const safeName = donorName && donorName !== "Hamba Allah" ? donorName.trim() : "Sahabat Kebaikan";

  const summaryItems = [{ label: "Program Donasi", value: programTitle }];
  if (Number(amount) > 0) {
    summaryItems.push({
      label: "Nominal Komitmen",
      value: formatRupiah(Number(amount)),
      isHighlight: true,
    });
  }
  if (frequencyText) {
    summaryItems.push({ label: "Jadwal Komitmen", value: frequencyText });
  }

  const buttonHtml = buildEmailCtaButton({
    text: "Kelola & Aktifkan Kembali Jadwal",
    url: resumeUrl,
    variant: "primary3d",
    showFallbackUrl: true,
  });

  const contentHtml = `
    ${buildEmailHeading("Jadwal Donasi Dijeda Sementara")}

    <p style="margin: 0 0 16px 0; font-size: 16px; color: #111827; line-height: 1.6; font-family: ${EMAIL_FONT_STACK};">
      Halo <span style="text-transform: uppercase;">${safeName}</span>,
    </p>

    <p style="margin: 0 0 16px 0; font-size: 16px; color: #111827; line-height: 1.6; font-family: ${EMAIL_FONT_STACK};">
      Jadwal donasi rutin Anda kami jeda sementara karena terdapat ${unpaidInvoices.length || 3} tagihan berturut-turut yang belum terselesaikan. Selama masa jeda, sistem tidak akan menerbitkan penagihan baru.
    </p>

    <p style="margin: 0 0 18px 0; font-size: 16px; color: #111827; line-height: 1.6; font-family: ${EMAIL_FONT_STACK};">
      Anda dapat mengaktifkan kembali atau memperbarui jadwal donasi kapan saja melalui menu <a href="${resumeUrl}">Dashboard Donatur</a> atau tombol berikut:
    </p>

    ${buttonHtml}

    <div style="margin-top: 22px;">
      ${buildEmailKeyValueTable(summaryItems)}
      ${buildUnpaidInvoicesTableHtml(unpaidInvoices)}
    </div>

    <p style="margin: 20px 0 0 0; font-size: 14px; color: #374151; line-height: 1.6; font-family: ${EMAIL_FONT_STACK};">
      Jazakumullah khairan katsiran atas niat tulus dan kebaikan yang senantiasa Anda titipkan melalui Yayasan Payung Berkah.
    </p>
  `.trim();

  return buildBaseEmailHtml({
    title: `Pemberitahuan Penjeda'an Jadwal Donasi Rutin: ${programTitle}`,
    contentHtml,
    logoUrl,
  });
}

