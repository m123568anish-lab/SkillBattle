"use client";

import ui from "@/components/student/CareerPages.module.css";
import Link from "next/link";
import { Settings, Map } from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ProfileForm from "@/components/profile/ProfileForm";

export default function ProfilePage() {
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-10">
        <header className={ui.bar}>
          <h1>Profile &amp; Portfolio</h1>
          <nav aria-label="Profile shortcuts">
            <Link href="/career/roadmap">
              <Map size={17} />
              Roadmap
            </Link>
            <Link href="/settings" aria-label="Account Settings">
              <Settings size={17} />
              Settings
            </Link>
          </nav>
        </header>
        <ProfileForm />
      </div>
    </DashboardLayout>
  );
}
