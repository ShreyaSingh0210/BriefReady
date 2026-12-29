import BriefReadyIntro from "./BriefReadyIntro";
export default function Opening({ next }: { next: () => void }) {
  return <BriefReadyIntro onCreateBrief={next} />;
}
