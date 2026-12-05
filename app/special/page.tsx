import SpecialSupplyPage from "@/components/SpecialSupplyPage";

export const metadata = { title: "특별공급 — 청약핏" };

export default function SpecialPage() {
  return (
    <>
      <header className="mb-8 border-b border-line pb-6">
        <h1 className="text-2xl font-bold text-brand sm:text-3xl">특별공급</h1>
        <p className="mt-2 text-sm text-muted">
          가점이 낮아도 신혼부부·생애최초·신생아 같은 자격이 있으면 따로 지원할 수 있어요. 내 유형에 맞는 공고와 지난 경쟁률을 보여 드려요.
        </p>
      </header>
      <SpecialSupplyPage />
    </>
  );
}
