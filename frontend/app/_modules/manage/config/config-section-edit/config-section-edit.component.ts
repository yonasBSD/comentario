import { Component, computed, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { LowerCasePipe, NgTemplateOutlet } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { DynamicConfig } from '../../../../_models/config';
import { TypedConfigItem } from '../../../../_models/typed-config-item';
import { InfoIconComponent } from '../../../tools/info-icon/info-icon.component';
import { DynConfigItemNamePipe } from '../../_pipes/dyn-config-item-name.pipe';
import { ValidationErrorsDirective } from '../../../tools/validation-errors/validation-errors.directive';

@Component({
    selector: 'app-config-section-edit',
    templateUrl: './config-section-edit.component.html',
    imports: [
        LowerCasePipe,
        NgTemplateOutlet,
        NgbTooltipModule,
        InfoIconComponent,
        FaIconComponent,
        DynConfigItemNamePipe,
        FormField,
        ValidationErrorsDirective,
    ],
})
export class ConfigSectionEditComponent {

    /** Configuration items field tree. */
    readonly fieldTree = input.required<FieldTree<Record<string, boolean | number | string>>>();

    /** The configuration being edited. */
    readonly config = input.required<DynamicConfig>();

    /** Section to render editors for. */
    readonly section = input.required<string>();

    /**
     * Base path for rendering info icons for each parameter, without the trailing slash. Optional, if not provided, no
     * info icons will appear.
     */
    readonly docsBasePath = input<string>();

    /** Config items. */
    readonly items = computed<TypedConfigItem[]>(() => this.config().bySection[this.section()]);

    // Icons
    readonly faRotateLeft = faRotateLeft;

    /**
     * Return whether the given config item has a non-default value.
     * @param item Configuration item.
     */
    isChanged(item: TypedConfigItem): boolean {
        return this.fieldTree()[item.key]().value() !== item.defaultVal;
    }

    /**
     * Return a field tree for a config item with the given key, casting it to a boolean field.
     * @param key Key of the configuration item.
     */
    asBooleanField(key: string): FieldTree<boolean> {
        return this.fieldTree()[key] as FieldTree<boolean>;
    }

    /**
     * Return a field tree for a config item with the given key, casting it to a numeric field.
     * @param key Key of the configuration item.
     */
    asNumberField(key: string): FieldTree<number> {
        return this.fieldTree()[key] as FieldTree<number>;
    }

    /**
     * Return a field tree for a config item with the given key, casting it to a string field.
     * @param key Key of the configuration item.
     */
    asStringField(key: string): FieldTree<string> {
        return this.fieldTree()[key] as FieldTree<string>;
    }

    /**
     * Revert the value of a control with the given key value to the item's default.
     */
    revert(item: TypedConfigItem, event: Event) {
        event.preventDefault();
        this.fieldTree()[item.key]().value.set(item.defaultVal);
    }
}
