import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { MockProvider } from 'ng-mocks';
import { DomainPageManagerComponent } from './domain-page-manager.component';
import { ApiGeneralService } from '../../../../../../generated-api';
import { mockConfigService, mockDomainSelector, mockViewFilterSortService } from '../../../../../_utils/_mocks.spec';

describe('DomainPageManagerComponent', () => {

    let component: DomainPageManagerComponent;
    let fixture: ComponentFixture<DomainPageManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    ReactiveFormsModule,
                    DomainPageManagerComponent,
                ],
                providers: [
                    MockProvider(ApiGeneralService, {domainPageList: () => of({pages: []} as any)}),
                    mockViewFilterSortService(),
                    mockConfigService(),
                    mockDomainSelector(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DomainPageManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
