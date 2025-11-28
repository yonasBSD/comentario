import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { DomainPageManagerComponent } from './domain-page-manager.component';
import { provideMockApiGeneralService, provideMockConfigService, provideMockDomainSelectorService, provideMockViewFilterSortService } from '../../../../../_utils/_mocks.spec';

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
                    provideMockApiGeneralService(),
                    provideMockViewFilterSortService(),
                    provideMockConfigService(),
                    provideMockDomainSelectorService(),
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
