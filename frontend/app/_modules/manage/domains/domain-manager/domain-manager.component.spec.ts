import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { MockProvider } from 'ng-mocks';
import { DomainManagerComponent } from './domain-manager.component';
import { ApiGeneralService } from '../../../../../generated-api';
import { mockConfigService, mockDomainSelector, mockViewFilterSortService } from '../../../../_utils/_mocks.spec';

describe('DomainManagerComponent', () => {

    let component: DomainManagerComponent;
    let fixture: ComponentFixture<DomainManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    ReactiveFormsModule,
                    FontAwesomeTestingModule,
                    DomainManagerComponent,
                ],
                providers: [
                    MockProvider(ApiGeneralService, {domainList: () => of({domains: []} as any)}),
                    mockViewFilterSortService(),
                    mockConfigService(),
                    mockDomainSelector(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
