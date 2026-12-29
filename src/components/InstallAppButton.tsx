import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { KoreanAirLogo } from './KoreanAirLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)').matches;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(mq || nav.standalone);
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !('MSStream' in window);
}

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    isRunningStandalone()
  );
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setShowGuideModal(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // 이미 홈 화면 앱으로 실행 중이면 설치 버튼 숨김
  if (isStandalone) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const ios = isIosSafari();

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="홈 화면에 앱으로 설치 (비행기 모드 오프라인 지원)"
        className="focus-ring inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[#9BE3FA] border border-[#5AC2E7]/40 font-semibold text-[11px] transition-colors duration-150 whitespace-nowrap"
      >
        {deferredPrompt ? (
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">앱 설치</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="bg-white dark:bg-[#0E182E] text-slate-900 dark:text-slate-100 rounded-2xl border border-[#BFDBFE] dark:border-[#233860] shadow-xl max-w-sm w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <KoreanAirLogo variant="dark" className="w-9 h-9 shrink-0 dark:hidden" />
                <KoreanAirLogo variant="light" className="w-9 h-9 shrink-0 hidden dark:block" />
                <div>
                  <h2
                    id="pwa-install-title"
                    className="text-sm font-bold text-[#00256C] dark:text-[#9BE3FA]"
                  >
                    대한항공 타임테이블 앱 설치
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    기내 비행기 모드에서도 오프라인으로 조회 가능
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="닫기"
                className="focus-ring p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#192949]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {ios ? (
              <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200 bg-[#EFF6FF] dark:bg-[#13203B] rounded-xl p-3.5 border border-[#BFDBFE] dark:border-[#233860]">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#00256C] dark:bg-[#5AC2E7] text-white dark:text-[#041029] font-bold text-[10.5px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Safari 하단의{' '}
                    <strong className="inline-flex items-center gap-0.5 text-[#00256C] dark:text-[#9BE3FA]">
                      공유 버튼
                      <Share className="w-3 h-3" aria-hidden="true" />
                    </strong>
                    을 탭하세요.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#00256C] dark:bg-[#5AC2E7] text-white dark:text-[#041029] font-bold text-[10.5px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    메뉴를 올려{' '}
                    <strong className="text-[#00256C] dark:text-[#9BE3FA]">홈 화면에 추가</strong> →{' '}
                    <strong>추가</strong>를 누르면 앱으로 설치됩니다!
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200 bg-[#EFF6FF] dark:bg-[#13203B] rounded-xl p-3.5 border border-[#BFDBFE] dark:border-[#233860]">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#00256C] dark:bg-[#5AC2E7] text-white dark:text-[#041029] font-bold text-[10.5px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    브라우저 주소창 오른쪽의{' '}
                    <strong className="text-[#00256C] dark:text-[#9BE3FA]">앱 설치 아이콘</strong>{' '}
                    또는 우측 상단 메뉴(<strong>⋮</strong>)를 누르세요.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#00256C] dark:bg-[#5AC2E7] text-white dark:text-[#041029] font-bold text-[10.5px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    <strong className="text-[#00256C] dark:text-[#9BE3FA]">
                      앱 설치 / 홈 화면에 추가
                    </strong>
                    를 선택하면 독립 앱으로 설치됩니다!
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="focus-ring w-full py-2 rounded-lg bg-[#00256C] dark:bg-[#5AC2E7] hover:bg-[#1E3A8A] dark:hover:bg-[#47b3da] text-white dark:text-[#041029] font-bold text-xs transition-colors duration-150"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </>
  );
}
