import type { Metadata } from "next";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: "Campus Placement Preparation, Coding and Mock Tests",
  description: "Practise aptitude, coding and interview questions with company preparation paths, timed mock tests and worked answers for students.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Campus Placement Preparation, Coding and Mock Tests",
    description: "Practise aptitude, coding and interview questions with company preparation paths, timed mock tests and worked answers for students.",
    url: "/",
    type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Campus Placement Preparation, Coding and Mock Tests" }],
  },
};

export default function HomePage() {
  return <HomePageClient />;
}
