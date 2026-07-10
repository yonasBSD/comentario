import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FieldTree, form, FormField, FormRoot, maxLength, readonly } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { ApiGeneralService } from '../../../../../../generated-api';
import { processingStatus } from '../../../../../_utils/processing-status';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { ToastService } from '../../../../../_services/toast.service';
import { Paths } from '../../../../../_utils/consts';
import { SpinnerDirective } from '../../../../tools/_directives/spinner.directive';
import { resValue } from '../../../../../_utils/resource';
import { Schemas } from '../../../../../_utils/schemas';
import { SubmitFormDirective } from '../../../../tools/_directives/submit-form.directive';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';

@Component({
    selector: 'app-domain-page-edit',
    templateUrl: './domain-page-edit.component.html',
    imports: [
        SpinnerDirective,
        RouterLink,
        FormRoot,
        SubmitFormDirective,
        FormField,
        ValidationErrorsDirective,
    ],
})
export class DomainPageEditComponent {

    private readonly router            = inject(Router);
    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly toastSvc          = inject(ToastService);

    /** ID of the domain page to edit. */
    readonly id = input<string>();

    /** Whether the current user is a domain owner (or superuser). */
    readonly canManage = computed(() => this.domainSelectorSvc.domainMeta().canManageDomain);

    /** Resource of the domain page being edited. */
    readonly rsPage = rxResource({
        params: () => this.id() ? {id: this.id()!} : undefined,
        stream: ({params}) => this.api.domainPageGet(params.id),
    });

    readonly saving  = processingStatus();

    readonly domainPageEditModel = linkedSignal(() => {
        const page = resValue(this.rsPage)?.page;
        return {isReadonly: !!page?.isReadonly, path: page?.path ?? '', title: page?.title ?? ''};
    });

    readonly domainPageEditForm = form(
        this.domainPageEditModel,
        path => {
            // Page path, readonly unless the user is an owner
            Schemas.pagePath(path.path);
            readonly(path.path, {when: () => !this.canManage()});

            // Page title, readonly unless the user is an owner
            maxLength(path.title, 100);
            readonly(path.title, {when: () => !this.canManage()});
        },
        {submission: {action: f => this.submit(f)}});

    async submit(form: FieldTree<ReturnType<typeof this.domainPageEditModel>>) {
        const page = resValue(this.rsPage)?.page;
        if (!page) {
            return;
        }

        // Submit the form
        await this.saving.asPromise(this.api.domainPageUpdate(page.id!, form().value()));

        // Add a success toast
        this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});

        // Go back to the domain page properties
        await this.router.navigate([Paths.manage.domains, page.domainId, 'pages', page.id]);
    }
}
