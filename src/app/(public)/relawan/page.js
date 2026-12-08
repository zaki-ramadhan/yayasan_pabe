import Image from "next/image";
import { VolunteerForm } from "@/components/modules/VolunteerForm";
import { VolunteerPerksList } from "@/components/volunteer/VolunteerPerksList";
import { PageHeader } from "@/components/shared/PageHeader";

export const metadata = {
  title: "Daftar Relawan Aksi Sosial & Kemanusiaan",
  description:
    "Gabung menjadi relawan aksi kemanusiaan, santunan anak yatim, dan pendampingan lansia dhuafa bersama Yayasan Payung Berkah di Jakarta Timur.",
  keywords: [
    "daftar relawan",
    "relawan sosial jakarta timur",
    "cara daftar relawan sosial kemanusiaan",
    "volunteer yayasan anak yatim",
  ],
  alternates: {
    canonical: "/relawan",
  },
};

export default function RelawanPage() {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <div className="lg:col-span-5 space-y-5 sm:space-y-6">
          <div className="relative w-full h-36 sm:h-44 rounded-xl sm:rounded-2xl overflow-hidden border border-slate-200 shadow-2xs bg-slate-100 pointer-events-none select-none">
            <Image
              src="/img/banners/covers/volunteer-cover.webp"
              alt="Relawan Yayasan Payung Berkah"
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover pointer-events-none select-none"
              draggable={false}
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent pointer-events-none select-none" />
          </div>

          <PageHeader title="Gabung Menjadi Relawan" />

          <VolunteerPerksList />
        </div>

        <div className="lg:col-span-7">
          <VolunteerForm />
        </div>
      </div>
    </main>
  );
}

