import { Component, input } from '@angular/core';
import { DomainModNotifyPolicy } from '../../../../../../generated-api';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { ModeratorNotifyPolicyPipe } from '../../../_pipes/moderator-notify-policy.pipe';
import { FieldTree, FormField } from '@angular/forms/signals';
import { DomainEditModerationModel } from '../domain-edit-model';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';

@Component({
    selector: 'app-domain-edit-moderation',
    templateUrl: './domain-edit-moderation.component.html',
    imports: [
        InfoBlockComponent,
        InfoIconComponent,
        ModeratorNotifyPolicyPipe,
        FormField,
        ValidationErrorsDirective,
    ],
})
export class DomainEditModerationComponent {

    /** Moderation settings field tree. */
    readonly fieldTree = input.required<FieldTree<DomainEditModerationModel>>();

    /** All available moderator notification policies. */
    readonly modNotifyPolicies = Object.values(DomainModNotifyPolicy);
}
