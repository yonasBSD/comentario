import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { MockProvider } from 'ng-mocks';
import { DomainUserManagerComponent } from './domain-user-manager.component';
import { ApiGeneralService } from '../../../../../../generated-api';
import { mockConfigService, mockDomainSelector, mockViewFilterSortService } from '../../../../../_utils/_mocks.spec';

describe('DomainUserManagerComponent', () => {

    let component: DomainUserManagerComponent;
    let fixture: ComponentFixture<DomainUserManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    ReactiveFormsModule,
                    FontAwesomeTestingModule,
                    DomainUserManagerComponent,
                ],
                providers: [
                    MockProvider(ApiGeneralService),
                    mockViewFilterSortService(),
                    mockConfigService(),
                    mockDomainSelector(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DomainUserManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
