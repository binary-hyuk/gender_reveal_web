import { useRef } from "react";
import { RotateCcw } from "lucide-react";
import type { AiGender, MethodResult } from "@/features/ai-predict/model/useAiPredictor";
import { ShareButton } from "@/shared/ui/ShareButton";
import { GlassCard } from "@/shared/ui/GlassCard";
import { useBodyGenderTheme } from "@/shared/lib/useBodyGenderTheme";
import {
  EMBRYO_TYPES,
  formatKoreanDate,
  type ImplantationResult as Result,
} from "../model/useImplantationPredictor";

interface Props {
  result: Result;
  onReset: () => void;
}

const GENDER_CFG = {
  Boy:  { emoji: "👦", label: "아들이에요!", chip: "bg-blue-50 text-blue-700", text: "text-sky-600" },
  Girl: { emoji: "👧", label: "딸이에요!",   chip: "bg-pink-50 text-pink-700", text: "text-pink-600" },
} as const;

function MethodRow({ method, finalGender }: { method: MethodResult; finalGender: AiGender }) {
  const matches = method.available && method.gender === finalGender;
  return (
    <div
      className={[
        "flex items-start gap-3 rounded-xl px-4 py-3 glass-soft",
        method.available ? (matches ? "" : "opacity-60") : "opacity-40",
      ].join(" ")}
    >
      <span className="text-xl flex-shrink-0">{method.emoji}</span>
      <div className="flex-1 min-w-0">
        <span className="text-sm font-semibold text-fg">{method.name}</span>
        <div className="mt-1">
          {method.available ? (
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${GENDER_CFG[method.gender].chip}`}>
              {method.gender === "Boy" ? "👦 아들" : "👧 딸"}
            </span>
          ) : (
            <span className="text-xs text-fg-subtle">판정 불가</span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-fg-subtle leading-relaxed">{method.detail}</p>
      </div>
    </div>
  );
}

function MethodSection({ title, methods, finalGender }: { title: string; methods: MethodResult[]; finalGender: AiGender }) {
  const available = methods.filter((m) => m.available);
  const agree = available.filter((m) => m.gender === finalGender).length;
  return (
    <GlassCard className="px-5 py-4">
      <div className="mb-3 flex items-baseline justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">{title}</p>
        <p className="text-[11px] text-fg-subtle">{available.length}개 중 {agree}개 같은 결과</p>
      </div>
      <div className="space-y-2">
        {methods.map((m) => (
          <MethodRow key={m.key} method={m} finalGender={finalGender} />
        ))}
      </div>
    </GlassCard>
  );
}

export function ImplantationPredictResult({ result, onReset }: Props) {
  const cfg = GENDER_CFG[result.finalGender];
  const captureRef = useRef<HTMLDivElement>(null);
  useBodyGenderTheme(result.finalGender);

  const typeLabel = EMBRYO_TYPES.find((t) => t.key === result.embryoType)?.label ?? "";
  const isNatural = result.embryoType === "natural";
  const conceptionLabel =
    result.conceptionStart === result.conceptionEnd
      ? formatKoreanDate(result.conceptionStart)
      : `${formatKoreanDate(result.conceptionStart)} ~ ${formatKoreanDate(result.conceptionEnd, { year: false })}`;
  const boyPct = result.boyPercent.toFixed(1);
  const girlPct = (100 - result.boyPercent).toFixed(1);
  const isCloseCall = Math.abs(result.boyPercent - 50) < 2;
  const dateRows = [
    { label: isNatural ? "착상일" : `이식일 (${typeLabel})`, value: formatKoreanDate(result.implantationDate) },
    { label: "수정 추정일", value: conceptionLabel },
    { label: "출산 예정일 (추정)", value: formatKoreanDate(result.dueDate) },
  ];

  return (
    <div className="w-full max-w-sm space-y-4">
      <div ref={captureRef} className="space-y-4">
        <GlassCard variant="strong" className="p-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-fg-muted mb-3">
            🌱 착상일 종합 예측
          </p>
          <div className="text-7xl mb-3">{cfg.emoji}</div>
          <h2 className={`text-3xl font-extrabold ${cfg.text}`}>{cfg.label}</h2>

          <div className="mt-6 space-y-1.5">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-pink-200/80">
              <div className="h-full bg-sky-400" style={{ width: `${result.boyPercent}%` }} />
            </div>
            <div className="flex justify-between text-[11px] font-medium">
              <span className="text-sky-600">아들 기운 {boyPct}%</span>
              <span className="text-pink-600">딸 기운 {girlPct}%</span>
            </div>
            {isCloseCall && (
              <p className="pt-1 text-xs font-semibold text-fg-muted">
                ⚡ 초박빙! 아주 근소한 차이로 {result.finalGender === "Boy" ? "아들" : "딸"} 쪽이에요
              </p>
            )}
          </div>
        </GlassCard>

        <GlassCard variant="soft" className="px-6 py-5">
          <h3 className="mb-4 text-[11px] font-medium uppercase tracking-[0.15em] text-fg-subtle">
            날짜 계산
          </h3>
          <div className="space-y-3 text-sm">
            {dateRows.map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-4">
                <span className="text-fg-muted">{label}</span>
                <span className="text-right font-medium text-fg">{value}</span>
              </div>
            ))}
          </div>
        </GlassCard>

        <MethodSection title="수정 추정일 기준" methods={result.conceptionMethods} finalGender={result.finalGender} />
        <MethodSection title="착상일 기준" methods={result.implantationMethods} finalGender={result.finalGender} />

        <p className="text-center text-xs leading-relaxed text-fg-subtle">
          * 전통 예측법을 재미로 합산한 결과예요 😊<br />
          출산 예정일은 일반 계산식에 따른 추정치이니, 정확한 날짜는 담당 병원에서 확인하세요.
        </p>
      </div>

      <ShareButton
        targetRef={captureRef}
        title="착상일 종합 예측"
        text={`착상일 종합 예측 결과: ${cfg.label} (아들 기운 ${boyPct}%)`}
        filenamePrefix="implantation-prediction"
      />

      <button
        onClick={onReset}
        className="glass flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-medium text-fg-muted transition hover:bg-white/70 active:scale-[0.98]"
      >
        <RotateCcw size={15} strokeWidth={2} aria-hidden />
        다시 예측하기
      </button>
    </div>
  );
}
