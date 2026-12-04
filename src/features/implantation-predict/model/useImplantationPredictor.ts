import { useState } from "react";
import {
  runAllMethodsOverRange,
  type AiCategory,
  type AiGender,
  type MethodResult,
} from "@/features/ai-predict/model/useAiPredictor";
import { predictByLunarZodiac } from "@/features/lunar-zodiac-predict/model/useLunarZodiacPredictor";
import { predictByPlanetaryWeekday } from "@/features/planetary-weekday-predict/model/usePlanetaryWeekdayPredictor";
import { fallbackTieBreaker, midpointIso } from "@/shared/lib/dateRangePrediction";
import { usePersistedState } from "@/shared/lib/usePersistedState";
import { addHistory } from "@/shared/lib/predictionHistory";

// ============================================================
// 착상일 종합 예측
// - 입력: 엄마·아빠 생년월일 + 이식(착상)일 + 임신 유형
// - 이식(착상)일에서 수정일을 거꾸로 계산한 뒤, AI 종합 예측의
//   날짜 기반 알고리즘을 그 수정 추정일(기간)에 전부 돌린다.
// - 여기에 "착상일 그 자체"의 달 별자리·행성 요일을 더해 최종 판정.
// ============================================================

export type EmbryoType = "day5" | "day3" | "natural";

export const EMBRYO_TYPES: { key: EmbryoType; label: string; hint: string }[] = [
  { key: "day5",    label: "5일 배아", hint: "시험관 · 포배기 이식" },
  { key: "day3",    label: "3일 배아", hint: "시험관 · 분할기 이식" },
  { key: "natural", label: "자연 임신", hint: "착상일 기준" },
];

interface EmbryoRule {
  /** 이식(착상)일에서 수정일까지 거슬러 올라가는 일수 [가까운 쪽, 먼 쪽] */
  daysBack: [number, number];
  /** 이식(착상)일 → 출산 예정일까지 일수 */
  daysToDue: number;
}

/**
 * - 5일 배아: 채취(수정)일 +5일에 이식. 이식일 = 임신 2주 5일 → 예정일 = 이식일 +261일
 * - 3일 배아: 채취(수정)일 +3일에 이식. 이식일 = 임신 2주 3일 → 예정일 = 이식일 +263일
 * - 자연 임신: 배란(수정) 후 8~10일에 착상하는 경우가 가장 많음 → 수정일을 3일 기간으로 추정.
 *   예정일은 중간값(9일 전 수정) + 266일 = 착상일 +257일
 */
const EMBRYO_RULES: Record<EmbryoType, EmbryoRule> = {
  day5:    { daysBack: [5, 5],  daysToDue: 261 },
  day3:    { daysBack: [3, 3],  daysToDue: 263 },
  natural: { daysBack: [8, 10], daysToDue: 257 },
};

/** 착상일 기준 알고리즘 가중치. 유저에게 노출 금지. */
const IMPLANTATION_SCORES = {
  implantZodiac: 35,
  implantWeekday: 20,
} as const;

/** 반구는 한국 기준(북반구)으로 고정해 히포크라테스까지 포함 */
const AUTO_CATEGORIES = new Set<AiCategory>(["hippocrates"]);

/** 화면에 보여줄 자동 실행 알고리즘 목록 (runImplantationPrediction 과 동기화) */
export const IMPLANTATION_ALGORITHMS = {
  conception: [
    { emoji: "🏮", label: "중국 황실달력" },
    { emoji: "🗿", label: "마야식" },
    { emoji: "☯️", label: "주역 49법" },
    { emoji: "🩸", label: "혈액 갱신법" },
    { emoji: "🌙", label: "달 별자리" },
    { emoji: "✖️", label: "Gr-ai 오행천문" },
    { emoji: "🎴", label: "집시 생월법" },
    { emoji: "🌍", label: "행성 요일" },
    { emoji: "🌬️", label: "히포크라테스" },
  ],
  implantation: [
    { emoji: "🌱", label: "착상 달 별자리" },
    { emoji: "🪐", label: "착상 행성 요일" },
  ],
};

