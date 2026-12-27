import { Lessons } from "@/app/components/lessons";
import { env } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "編み方動画" };

export default function LessonPage() {
  const base = env().VIDEO_BASE_URL || "";
  return <div className="frame shop-page"><Lessons videoBase={base.startsWith("https://") ? base.replace(/\/$/, "") : ""} /></div>;
}
