import { Component, inject, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { first } from 'rxjs';
import { ConfigService } from '../../../../_services/config.service';
import { DomainExtension } from '../../../../../generated-api';
import { InfoBlockComponent } from '../../../tools/info-block/info-block.component';
import { ExternalLinkDirective } from '../../../tools/_directives/external-link.directive';
import { UpdatesBadgeComponent } from '../../badges/updates-badge/updates-badge.component';
import { DatetimePipe } from '../../_pipes/datetime.pipe';
import { InfoIconComponent } from '../../../tools/info-icon/info-icon.component';
import { IdentityProviderIconComponent } from '../../../tools/identity-provider-icon/identity-provider-icon.component';
import { CheckmarkComponent } from '../../../tools/checkmark/checkmark.component';

@Component({
    selector: 'app-static-config',
    templateUrl: './static-config.component.html',
    imports: [
        InfoBlockComponent,
        ExternalLinkDirective,
        UpdatesBadgeComponent,
        DatetimePipe,
        InfoIconComponent,
        IdentityProviderIconComponent,
        CheckmarkComponent,
        DecimalPipe,
    ],
})
export class StaticConfigComponent implements OnInit {

    private readonly configSvc = inject(ConfigService);

    extensions?: DomainExtension[];
    readonly isUpgradable = this.configSvc.isUpgradable;
    readonly latestRelease = this.configSvc.latestRelease;

    readonly cfg = this.configSvc.staticConfig;

    ngOnInit(): void {
        // Fetch enabled extensions
        this.configSvc.extensions.pipe(first()).subscribe(ex => this.extensions = ex);
    }
}
