"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  Award,
  Building,
  Check,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  Globe,
  GraduationCap,
  Layers,
  Link2,
  Loader2,
  Pencil,
  Sparkles,
  Swords,
  Target,
  Trophy,
  User,
} from "lucide-react";
import { profileService, type Profile } from "@/services/profile.service";
import { dashboardService } from "@/services/dashboard.service";
import { practiceService } from "@/services/practice.service";
import type {
  Achievement,
  DashboardStats,
  RecentActivity,
  SkillProgress,
} from "@/types/dashboard";
import { useAuthStore } from "@/store/authStore";
import { toast } from "react-hot-toast";
import ui from "@/components/student/CareerPages.module.css";
import ProfilePhotoChooser from "./ProfilePhotoChooser";

const defaultProfile: Profile = {
  full_name: "",
  email: "",
  total_xp: 0,
  level: 1,
  bio: "",
  avatar: "",
  college: "",
  branch: "",
  target_company: "",
  target_package: "",
  github: "",
  linkedin: "",
};

type ViewTab = "overview" | "skills" | "achievements";
type EditSection = "personal" | "education" | "career" | "social";

export default function ProfileForm() {
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [savedProfile, setSavedProfile] = useState<Profile>(defaultProfile);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [codingSummary, setCodingSummary] = useState<{
    solved: number;
    attempted: number;
    accuracy: number | null;
  } | null>(null);
  const [skillProgress, setSkillProgress] = useState<SkillProgress[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [hasProfileStats, setHasProfileStats] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<ViewTab>("overview");
  const [editSection, setEditSection] = useState<EditSection>("personal");

  const updateUserPartial = useAuthStore((s) => s.updateUserPartial);
  const authUser = useAuthStore((s) => s.user);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);
    setDashboardStats(null);
    setSkillProgress([]);
    setAchievements([]);
    setRecentActivity([]);
    setCodingSummary(null);
    setEditing(false);
    void dashboardService.getDashboard().then(data => {
      if (!active) return;
      setDashboardStats(data.stats);
      setSkillProgress(data.skill_progress ?? []);
      setAchievements(data.achievements ?? []);
      setRecentActivity(data.recent_activity ?? []);
    }).catch(() => { /* Keep unavailable statistics separate from zero. */ });
    void practiceService.summary().then(data => {
      if (active) setCodingSummary(data);
    }).catch(() => { /* The profile is still editable without coding statistics. */ });
    (async () => {
      try {
        const data = await profileService.getMyProfile();
        if (active) {
          setHasProfileStats(
            typeof data.total_xp === "number" && typeof data.level === "number"
          );
          const nextProfile = {
            ...defaultProfile,
            ...data,
            full_name: data.full_name || authUser?.full_name || "",
            email: data.email || authUser?.email || "",
            avatar: data.avatar || (authUser as any)?.avatar_url || "",
          };
          setProfile(nextProfile);
          setSavedProfile(nextProfile);

        }
      } catch (err: any) {
        if (active)
          setError(err?.response?.data?.detail || "Unable to load profile data.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authUser?.id]);

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      const updatedProfile = await profileService.updateProfile({
        full_name: profile.full_name,
        avatar: profile.avatar,
        bio: profile.bio,
        college: profile.college,
        branch: profile.branch,
        graduation_year: profile.graduation_year,
        target_company: profile.target_company,
        target_package: profile.target_package,
        github: profile.github,
        linkedin: profile.linkedin,
      });

      setProfile((current) => ({ ...current, ...updatedProfile }));
      setSavedProfile((current) => ({ ...current, ...updatedProfile }));

      updateUserPartial({
        full_name: profile.full_name,
        avatar: profile.avatar,
        avatar_url: profile.avatar,
      });

      toast.success("Profile updated successfully! ✨");
      setEditing(false);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to save profile changes.");
      toast.error("Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  }

  const handleCopyProfileLink = async () => {
    if (typeof window !== "undefined") {
      try {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Account link copied. Sign-in is required.");
      } catch { toast.error("Could not copy the link."); }
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-12 text-center shadow-xl">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-strong)]" />
        <p className="mt-4 text-sm font-semibold text-[var(--text-secondary)]">
          Loading your profile…
        </p>
      </div>
    );
  }

  if (error && !editing) return <div role="alert" className={ui.editor}>
    <p>We couldn’t load your profile.</p>
    <button onClick={()=>window.location.reload()}>Try again</button>
  </div>;
  const displayName = profile.full_name || authUser?.full_name || "Your profile";
  const username = profile.username || authUser?.username ? `@${profile.username || authUser?.username}` : profile.email || authUser?.email;
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "QB";

  // Real backend metrics (differentiating 0 from unavailable)
  const totalXP = dashboardStats?.xp !== undefined ? dashboardStats.xp : (hasProfileStats ? profile.total_xp : null);
  const level = dashboardStats?.level !== undefined ? dashboardStats.level : (hasProfileStats ? profile.level : (authUser?.level ?? null));
  const streak = dashboardStats?.streak !== undefined ? dashboardStats.streak : null;
  const battlesWon = dashboardStats?.battles_won !== undefined ? dashboardStats.battles_won : null;
  const problemsSolved = codingSummary?.solved ?? null;

  const fieldClassName =
    "min-h-12 w-full rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/30";

  const profileSteps = [
    { id: "personal", title: "Introduction", complete: Boolean(profile.full_name?.trim() && profile.bio?.trim()) },
    { id: "education", title: "Education", complete: Boolean(profile.college && profile.branch && profile.graduation_year) },
    { id: "career", title: "Target company", complete: Boolean(profile.target_company?.trim()) },
    { id: "social", title: "Portfolio links", complete: Boolean(profile.linkedin?.trim() || profile.github?.trim()) },
  ];
  const completed = profileSteps.filter(step => step.complete).length;
  function openEditor(section: EditSection) {
    setEditing(true);
    setEditSection(section);
    requestAnimationFrame(() => document.getElementById("profile-editor")?.scrollIntoView({ block: "start" }));
  }

  return (
    <div className={ui.profile}>
      <div className={ui.top}>
        <section aria-label="Profile identity header" className={ui.identity}>
          <div className={ui.person}>
            <button className={ui.avatar} type="button" aria-label="Change Profile Photo" onClick={()=>openEditor("personal")}>
              {profile.avatar?<Image alt="" src={profile.avatar} width={96} height={96} unoptimized/>:initials}
              <Pencil size={24}/>
            </button>
            <div><small>{username}</small><h2>{displayName}</h2>
              <span>Level {level??"—"}</span>
            </div>
          </div>
          <div className={ui.lines}>
            {profile.college && <p><Building size={16}/>{profile.college}</p>}
            {(profile.branch||profile.graduation_year)&&<p><GraduationCap size={16}/>{[profile.branch,profile.graduation_year&&"Class of "+profile.graduation_year].filter(Boolean).join(" · ")}</p>}
            {(profile.target_company||profile.target_package)&&<p><Target size={16}/>{[profile.target_company,profile.target_package].filter(Boolean).join(" · ")}</p>}
          </div>
          <div className={ui.actions}>
            <button type="button" onClick={()=>{if(editing){setProfile(savedProfile);setError(null);setEditing(false)}else openEditor("personal")}}>
              <Pencil size={16}/>{editing?"Cancel Editing":"Edit Profile"}
            </button>
            <button type="button" onClick={handleCopyProfileLink} title="Copy Profile Link"><Copy size={16}/>Copy link</button>
          </div>
        </section>
        {!editing && <section aria-label="Profile checklist" className={ui.checklist}>
          <div><h2>Profile checklist</h2><b>{completed} / 4</b></div>
          <progress aria-label="Completed profile sections" value={completed} max={4}/>
          {profileSteps.map(step=><button key={step.id} onClick={()=>openEditor(step.id as EditSection)}>
            {step.complete?<Check size={16}/>:<Pencil size={15}/>}
            {step.title}<span>{step.complete?"Edit":"Add"}</span><ChevronRight size={15}/>
          </button>)}
        </section>}
        {!editing && <section aria-label="Profile metrics overview" className={ui.metrics}>
          {([
            [Trophy,"Total XP",totalXP],[Code2,"Coding Solved",problemsSolved],
            [Swords,"Battles Won",battlesWon],[Flame,"Daily Streak",streak]
          ] as const).map(([Icon,title,value])=><div key={title}>
            <Icon size={18}/><b>{value?.toLocaleString()??"—"}</b><span>{title}</span>
          </div>)}
        </section>}
      </div>
      {/* 3. Editing Mode Interface or Tabbed Portfolio View */}
      {editing ? (
        <section
          id="profile-editor"
          aria-label="Edit Profile Details"
          className={ui.editor}
        >
          {/* Edit Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                Edit Profile Information
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Update your education, goals, and technical links.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setProfile(savedProfile);
                  setEditing(false);
                }}
                className="rounded-xl border border-[var(--border-default)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--text-on-accent)] shadow-[0_0_12px_rgba(216,255,62,0.3)] transition hover:bg-[var(--accent-strong)] disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check size={13} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Section Picker Pills */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { id: "personal", label: "Personal Info", icon: User },
              { id: "education", label: "Education", icon: GraduationCap },
              { id: "career", label: "Career Goals", icon: Target },
              { id: "social", label: "Social Links", icon: Link2 },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={editSection===id} onClick={() => setEditSection(id as EditSection)}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                  editSection === id
                    ? "border-[var(--accent)] bg-[var(--wash)] text-[var(--accent-strong)]"
                    : "border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)]/30"
                }`}
              >
                <Icon size={16} />
                <span className="text-xs font-bold">{label}</span>
              </button>
            ))}
          </div>

          {/* Section Form Inputs */}
          <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 sm:p-6">
            {editSection === "personal" && (
              <div className="space-y-4">
                <ProfilePhotoChooser
                  currentAvatar={profile.avatar}
                  fullName={profile.full_name || "User"}
                  onAvatarUpdated={(newUrl) => {
                    setProfile((current) => ({ ...current, avatar: newUrl }));
                    setSavedProfile((current) => ({ ...current, avatar: newUrl }));
                  }}
                />

                <div className="grid gap-4 sm:grid-cols-2 pt-2">
                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Full Name
                    </label>
                    <input
                      type="text"
                      aria-label="Full Name"
                      placeholder="e.g., Alex Johnson"
                      value={profile.full_name ?? ""}
                      onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                      className={fieldClassName}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Email Address (Read-only)
                    </label>
                    <input
                      aria-label="Email Address"
                      disabled
                      value={profile.email ?? ""}
                      className={`${fieldClassName} cursor-not-allowed opacity-60`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Bio & Professional Headline
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Describe your technical background, coding interests, and placement aspirations..."
                    value={profile.bio ?? ""}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    className={`${fieldClassName} resize-none`}
                  />
                </div>
              </div>
            )}

            {editSection === "education" && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="profile-college" className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      College / University
                    </label>
                    <input
                      id="profile-college"
                      type="text"
                      placeholder="e.g., IIT Bombay, NIT Surathkal, VIT"
                      value={profile.college ?? ""}
                      onChange={(e) => setProfile({ ...profile, college: e.target.value })}
                      className={fieldClassName}
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-branch" className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Branch / Department
                    </label>
                    <input
                      id="profile-branch"
                      type="text"
                      placeholder="e.g., Computer Science & Engineering"
                      value={profile.branch ?? ""}
                      onChange={(e) => setProfile({ ...profile, branch: e.target.value })}
                      className={fieldClassName}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-graduation-year" className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Graduation Year
                  </label>
                  <input
                    id="profile-graduation-year"
                    type="number"
                    min={2023}
                    max={2032}
                    placeholder="e.g., 2026"
                    value={profile.graduation_year ?? ""}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        graduation_year: e.target.value
                          ? parseInt(e.target.value, 10)
                          : undefined,
                      })
                    }
                    className={fieldClassName}
                  />
                </div>
              </div>
            )}

            {editSection === "career" && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Target Company
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Google, Microsoft, Atlassian, Razorpay"
                      value={profile.target_company ?? ""}
                      onChange={(e) =>
                        setProfile({ ...profile, target_company: e.target.value })
                      }
                      className={fieldClassName}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Target CTC / Package
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., 24 LPA, $140k"
                      value={profile.target_package ?? ""}
                      onChange={(e) =>
                        setProfile({ ...profile, target_package: e.target.value })
                      }
                      className={fieldClassName}
                    />
                  </div>
                </div>
              </div>
            )}

            {editSection === "social" && (
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    GitHub Profile
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-3.5 font-mono text-sm text-[var(--text-muted)]">
                      github.com/
                    </span>
                    <input
                      type="text"
                      placeholder="username"
                      value={profile.github ?? ""}
                      onChange={(e) => setProfile({ ...profile, github: e.target.value })}
                      className={`${fieldClassName} pl-32 font-mono`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    LinkedIn Profile
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-3.5 font-mono text-sm text-[var(--text-muted)]">
                      linkedin.com/in/
                    </span>
                    <input
                      type="text"
                      placeholder="profile-id"
                      value={profile.linkedin ?? ""}
                      onChange={(e) => setProfile({ ...profile, linkedin: e.target.value })}
                      className={`${fieldClassName} pl-40 font-mono`}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-bold text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Save Button */}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-3 font-bold text-[var(--text-on-accent)] shadow-[0_0_20px_rgba(216,255,62,0.3)] transition hover:bg-[var(--accent-strong)] disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Saving profile changes...</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>Save & Publish Profile</span>
              </>
            )}
          </button>
        </section>
      ) : (
        /* Read-Only Portfolio View with Tabs */
        <div className="space-y-6">
          {/* Tab Navigation */}
          <div className="grid grid-cols-3 items-stretch gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5">
            {[
              { id: "overview", label: "Overview", icon: User },
              { id: "skills", label: "Skill results", icon: Layers },
              { id: "achievements", label: "My activity", icon: Award },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={viewTab === id}
                onClick={() => setViewTab(id as ViewTab)}
                className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-xs font-bold transition sm:flex-row sm:gap-2 sm:px-4 ${
                  viewTab === id
                    ? "border border-[var(--accent)]/30 bg-[var(--wash)] text-[var(--accent-strong)] shadow-sm"
                    : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Tab 1: Overview & Experience */}
          {viewTab === "overview" && (
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
              {/* Left Column: Bio & Academic Credentials */}
              <div className="space-y-6">
                {/* Professional Bio */}
                <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-xl">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)]">
                    <FileText size={14} /> Professional Bio
                  </h3>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                    {profile.bio || (
                      <span className="italic text-[var(--text-muted)]">
                        No bio provided yet. Click &quot;Edit Profile&quot; to introduce yourself to campus recruiters and fellow duelists.
                      </span>
                    )}
                  </p>
                </div>

                {/* Academic Credentials */}
                <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-xl">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)]">
                    <GraduationCap size={14} /> Academic Background
                  </h3>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Institution / University
                      </p>
                      <p className="mt-1 font-bold text-sm text-[var(--text-primary)]">
                        {profile.college || "Not specified"}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Major / Branch
                      </p>
                      <p className="mt-1 font-bold text-sm text-[var(--text-primary)]">
                        {profile.branch || "Not specified"}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Graduation Cohort
                      </p>
                      <p className="mt-1 font-mono font-bold text-sm text-[var(--text-primary)]">
                        {profile.graduation_year ? `Class of ${profile.graduation_year}` : "Not specified"}
                      </p>
                    </div>

                  </div>
                </div>
              </div>

              {/* Right Column: Career Target & Social Connections */}
              <div className="space-y-6">
                {/* Career Goals Card */}
                <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 shadow-xl">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)]">
                    <Target size={14} /> Career Ambitions
                  </h3>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Dream Organization
                      </p>
                      <p className="mt-1 font-bold text-base text-[var(--text-primary)]">
                        {profile.target_company || "Not specified"}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Target Package
                      </p>
                      <p className="mt-1 font-mono font-bold text-base text-emerald-400">
                        {profile.target_package || "Not specified"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Social & Developer Handles */}
                <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 shadow-xl">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)]">
                    <Link2 size={14} /> Connected Profiles
                  </h3>

                  <div className="mt-4 space-y-2.5">
                    {profile.github ? (
                      <a
                        href={profile.github.startsWith("http") ? profile.github : `https://github.com/${profile.github}`}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 transition hover:border-[var(--accent)]/40 hover:bg-[var(--surface-subtle)]"
                      >
                        <span className="flex items-center gap-2.5 text-xs font-mono font-bold text-[var(--text-primary)]">
                          <Code2 size={16} className="text-[var(--accent-strong)]" />
                          github.com/{profile.github.replace(/https?:\/\/github\.com\//, "")}
                        </span>
                        <ExternalLink size={13} className="text-[var(--text-muted)] group-hover:text-[var(--accent-strong)]" />
                      </a>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-[var(--border-default)] p-3.5 text-xs text-[var(--text-muted)]">
                        No GitHub profile linked
                      </div>
                    )}

                    {profile.linkedin ? (
                      <a
                        href={profile.linkedin.startsWith("http") ? profile.linkedin : `https://linkedin.com/in/${profile.linkedin}`}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 transition hover:border-cyan-500/40 hover:bg-[var(--surface-subtle)]"
                      >
                        <span className="flex items-center gap-2.5 text-xs font-mono font-bold text-[var(--text-primary)]">
                          <Globe size={16} className="text-cyan-400" />
                          linkedin.com/in/{profile.linkedin.replace(/https?:\/\/.*linkedin\.com\/in\//, "")}
                        </span>
                        <ExternalLink size={13} className="text-[var(--text-muted)] group-hover:text-cyan-400" />
                      </a>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-[var(--border-default)] p-3.5 text-xs text-[var(--text-muted)]">
                        No LinkedIn profile linked
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Verified Skills */}
          {viewTab === "skills" && (
            <div className="space-y-6">
              <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">
                      Assessment results
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Calculated from your practice submissions, battle victories, and code test-runs.
                    </p>
                  </div>
                  <Link
                    href="/practice"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--wash)] px-3 py-1.5 font-mono text-xs font-bold text-[var(--accent-strong)] hover:bg-[var(--wash)]"
                  >
                    <span>Practice More</span>
                    <ChevronRight size={13} />
                  </Link>
                </div>

                {skillProgress.length > 0 ? (
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {skillProgress.map((skill) => (
                      <div
                        key={skill.subject}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[var(--text-primary)]">
                            {skill.subject}
                          </span>
                          <span className="font-mono font-bold text-[var(--accent-strong)]">
                            {skill.accuracy_percent}% accuracy
                          </span>
                        </div>
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent)] shadow-[0_0_8px_rgba(216,255,62,0.3)] transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(0, skill.accuracy_percent))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-default)] p-8 text-center">
                    <Layers className="h-8 w-8 text-[var(--text-muted)]" />
                    <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">
                      No assessment results available
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Solve questions in the practice catalog or compete in battles to track skill progress.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Honors & Activity */}
          {viewTab === "achievements" && (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Unlocked Badges */}
              <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-xl">
                <h3 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                  <Award size={17} className="text-amber-400" />
                  Unlocked Achievements & Badges
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Milestones earned through competitive coding consistency.
                </p>

                {achievements.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {achievements.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4"
                      >
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 font-bold">
                          ★
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-sm text-[var(--text-primary)]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-6 rounded-2xl border border-dashed border-[var(--border-default)] p-6 text-center text-xs text-[var(--text-muted)]">
                    No achievements recorded yet.
                  </div>
                )}
              </div>

              {/* Recent Activity Log */}
              <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-xl">
                <h3 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                  <Activity size={17} className="text-[var(--accent-strong)]" />
                  Recent Activity Stream
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Your latest duels, problem solves, and XP gains.
                </p>

                {recentActivity.length > 0 ? (
                  <div className="mt-4 space-y-2.5">
                    {recentActivity.map((activity, index) => (
                      <div
                        key={`${activity.activity_date}-${index}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs"
                      >
                        <span className="truncate font-semibold text-[var(--text-secondary)]">
                          {activity.activity_type}
                        </span>
                        <span className="font-mono font-bold text-[var(--accent-strong)]">
                          +{activity.xp_earned} XP
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-6 rounded-2xl border border-dashed border-[var(--border-default)] p-6 text-center text-xs text-[var(--text-muted)]">
                    No recent activity recorded.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
