import { Component, computed, input, output } from '@angular/core';
import { EnigmaModel } from '../models/enigma-catalog';
import { groupModels, modelFacts } from '../models/model-info';

/** Every Enigma in the catalog as a card, and what is special about the chosen one. */
@Component({
  selector: 'enigma-model-picker',
  template: `
    @for (group of groups(); track group.name) {
      <h4>{{ group.name }}</h4>
      <div class="cards" role="group" [attr.aria-label]="group.name">
        @for (card of group.models; track card.id) {
          <button type="button" [attr.data-model]="card.id" [attr.aria-pressed]="card.id === selected()?.id" (click)="modelChange.emit(card.id)">
            <b>{{ card.name }}</b>
            <span>{{ card.note }}</span>
          </button>
        }
      </div>
    }
    <ul aria-label="About this model">
      @for (fact of facts(); track fact) {
        <li>{{ fact }}</li>
      } @empty {
        <li>A custom machine, with wirings of its own. Pick a model to change its wheels.</li>
      }
    </ul>
  `,
  styles: `
    h4 { margin: 10px 0 6px; font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.1em; }
    h4:first-child { margin-top: 0; }
    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; }
    button { display: flex; flex-direction: column; text-align: left; padding: 10px 12px; background: var(--panel-2); border-radius: 10px; }
    button[aria-pressed='true'] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); background: var(--panel-3); }
    span { font-size: 11.5px; line-height: 1.35; color: var(--muted); }
    ul { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0; padding: 0; list-style: none; }
    li { padding: 2px 8px; font-size: 11px; color: var(--muted); background: var(--bg); border: 1px solid var(--line); border-radius: 999px; }
    @media (max-width: 760px) {
      .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      button { padding: 8px; }
    }
  `,
})
export class ModelPickerComponent {
  readonly models = input.required<readonly EnigmaModel[]>();
  /** `undefined` for a custom machine. */
  readonly selected = input<EnigmaModel>();

  /** The id of the model picked. */
  readonly modelChange = output<string>();

  protected readonly groups = computed(() => groupModels(this.models()));
  protected readonly facts = computed(() => {
    const model = this.selected();
    return model ? modelFacts(model) : [];
  });
}
