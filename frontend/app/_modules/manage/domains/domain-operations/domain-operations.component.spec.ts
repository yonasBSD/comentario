import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { NgbCollapseModule } from '@ng-bootstrap/ng-bootstrap';
import { DomainOperationsComponent } from './domain-operations.component';
import { provideMockApiGeneralService, provideMockDomainEventService, provideMockDomainSelectorService, provideMockToastService } from '../../../../_utils/_mocks.spec';

describe('DomainOperationsComponent', () => {

    let component: DomainOperationsComponent;
    let fixture: ComponentFixture<DomainOperationsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    FontAwesomeTestingModule,
                    NgbCollapseModule,
                    DomainOperationsComponent,
                ],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                    provideMockDomainEventService(),
                    provideMockDomainSelectorService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainOperationsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