/** YYYY-MM-DD 에 일수를 더한 YYYY-MM-DD (타임존 영향 없게 UTC로 계산) */
export function shiftIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export interface DerivedDates {
  conceptionStart: string;
  conceptionEnd: string;
  dueDate: string;
}

/** 이식(착상)일 + 유형 → 수정 추정 기간, 출산 예정일 */
export function deriveDates(implantationIso: string, type: EmbryoType): DerivedDates {
  const rule = EMBRYO_RULES[type];
  return {
    conceptionStart: shiftIso(implantationIso, -rule.daysBack[1]),
    conceptionEnd: shiftIso(implantationIso, -rule.daysBack[0]),
    dueDate: shiftIso(implantationIso, rule.daysToDue),
  };
}

export interface ImplantationResult extends DerivedDates {
  finalGender: AiGender;
  /** 가중 합산 기준 아들 쪽 비율 (0~100, 소수 첫째 자리) */
  boyPercent: number;
  embryoType: EmbryoType;
  implantationDate: string;
  conceptionMethods: MethodResult[];
  implantationMethods: MethodResult[];
}

/** 순수 함수: 입력값 → 종합 예측 결과 */
export function runImplantationPrediction(
  motherBirthIso: string,
  fatherBirthIso: string,
  implantationIso: string,
  embryoType: EmbryoType,
): ImplantationResult {
  const derived = deriveDates(implantationIso, embryoType);

  // ① 수정 추정일(기간)에 AI 종합 예측의 날짜 기반 알고리즘 전부 실행
  const runOver = (startIso: string, endIso: string) =>
    runAllMethodsOverRange(
      new Date(motherBirthIso), startIso, endIso, new Date(fatherBirthIso),
      "A", "A", "", "",            // 혈액형·이름 — 이 페이지에선 쓰지 않음
      "", true, "", "E",           // 거주지·반구(북반구)·생리일·방위
      "", "", "", "", "",          // 집 방향·층수·MBTI·이모티콘
      "STABLE", 5,                 // CBR 기운·직감수 — 해당 카테고리 꺼져 있어 미사용
      AUTO_CATEGORIES,
    );
  const base = runOver(derived.conceptionStart, derived.conceptionEnd);

  // 기간 모드(자연 임신)에선 detail 은 중간일 기준인데 판정은 기간 가중 합산이라,
  // 둘이 엇갈리는 항목엔 그 사실을 덧붙여 "수성(여성) → 아들" 같은 혼동을 막는다.
  let conceptionMethods = base.methods;
  if (derived.conceptionStart !== derived.conceptionEnd) {
    const midIso = midpointIso(derived.conceptionStart, derived.conceptionEnd);
    const midOnly = runOver(midIso, midIso).methods;
    conceptionMethods = base.methods.map((m, i) => {
      const single = midOnly[i];
      if (!m.available || !single?.available || single.gender === m.gender) return m;
      return { ...m, detail: `${m.detail} · 수정 추정 기간 전체로 보면 → ${m.gender === "Boy" ? "아들" : "딸"}` };
    });
  }

  // ② 착상일 그 자체를 읽는 알고리즘
  const implantDate = new Date(implantationIso);
  const zodiac = predictByLunarZodiac(implantDate);
  const weekday = predictByPlanetaryWeekday(implantationIso);
  const implantationMethods: MethodResult[] = [
    {
      key: "implantZodiac",
      name: "착상 달 별자리",
      emoji: "🌱",
      gender: zodiac.gender,
      score: IMPLANTATION_SCORES.implantZodiac,
      detail: `착상일 달이 ${zodiac.moonSignKo}(${zodiac.moonSign})에 → ${zodiac.isMaleSign ? "남성" : "여성"} 별자리`,
      available: true,
    },
    {
      key: "implantWeekday",
      name: "착상 행성 요일",
      emoji: "🪐",
      gender: weekday.gender,
      score: IMPLANTATION_SCORES.implantWeekday,
      detail: `착상일 ${weekday.dayName} → ${weekday.planetEmoji} ${weekday.planetName} (${weekday.gender === "Boy" ? "남성 행성" : "여성 행성"})`,
      available: true,
    },
  ];

  let boyScore = base.boyScore;
  let girlScore = base.girlScore;
  for (const m of implantationMethods) {
    if (m.gender === "Boy") boyScore += m.score;
    else girlScore += m.score;
  }

  const finalGender: AiGender =
    boyScore === girlScore
      ? fallbackTieBreaker(implantationIso)
      : boyScore > girlScore ? "Boy" : "Girl";
  const total = boyScore + girlScore;

  return {
    ...derived,
    finalGender,
    boyPercent: total === 0 ? 50 : Math.round((boyScore / total) * 1000) / 10,
    embryoType,
    implantationDate: implantationIso,
    conceptionMethods,
    implantationMethods,
  };
}

