import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { UntilDestroy } from '@ngneat/until-destroy';
import { ApiGeneralService, ImportResult } from '../../../../../generated-api';
import { processingStatus } from '../../../../_utils/processing-status';
import { Paths } from '../../../../_utils/consts';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { XtraValidators } from '../../../../_utils/xtra-validators';
import { InfoIconComponent } from '../../../tools/info-icon/info-icon.component';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { ValidatableDirective } from '../../../tools/_directives/validatable.directive';
import { ConfigService } from '../../../../_services/config.service';

@UntilDestroy()
@Component({
    selector: 'app-domain-import',
    templateUrl: './domain-import.component.html',
    styleUrls: ['./domain-import.component.scss'],
    imports: [
        InfoIconComponent,
        FaIconComponent,
        ReactiveFormsModule,
        DecimalPipe,
        RouterLink,
        SpinnerDirective,
        NgOptimizedImage,
        ValidatableDirective,
    ],
})
export class DomainImportComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);

    readonly maxFileSize = inject(ConfigService).staticConfig.maxImportFileSize;

    /** Target domain ID. */
    readonly domainId = computed(() =>  this.domainSelectorSvc.domainMetaSignal()?.domain?.id);

    /** Import result. */
    readonly result = signal<ImportResult | undefined>(undefined);

    readonly Paths = Paths;
    readonly importing = processingStatus();
    readonly form = inject(FormBuilder).nonNullable.group({
        source: ['comentario' as 'comentario' | 'disqus' | 'wordpress', [Validators.required]],
        file:   [undefined as any, [Validators.required, XtraValidators.maxSize(this.maxFileSize)]],
    });

    // Icons
    readonly faCheck               = faCheck;
    readonly faExclamationTriangle = faExclamationTriangle;

    get source() {
        return this.form.controls.source.value;
    }

    set source(source: 'comentario' | 'disqus' | 'wordpress') {
        this.form.controls.source.setValue(source);
    }

    submit() {
        // Mark all controls touched to display validation results
        this.form.markAllAsTouched();

        // Submit the form if it's valid
        const id = this.domainId();
        if (this.form.valid && id) {
            const val = this.form.value;
            this.api.domainImport(id, val.source!, val.file)
                .pipe(this.importing.processing())
                .subscribe(r => {
                    this.result.set(r);

                    // Reload the domain to update its metrics
                    this.domainSelectorSvc.reload();
                });
        }
    }

    onFileSelected(event: Event) {
        this.form.controls.file.setValue((event.target as HTMLInputElement).files?.[0]);
    }
}
