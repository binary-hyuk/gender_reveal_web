import { DateTextInput } from "@/shared/ui/DateTextInput";
import { ErrorMessage } from "@/shared/ui/ErrorMessage";
import { PredictButton } from "@/shared/ui/PredictButton";
import { GlassCard } from "@/shared/ui/GlassCard";
import {
  EMBRYO_TYPES,
  IMPLANTATION_ALGORITHMS,
  type DerivedDates,
  formatKoreanDate,
  type EmbryoType,
} from "../model/useImplantationPredictor";

interface Props {
  motherBirthDate: string;
  fatherBirthDate: string;
  implantationDate: string;
  embryoType: EmbryoType;
  preview: DerivedDates | null;
  error: string | null;
  onMotherBirthDateChange: (v: string) => void;
  onFatherBirthDateChange: (v: string) => void;
  onImplantationDateChange: (v: string) => void;
  onEmbryoTypeChange: (v: EmbryoType) => void;
  onPredict: () => void;
}

const TYPE_EXPLAIN: Record<EmbryoType, string> = {
  day5: "이식일 5일 전(채취일)을 수정일로 계산해요",
  day3: "이식일 3일 전(채취일)을 수정일로 계산해요",
  natural: "착상일 8~10일 전을 수정 추정 기간으로 잡아요",
};

function AlgorithmGrid({ title, items }: { title: string; items: { emoji: string; label: string }[] }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold text-brand-700">{title}</p>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
        {items.map((a) => (
          <div key={a.label} className="flex items-center gap-1.5 text-xs text-fg">
            <span className="text-sm leading-none">{a.emoji}</span>
            <span className="truncate">{a.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ImplantationPredictForm({
  motherBirthDate, fatherBirthDate, implantationDate, embryoType, preview, error,
  onMotherBirthDateChange, onFatherBirthDateChange, onImplantationDateChange, onEmbryoTypeChange,
  onPredict,
}: Props) {
  const total =
    IMPLANTATION_ALGORITHMS.conception.length + IMPLANTATION_ALGORITHMS.implantation.length;

  return (
    <div className="w-full max-w-sm space-y-5">
      <GlassCard className="px-5 py-5 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">부모 정보</p>
        <DateTextInput
          label="엄마 생년월일"
          hint="(양력)"
          value={motherBirthDate}
          onChange={onMotherBirthDateChange}
        />
        <DateTextInput
          label="아빠 생년월일"
          hint="(양력)"
          value={fatherBirthDate}
          onChange={onFatherBirthDateChange}
        />
      </GlassCard>

      <GlassCard className="px-5 py-5 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">이식 · 착상</p>

        <div className="space-y-1.5">
          <span className="block text-sm font-semibold text-fg">임신 유형</span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="임신 유형">
            {EMBRYO_TYPES.map((t) => {
              const active = embryoType === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onEmbryoTypeChange(t.key)}
                  className={[
                    "rounded-xl px-1 py-2.5 text-center transition-colors",
                    active ? "bg-brand-600 text-white shadow" : "glass text-fg-muted hover:bg-white/70",
                  ].join(" ")}
                >
                  <span className="block text-sm font-bold">{t.label}</span>
                  <span className={["block text-[10px] leading-tight mt-0.5", active ? "text-white/80" : "text-fg-subtle"].join(" ")}>
                    {t.hint}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-fg-subtle">{TYPE_EXPLAIN[embryoType]}</p>
        </div>

        <DateTextInput
          label={embryoType === "natural" ? "착상일" : "이식일"}
          hint="(양력)"
          value={implantationDate}
          onChange={onImplantationDateChange}
        />

        {preview && (
          <GlassCard variant="soft" className="px-3 py-3 space-y-1 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-fg-muted">수정 추정일</span>
              <span className="font-medium text-fg">
                {preview.conceptionStart === preview.conceptionEnd
                  ? formatKoreanDate(preview.conceptionStart)
                  : `${formatKoreanDate(preview.conceptionStart)} ~ ${formatKoreanDate(preview.conceptionEnd, { year: false })}`}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-fg-muted">출산 예정일 (추정)</span>
              <span className="font-medium text-fg">{formatKoreanDate(preview.dueDate)}</span>
            </div>
          </GlassCard>
        )}
      </GlassCard>

      <GlassCard variant="soft" className="px-4 py-4 space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
          🌱 한 번에 돌리는 예측 {total}종
        </p>
        <AlgorithmGrid title="수정 추정일 기준" items={IMPLANTATION_ALGORITHMS.conception} />
        <AlgorithmGrid title="착상일 기준" items={IMPLANTATION_ALGORITHMS.implantation} />
      </GlassCard>

      <ErrorMessage message={error} />

      <PredictButton onClick={onPredict}>착상일로 예측하기</PredictButton>
    </div>
  );
}
