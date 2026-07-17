import { Component, inject, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { DynamicConfig } from '../../../../../_models/config';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { DomainEditModel } from '../domain-edit-model';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';
import { ConfigService } from '../../../../../_services/config.service';
import { IdentityProviderIconComponent } from '../../../../tools/identity-provider-icon/identity-provider-icon.component';
import { FederatedIdentityProvider } from '../../../../../../generated-api';
import { ConfigSectionEditComponent } from '../../../config/config-section-edit/config-section-edit.component';

@Component({
    selector: 'app-domain-edit-auth',
    templateUrl: './domain-edit-auth.component.html',
    imports: [
        InfoBlockComponent,
        InfoIconComponent,
        FormField,
        ValidationErrorsDirective,
        IdentityProviderIconComponent,
        ConfigSectionEditComponent,
    ],
})
export class DomainEditAuthComponent {

    /** Domain settings field tree. */
    readonly fieldTree = input.required<FieldTree<DomainEditModel>>();

    /** Domain configuration to edit. */
    readonly config = input.required<DynamicConfig>();

    /** Federated IdPs configured on the current instance. */
    readonly federatedIdps = inject(ConfigService).staticConfig.federatedIdps;

    // Icons
    readonly faExclamationTriangle = faExclamationTriangle;

    /**
     * Find and return a form field tree (actually, its boolean 'enabled' value) for the given federated identity
     * provider by its ID.
     * @param idp Identity provider to get a field tree for.
     */
    idpTreeFor(idp: FederatedIdentityProvider): FieldTree<boolean> {
        return this.fieldTree().auth.federatedIdps[idp.id];
    }

    /**
     * Get a HTML-safe ID for an identity provider.
     * @param idp Identity provider to get ID for.
     */
    htmlIdFor(idp: FederatedIdentityProvider): string {
        return 'auth-' + idp.id.replaceAll(':', '-');
    }
}
