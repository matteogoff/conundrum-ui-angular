import { Component, ElementRef, afterRenderEffect, input, output, viewChild } from '@angular/core';
import { Message, StaleNotice, isLocked } from '@conundrum/shared-domain';

/** One tab per open message. */
@Component({
  selector: 'app-message-tabs',
  template: `
    <div #tabs class="tabs" role="tablist" aria-label="Messages">
      @for (m of messages(); track m.id) {
        <div role="presentation" [class]="'tab color-' + m.color" [class.on]="m.id === activeId()">
          <button type="button" role="tab" [attr.aria-selected]="m.id === activeId()" (click)="choose.emit(m.id)">
            <i aria-hidden="true"></i><span>{{ m.title }}</span>
            @if (isLocked(m)) { <small title="Has letters">●</small> }
            @if (stale().has(m.id)) { <small class="stale" title="Its setting has changed">!</small> }
          </button>
          <button type="button" class="close" [attr.aria-label]="'Close ' + m.title" (click)="closeTab.emit(m.id)">×</button>
        </div>
      }
    </div>
    <button type="button" class="add" [attr.aria-expanded]="adding()" (click)="add.emit()">+ New message</button>
  `,
  styles: `
    :host { display: flex; align-items: end; gap: 6px; border-bottom: 1px solid var(--line); }
    .tabs { display: flex; gap: 4px; overflow-x: auto; }
    .tab { display: flex; align-items: center; flex: none; border: 1px solid transparent; border-bottom: 0; border-radius: 10px 10px 0 0; color: var(--muted); }
    .tab.on { background: var(--panel); border-color: var(--line); box-shadow: inset 0 2px 0 var(--color); color: var(--text); }
    button { background: transparent; border-color: transparent; }
    [role='tab'] { display: flex; align-items: center; gap: 8px; padding: 9px 4px 9px 14px; }
    span { max-width: 14rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    i { width: 8px; height: 8px; border-radius: 50%; background: var(--color); }
    small { font-size: 8px; color: var(--faint); }
    .stale { font-size: 13px; font-weight: 700; color: var(--amber); }
    .close { padding: 2px 8px; margin-right: 4px; color: var(--faint); }
    .add { flex: none; margin-bottom: 2px; color: var(--accent); }
    .color-0 { --color: var(--accent); }
    .color-1 { --color: var(--amber); }
    .color-2 { --color: var(--cyan); }
    .color-3 { --color: var(--note); }
    .color-4 { --color: var(--ok); }
    .color-5 { --color: var(--err); }
    @media (max-width: 760px) {
      :host { flex-direction: column-reverse; align-items: stretch; }
      .add { align-self: start; }
    }
  `,
})
export class MessageTabsComponent {
  readonly messages = input.required<readonly Message[]>();
  readonly activeId = input.required<string | undefined>();
  readonly stale = input.required<ReadonlyMap<string, StaleNotice>>();
  /** Whether the list to start a new message from is open. */
  readonly adding = input(false);

  readonly choose = output<string>();
  readonly closeTab = output<string>();
  readonly add = output<void>();

  protected readonly isLocked = isLocked;
  private readonly tabs = viewChild.required<ElementRef<HTMLElement>>('tabs');

  constructor() {
    // With more tabs than fit, the open one must not be hidden past the edge.
    afterRenderEffect(() => {
      this.activeId();
      const open = this.tabs().nativeElement.querySelector('.on');
      open?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
  }
}