export interface ImplantationPredictState {
  motherBirthDate: string;
  fatherBirthDate: string;
  implantationDate: string;
  embryoType: EmbryoType;
  /** 착상일이 입력되면 미리 계산해서 폼에 보여주는 날짜 */
  preview: DerivedDates | null;
  isLoading: boolean;
  result: ImplantationResult | null;
  error: string | null;
}

export interface ImplantationPredictActions {
  setMotherBirthDate: (v: string) => void;
  setFatherBirthDate: (v: string) => void;
  setImplantationDate: (v: string) => void;
  setEmbryoType: (v: EmbryoType) => void;
  predict: () => void;
  reset: () => void;
}

export function useImplantationPredictor(): ImplantationPredictState & ImplantationPredictActions {
  // 부모 생년월일은 AI 페이지와 같은 키를 써서 한 번만 입력하면 되게 함
  const [motherBirthDate, setMotherBirthDate] = usePersistedState("ai:motherBirthDate:v1", "");
  const [fatherBirthDate, setFatherBirthDate] = usePersistedState("ai:fatherBirthDate:v1", "");
  const [implantationDate, setImplantationDate] = usePersistedState("implant:implantationDate:v1", "");
  const [embryoType, setEmbryoType] = usePersistedState<EmbryoType>("implant:embryoType:v1", "day5");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ImplantationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = implantationDate ? deriveDates(implantationDate, embryoType) : null;

  function predict() {
    setError(null);

    if (!motherBirthDate || !fatherBirthDate) {
      setError("부모 생년월일을 입력해주세요.");
      return;
    }
    if (!implantationDate) {
      setError("이식(착상)일을 입력해주세요.");
      return;
    }

    const { conceptionStart } = deriveDates(implantationDate, embryoType);
    if (motherBirthDate >= conceptionStart) {
      setError("이식(착상)일이 엄마 생년월일보다 한참 뒤여야 합니다.");
      return;
    }
    if (fatherBirthDate >= conceptionStart) {
      setError("이식(착상)일이 아빠 생년월일보다 한참 뒤여야 합니다.");
      return;
    }

    setIsLoading(true);
    setResult(null);

    // 분위기 연출용 딜레이
    const delay = 3500 + Math.random() * 1000;
    setTimeout(() => {
      try {
        const res = runImplantationPrediction(motherBirthDate, fatherBirthDate, implantationDate, embryoType);
        setResult(res);
        try {
          addHistory({
            page: "implantation",
            pageTitle: "착상일 종합 예측",
            resultEmoji: res.finalGender === "Boy" ? "👦" : "👧",
            resultLabel: res.finalGender === "Boy" ? "아들이에요" : "딸이에요",
            summary: `착상 ${implantationDate}`,
          });
        } catch {
          // 무시
        }
      } catch {
        setError("예측 중 오류가 발생했습니다.");
      }
      setIsLoading(false);
    }, delay);
  }

  function reset() {
    setResult(null);
    setError(null);
    setIsLoading(false);
  }

  return {
    motherBirthDate, fatherBirthDate, implantationDate, embryoType, preview,
    isLoading, result, error,
    setMotherBirthDate, setFatherBirthDate, setImplantationDate, setEmbryoType,
    predict, reset,
  };
}

/** "2026-03-02" → "2026년 3월 2일" (year: false 면 "3월 2일") */
export function formatKoreanDate(iso: string, opts: { year?: boolean } = {}): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return opts.year === false ? `${m}월 ${d}일` : `${y}년 ${m}월 ${d}일`;
}
