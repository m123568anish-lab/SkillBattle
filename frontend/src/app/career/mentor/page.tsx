"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import MentorLayout from "@/components/mentor/MentorLayout";
import Link from "next/link";
import { careerService } from "@/services/career.service";

export default function MentorPage() {
    const [resumeId, setResumeId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;

        async function loadResume() {
            try {
                const resume = await careerService.getUserResume();
                if (isMounted) setResumeId(resume?.id ?? null);
            } catch {
                if (isMounted) setResumeId(null);
            } finally {
                if (isMounted) setLoading(false);
            }
        }

        loadResume();
        return () => {
            isMounted = false;
        };
    }, []);

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex min-h-[60vh] items-center justify-center text-center">
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
                </div>
            </DashboardLayout>
        );
    }

    if (!resumeId) {
        return (
            <DashboardLayout>
                <div className="flex min-h-[60vh] items-center justify-center text-center">
                    <div className="max-w-md rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-10 shadow-2xl">
                        <h1 className="text-2xl font-black text-[var(--text-primary)]">Upload a resume to meet your mentor</h1>
                        <p className="mt-3 text-sm text-[var(--text-secondary)]">Your AI mentor uses your resume to tailor interview guidance.</p>
                        <Link href="/career/resume" className="mt-6 inline-flex rounded-xl bg-[var(--accent)] px-5 py-3 font-bold text-[var(--text-on-accent)] shadow-lg hover:opacity-90 transition">Upload a resume</Link>
                    </div>
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
            <MentorLayout resumeId={resumeId} />
        </DashboardLayout>
    );
}