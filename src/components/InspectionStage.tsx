import { Component, lazy, Suspense } from 'react';
import { LoaderCircle } from './Icons';
import type { SingleCardStageProps } from './SingleCardStage';

type Props = SingleCardStageProps & { onClose: () => void; waitingForViewer?: boolean };

function Loading({ onClose, autoFocus }: Pick<Props, 'onClose'> & { autoFocus: boolean }) {
  return (
    <div className="sky-loading justify-items-center gap-3">
      <p role="status"><LoaderCircle size={28}/>正在展开卡牌</p>
      <button type="button" autoFocus={autoFocus} className="px-4 py-3 underline" onClick={onClose}>关闭精赏</button>
    </div>
  );
}

const Stage = lazy(async () => {
  const { SingleCardStage } = await import('./SingleCardStage');
  return {
    default: ({ waitingForViewer, ...stage }: Props) =>
      waitingForViewer ? <Loading onClose={stage.onClose} autoFocus /> : <SingleCardStage {...stage} />,
  };
});

export class InspectionStage extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="sky-loading justify-items-center gap-4 px-6 text-center">
          <p role="alert" className="text-lg font-semibold text-[var(--ink-primary)]">暂时无法打开精赏</p>
          <p>可以先关闭精赏。重新加载页面会中断当前操作。</p>
          <button type="button" autoFocus className="glass-cta-primary rounded-full px-6 py-3" onClick={this.props.onClose}>
            关闭精赏
          </button>
          <button type="button" className="px-4 py-3 underline" onClick={() => window.location.reload()}>
            重新加载页面
          </button>
        </div>
      );
    }

    return (
      <Suspense fallback={<Loading onClose={this.props.onClose} autoFocus={this.props.waitingForViewer !== undefined} />}>
        <Stage {...this.props} />
      </Suspense>
    );
  }
}
