import { PageLayout } from "@/shared/ui/PageLayout";
import { PredictionHistoryPanel } from "@/shared/ui/PredictionHistoryPanel";
import { AiPredictLoading } from "@/features/ai-predict";
import {
  useImplantationPredictor,
  ImplantationPredictForm,
  ImplantationPredictResult,
} from "@/features/implantation-predict";

const LOADING_MESSAGES = [
  "착상일에서 수정일 거꾸로 계산 중",
  "음력 데이터 변환 중",
  "중국 황실 달력 분석 중",
  "마야 예측 공식 적용 중",
  "주역 49법 계산 중",
  "착상일 달의 위치 추적 중",
  "착상 요일의 행성 확인 중",
  "11가지 결과 종합 중",
  "최종 예측 생성 중",
];

export default function ImplantationPage() {
  const {
    motherBirthDate, fatherBirthDate, implantationDate, embryoType, preview,
    isLoading, result, error,
    setMotherBirthDate, setFatherBirthDate, setImplantationDate, setEmbryoType,
    predict, reset,
  } = useImplantationPredictor();

  return (
    <PageLayout
      title="착상일 종합 예측"
      description="시험관 이식일이나 착상일만 알면, 수정일을 거꾸로 계산해 여러 예측법을 한 번에 돌려봐요"
    >
      {isLoading ? (
        <AiPredictLoading
          messages={LOADING_MESSAGES}
          icon="🌱"
          caption="11가지 예측 방법을 종합하고 있어요"
        />
      ) : result ? (
        <ImplantationPredictResult result={result} onReset={reset} />
      ) : (
        <div className="w-full max-w-sm space-y-5">
          <ImplantationPredictForm
            motherBirthDate={motherBirthDate}
            fatherBirthDate={fatherBirthDate}
            implantationDate={implantationDate}
            embryoType={embryoType}
            preview={preview}
            error={error}
            onMotherBirthDateChange={setMotherBirthDate}
            onFatherBirthDateChange={setFatherBirthDate}
            onImplantationDateChange={setImplantationDate}
            onEmbryoTypeChange={setEmbryoType}
            onPredict={predict}
          />
          <PredictionHistoryPanel />
        </div>
      )}
    </PageLayout>
  );
}
