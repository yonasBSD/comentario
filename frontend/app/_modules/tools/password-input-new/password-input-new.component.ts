import { Component, computed, input, model, output, signal } from '@angular/core';
import { FormValueControl, ValidationError } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faEye, faEyeSlash, IconDefinition } from '@fortawesome/free-solid-svg-icons';

@Component({
    selector: 'app-password-input-new',
    templateUrl: './password-input-new.component.html',
    host: {
        class: 'input-group has-validation',
    },
    imports: [
        FaIconComponent,
    ],
})
export class PasswordInputNewComponent implements FormValueControl<string> {

    /** @implements FormValueControl */
    readonly value = model('');

    /** @implements FormValueControl */
    readonly disabled = input(false);

    /** @implements FormValueControl */
    readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);

    /** @implements FormValueControl */
    readonly valid = input<boolean>(false);

    /** @implements FormValueControl */
    readonly invalid = input<boolean>(false);

    /** @implements FormValueControl */
    readonly touched = input<boolean>(false);

    /** @implements FormValueControl */
    readonly touch = output<void>();

    /** @implements FormValueControl */
    readonly required = input(false);

    /** @implements FormValueControl */
    readonly maxLength = input<number | undefined>(63);

    /** Minimum *strong* password length. */
    readonly minStrongLength = input(8);

    /** Element ID. Is also used for the contained password input, constructed by adding the '_input' prefix. */
    readonly id = input<string>();

    /** Value of the autocomplete attribute for the input. */
    readonly autocomplete = input('off');

    /** Placeholder for the input. */
    readonly placeholder = input('');

    /** Whether to show/edit the password in plain text. */
    readonly plain = signal(false);

    /** ID of the input element. */
    readonly inputId = computed(() => {
        const id = this.id();
        return id ? `${id}_input` : undefined;
    });

    /** Icon to display on the "Show password" button. */
    readonly icon = computed<IconDefinition>(() => this.plain() ? faEye : faEyeSlash);

    togglePlain() {
        this.plain.update(b => !b);
    }

    onInput(target: EventTarget | null) {
        if (target) {
            this.value.set((target as HTMLInputElement).value);
        }
    }
}
