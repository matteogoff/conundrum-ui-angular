import { Component, computed, input } from '@angular/core';
import { EnigmaModel } from '../models/enigma-catalog';
import { modelFacts } from '../models/model-info';

/** The model the setting is for, as the catalog describes it, and what is special about it. */
@Component({
  selector: 'enigma-chosen-model',
  template: `
    @if (model(); as chosen) {
      <div class="card" [attr.data-chosen-model]="chosen.id">
        <b>{{ chosen.name }}</b>
        @if (chosen.note; as note) {
          <span>{{ note }}</span>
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
    :host { display: flex; flex-direction: column; gap: 10px; }
    .card { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; background: var(--panel-3); border: 1px solid var(--accent); border-radius: 10px; }
    span { font-size: 11.5px; line-height: 1.35; color: var(--muted); }
    ul { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
    li { padding: 2px 8px; font-size: 11px; color: var(--muted); background: var(--bg); border: 1px solid var(--line); border-radius: 999px; }
  `,
})
export class ChosenModelComponent {
  /** `undefined` for a custom machine. */
  readonly model = input<EnigmaModel>();

  protected readonly facts = computed(() => {
    const model = this.model();
    return model ? modelFacts(model) : [];
  });
}
