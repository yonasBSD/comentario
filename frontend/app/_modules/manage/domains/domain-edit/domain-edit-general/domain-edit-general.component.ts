import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { CommentSort } from '../../../../../../generated-api';
import { DynamicConfig } from '../../../../../_models/config';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { CommentSortPipe } from '../../../_pipes/comment-sort.pipe';
import { DomainEditModel } from '../domain-edit-model';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';
import { DynConfigSectionNamePipe } from '../../../_pipes/dyn-config-section-name.pipe';
import { ConfigSectionEditComponent } from '../../../config/config-section-edit/config-section-edit.component';

@Component({
    selector: 'app-domain-edit-general',
    templateUrl: './domain-edit-general.component.html',
    imports: [
        InfoBlockComponent,
        InfoIconComponent,
        FaIconComponent,
        CommentSortPipe,
        NgbDropdownModule,
        FormField,
        ValidationErrorsDirective,
        DynConfigSectionNamePipe,
        ConfigSectionEditComponent,
    ],
})
export class DomainEditGeneralComponent {

    /** General settings field tree. */
    readonly fieldTree = input.required<FieldTree<DomainEditModel>>();

    /** Domain configuration to edit. */
    readonly config = input.required<DynamicConfig>();

    /** Whether the form is for creating a new domain, as opposed to editing an existing one. */
    readonly isNew = input(false);

    /** Possible sort orders. */
    readonly sorts = Object.values(CommentSort);

    // Icons
    readonly faExclamationTriangle = faExclamationTriangle;
}
