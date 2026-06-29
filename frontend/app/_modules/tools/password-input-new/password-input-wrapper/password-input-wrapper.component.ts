import { Component, computed, effect, ElementRef, input, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faEye, faEyeSlash, IconDefinition } from '@fortawesome/free-solid-svg-icons';

@Component({
    selector: 'app-password-input-wrapper',
    templateUrl: './password-input-wrapper.component.html',
    host: {
        // 'input-group' class makes the Show password button cling right of the input, and 'has-validation' fixes the
        // border-radius issue
        class: 'input-group has-validation',
    },
    imports: [
        FaIconComponent,
    ],
})
export class PasswordInputWrapperComponent {

    /** Host password input element. */
    readonly input = input.required<ElementRef<HTMLInputElement>>();

    /** Whether the show password button is disabled. */
    readonly disabled = input(false);

    /** Whether to show/edit the password in plain text. */
    readonly plain = signal(false);

    /** Icon to display on the "Show password" button. */
    readonly icon = computed<IconDefinition>(() => this.plain() ? faEye : faEyeSlash);

    togglePlain() {
        this.plain.update(b => !b);
    }

    constructor() {
        effect(() => this.input().nativeElement.type = this.plain() ? 'text' : 'password');
    }
}
