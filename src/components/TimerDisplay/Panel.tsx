import { Component, createRef, type ReactNode } from 'react';
import { animate, canAnimate } from './motion';

type Props = { panel: string; rows: number; children: ReactNode };
type Snapshot = { height: number; outgoing?: HTMLElement };

// Capture the actual panel just before React replaces it, including any
// partially animated height. The outgoing copy has no listeners or focus.
export class Panel extends Component<Props> {
  private frame = createRef<HTMLDivElement>();
  private content = createRef<HTMLDivElement>();
  private resize?: Animation;
  private ghost?: HTMLElement;

  getSnapshotBeforeUpdate(prev: Props): Snapshot | null {
    const frame = this.frame.current;
    const content = this.content.current;
    if (!frame || !content || (prev.panel === this.props.panel && prev.rows === this.props.rows)) return null;
    if (!canAnimate()) return null;
    const height = frame.getBoundingClientRect().height;
    if (!height || prev.panel === this.props.panel) return { height };
    const outgoing = content.cloneNode(true) as HTMLElement;
    outgoing.inert = true;
    outgoing.setAttribute('aria-hidden', 'true');
    outgoing.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    const scroll = content.querySelector('.lap-scroll');
    if (scroll) outgoing.querySelector('.lap-scroll')!.setAttribute('data-scroll', String(scroll.scrollTop));
    outgoing.style.opacity = getComputedStyle(content).opacity;
    return { height, outgoing };
  }

  componentDidUpdate(prev: Props, _: unknown, snapshot: Snapshot | null) {
    const frame = this.frame.current;
    const content = this.content.current;
    if (!snapshot || !frame || !content) return;
    this.resize?.cancel();
    const target = content.getBoundingClientRect().height;
    if (target !== snapshot.height) {
      this.resize = animate(frame, [{ height: snapshot.height + 'px' }, { height: target + 'px' }], 400);
    }
    if (prev.panel === this.props.panel) return;
    this.ghost?.remove();
    const { outgoing } = snapshot;
    if (outgoing) {
      this.ghost = outgoing;
      frame.appendChild(outgoing);
      const scroll = outgoing.querySelector<HTMLElement>('[data-scroll]');
      if (scroll) scroll.scrollTop = Number(scroll.dataset.scroll);
      const fade = animate(
        outgoing,
        [
          { opacity: outgoing.style.opacity, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-8px)' },
        ],
        165,
      );
      const remove = () => {
        outgoing.remove();
        if (this.ghost === outgoing) this.ghost = undefined;
      };
      if (fade) fade.finished.then(remove, remove);
      else remove();
    }
    content.getAnimations().forEach((animation) => animation.cancel());
    if (target)
      animate(
        content,
        [
          { opacity: 0, transform: 'translateY(10px)' },
          { opacity: 0, transform: 'translateY(10px)', offset: 0.16 },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        380,
      );
  }

  render() {
    return (
      <div ref={this.frame} className="panel">
        <div ref={this.content} key={this.props.panel}>
          {this.props.children}
        </div>
      </div>
    );
  }
}
