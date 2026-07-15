import { Component, inject, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { DynamicConfig } from '../../../../../_models/config';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { DomainEditAuthModel } from '../domain-edit-model';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';
import { ConfigService } from '../../../../../_services/config.service';
import { IdentityProviderIconComponent } from '../../../../tools/identity-provider-icon/identity-provider-icon.component';

@Component({
    selector: 'app-domain-edit-auth',
    templateUrl: './domain-edit-auth.component.html',
    imports: [
        InfoBlockComponent,
        InfoIconComponent,
        FormField,
        ValidationErrorsDirective,
        IdentityProviderIconComponent,
    ],
})
export class DomainEditAuthComponent {

    /** Auth settings field tree. */
    readonly fieldTree = input.required<FieldTree<DomainEditAuthModel>>();

    /** Domain configuration to edit. */
    readonly config = input<DynamicConfig>();

    /** Federated IdPs configured on the current instance. */
    readonly federatedIdps = inject(ConfigService).staticConfig.federatedIdps;

    // Icons
    readonly faExclamationTriangle = faExclamationTriangle;

    idpChange(event: Event, id: string) {
        const idps = this.fieldTree().fedIdps();

        // Checked: add IdP
        if ((event.target as HTMLInputElement).checked) {
            idps.value.update(ss => new Set(ss.add(id)));

        // Unchecked: remove IdP
        } else {
            idps.value.update(ss => ss.delete(id) ? new Set(ss) : ss);
        }
    }
}
