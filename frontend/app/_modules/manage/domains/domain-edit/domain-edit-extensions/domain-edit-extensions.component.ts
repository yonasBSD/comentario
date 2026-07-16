import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { DomainExtension } from '../../../../../../generated-api';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { NoDataComponent } from '../../../../tools/no-data/no-data.component';
import { ConfiguredDomainExtension } from '../domain-edit-model';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';

@Component({
    selector: 'app-domain-edit-extensions',
    templateUrl: './domain-edit-extensions.component.html',
    imports: [
        InfoBlockComponent,
        InfoIconComponent,
        FaIconComponent,
        NoDataComponent,
        FormField,
        ValidationErrorsDirective,
    ],
})
export class DomainEditExtensionsComponent {

    /** Extensions settings field tree. */
    readonly fieldTree = input.required<FieldTree<Record<string, ConfiguredDomainExtension>>>();

    /** Domain extensions enabled on the current instance. */
    readonly extensions = input<DomainExtension[]>();

    // Icons
    readonly faExclamationTriangle = faExclamationTriangle;

    /**
     * Find and return a form field tree for the given extension by its ID.
     * @param ext Extension to get a field tree for.
     */
    extTreeFor(ext: DomainExtension): FieldTree<ConfiguredDomainExtension> {
        return this.fieldTree()[ext.id];
    }

    /**
     * Get a HTML-safe ID for an extension. Replaces all dots with hyphens.
     * @param ext Extension to get ID for.
     */
    htmlIdFor(ext: DomainExtension): string {
        return `extension-${ext.id.replaceAll('.', '-')}`;
    }
}
