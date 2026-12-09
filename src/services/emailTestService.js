import { isDeveloperEmail } from "@/lib/infrastructureConstants";
import {
  getEmailConfig,
  sendAccountActivationEmail,
  sendCareerApplicationEmail,
  sendCareerRejectionEmail,
  sendCareerShortlistEmail,
  sendDonationAdminAlertEmail,
  sendDonationReceiptEmail,
  sendPasswordResetEmail,
  sendRoutineCompletionEmail,
  sendRoutineDonationEmail,
  sendRoutinePausedDueToUnpaidEmail,
  sendRoutineRolloverEmail,
  sendVolunteerApprovedEmail,
  sendVolunteerRegistrationEmail,
  sendVolunteerRejectionEmail,
} from "@/services/emailService";

export const EMAIL_TEST_CATALOG = Object.freeze([
  {
    key: "account-activation",
    category: "Autentikasi",
    label: "Aktivasi Akun",
    description: "Tautan verifikasi email pendaftar baru.",
  },
  {
    key: "password-reset",
    category: "Autentikasi",
    label: "Reset Kata Sandi",
    description: "Instruksi & tautan lupa kata sandi.",
  },
  {
    key: "donation-receipt",
    category: "Donasi & Rutin",
    label: "Kuitansi Donasi",
    description: "Bukti transaksi resmi setelah pelunasan.",
  },
  {
    key: "donation-admin-alert",
    category: "Donasi & Rutin",
    label: "Alert Admin Donasi",
    description: "Notifikasi transaksi masuk untuk pengurus.",
  },
  {
    key: "routine-invoice",
    category: "Donasi & Rutin",
    label: "Invoice Donasi Rutin",
    description: "Tagihan atau pengingat jadwal donasi rutin.",
  },
  {
    key: "routine-completion",
    category: "Donasi & Rutin",
    label: "Penutupan Donasi Rutin",
    description: "Apresiasi saat program donasi rutin selesai.",
  },
  {
    key: "routine-rollover",
    category: "Donasi & Rutin",
    label: "Pengalihan Donasi Rutin",
    description: "Info pengalihan otomatis ke program baru.",
  },
  {
    key: "routine-paused",
    category: "Donasi & Rutin",
    label: "Jeda Donasi Rutin",
    description: "Pemberitahuan jeda akibat 3 tagihan belum lunas.",
  },
  {
    key: "volunteer-registration",
    category: "Relawan",
    label: "Konfirmasi Daftar Relawan",
    description: "Tanda terima berkas pendaftaran relawan.",
  },
  {
    key: "volunteer-approved",
    category: "Relawan",
    label: "Relawan Disetujui",
    description: "Pemberitahuan penerimaan & tautan ID relawan.",
  },
  {
    key: "volunteer-rejected",
    category: "Relawan",
    label: "Relawan Ditolak",
    description: "Pemberitahuan pendaftaran relawan belum diterima.",
  },
  {
    key: "career-application",
    category: "Karier",
    label: "Konfirmasi Lamaran Kerja",
    description: "Tanda terima berkas lamaran kandidat.",
  },
  {
    key: "career-shortlist",
    category: "Karier",
    label: "Pelamar Lolos Seleksi",
    description: "Pemberitahuan kandidat masuk tahap shortlist.",
  },
  {
    key: "career-rejected",
    category: "Karier",
    label: "Lamaran Belum Lolos",
    description: "Pemberitahuan hasil seleksi kandidat.",
  },
]);

function getAppBaseUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function buildTestSenderMap(to, baseUrl) {
  const sampleDate = new Date();
  return {
    "account-activation": () =>
      sendAccountActivationEmail({
        to,
        name: "Developer Tester",
        activationUrl: `${baseUrl}/auth/activate?token=sample-test-token`,
      }),
    "password-reset": () =>
      sendPasswordResetEmail({
        to,
        name: "Developer Tester",
        resetUrl: `${baseUrl}/reset-password?token=sample-test-token`,
      }),
    "donation-receipt": () =>
      sendDonationReceiptEmail({
        to,
        donorName: "Developer Tester",
        programTitle: "Beasiswa Pendidikan Anak Yatim (Test)",
        amount: 150000,
        invoiceId: "INV-TEST-001",
        paidAt: sampleDate,
        paymentChannelName: "QRIS",
        prayer: "Semoga membawa keberkahan bagi anak-anak yatim.",
        actionUrl: `${baseUrl}/donasi/sukses?invoice=INV-TEST-001`,
        donationType: "CAMPAIGN",
      }),
    "donation-admin-alert": () =>
      sendDonationAdminAlertEmail({
        to,
        invoiceId: "INV-TEST-001",
        donorName: "Developer Tester",
        programTitle: "Beasiswa Pendidikan Anak Yatim (Test)",
        amount: 150000,
        paymentChannelName: "QRIS",
        paidAt: sampleDate,
        donationType: "CAMPAIGN",
        adminDashboardUrl: `${baseUrl}/admin/transaksi`,
      }),
    "routine-invoice": () =>
      sendRoutineDonationEmail({
        to,
        donorName: "Developer Tester",
        programTitle: "Santunan Rutin Bulanan Yatim (Test)",
        amount: 100000,
        frequencyText: "Setiap Bulan",
        invoiceId: "RTN-TEST-001",
        actionUrl: `${baseUrl}/donatur/donasi-rutin`,
        routineType: "AUTO_DONATION",
      }),
    "routine-completion": () =>
      sendRoutineCompletionEmail({
        to,
        donorName: "Developer Tester",
        programTitle: "Santunan Rutin Bulanan Yatim (Test)",
        catalogUrl: `${baseUrl}/program`,
      }),
    "routine-rollover": () =>
      sendRoutineRolloverEmail({
        to,
        donorName: "Developer Tester",
        oldProgramTitle: "Program Lama (Test)",
        newProgramTitle: "Program Pengganti (Test)",
        actionUrl: `${baseUrl}/donatur/donasi-rutin`,
      }),
    "routine-paused": () =>
      sendRoutinePausedDueToUnpaidEmail({
        to,
        donorName: "Developer Tester",
        programTitle: "Santunan Rutin Bulanan Yatim (Test)",
        amount: 100000,
        frequencyText: "Setiap Bulan",
        unpaidInvoices: [
          {
            invoiceId: "RTN-TEST-2026-03",
            amount: 100000,
            status: "EXPIRED",
            createdAt: new Date(sampleDate.getTime() - 7 * 86400000),
          },
          {
            invoiceId: "RTN-TEST-2026-02",
            amount: 100000,
            status: "EXPIRED",
            createdAt: new Date(sampleDate.getTime() - 37 * 86400000),
          },
          {
            invoiceId: "RTN-TEST-2026-01",
            amount: 100000,
            status: "EXPIRED",
            createdAt: new Date(sampleDate.getTime() - 67 * 86400000),
          },
        ],
        resumeUrl: `${baseUrl}/donatur/donasi-rutin`,
      }),
    "volunteer-registration": () =>
      sendVolunteerRegistrationEmail({
        to,
        name: "Developer Tester",
        city: "Jakarta Timur",
        interest: "Pendidikan & TPA",
        statusUrl: `${baseUrl}/relawan`,
      }),
    "volunteer-approved": () =>
      sendVolunteerApprovedEmail({
        to,
        name: "Developer Tester",
        volunteerId: "REL-TEST-001",
        validationUrl: `${baseUrl}/relawan/verifikasi/REL-TEST-001`,
      }),
    "volunteer-rejected": () =>
      sendVolunteerRejectionEmail({
        to,
        name: "Developer Tester",
        interest: "Pendidikan & TPA",
      }),
    "career-application": () =>
      sendCareerApplicationEmail({
        to,
        name: "Developer Tester",
        position: "Staf Program Sosial (Test)",
        department: "Program",
      }),
    "career-shortlist": () =>
      sendCareerShortlistEmail({
        to,
        name: "Developer Tester",
        position: "Staf Program Sosial (Test)",
        department: "Program",
      }),
    "career-rejected": () =>
      sendCareerRejectionEmail({
        to,
        name: "Developer Tester",
        position: "Staf Program Sosial (Test)",
        department: "Program",
      }),
  };
}

/**
 * Mengambil status konfigurasi provider email tanpa mengekspos API key.
 * @returns {{ resendConfigured: boolean, brevoConfigured: boolean, resendFrom: string, brevoFrom: string }}
 */
export function getEmailTestProviderStatus() {
  const { resendApiKey, brevoApiKey, resendFromEmail, brevoFromEmail } = getEmailConfig();
  return {
    resendConfigured: Boolean(resendApiKey),
    brevoConfigured: Boolean(brevoApiKey),
    resendFrom: resendFromEmail,
    brevoFrom: brevoFromEmail,
  };
}

/**
 * Mengirim email uji coba ke alamat developer yang ter-whitelist.
 * @param {{ templateKey: string, to: string }} params
 */
export async function sendTestEmailByKey({ templateKey, to }) {
  const cleanTo = typeof to === "string" ? to.trim().toLowerCase() : "";
  if (!isDeveloperEmail(cleanTo)) {
    throw new Error("Alamat tujuan hanya diizinkan untuk email developer terdaftar.");
  }

  const senderMap = buildTestSenderMap(cleanTo, getAppBaseUrl());
  const triggerFn = senderMap[templateKey];
  if (!triggerFn) {
    throw new Error("Template email uji coba tidak ditemukan.");
  }

  const result = await triggerFn();
  return {
    templateKey,
    to: cleanTo,
    provider: result?.provider || (result?.simulated ? "simulated" : "unknown"),
    failover: Boolean(result?.failover),
    simulated: Boolean(result?.simulated),
    id: result?.id || null,
  };
}

