import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { DomainUserEditComponent } from './domain-user-edit.component';
import { provideMockApiGeneralService, provideMockDomainSelectorService, provideMockToastService } from '../../../../../_utils/_mocks.spec';

describe('DomainUserEditComponent', () => {

    let component: DomainUserEditComponent;
    let fixture: ComponentFixture<DomainUserEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    ReactiveFormsModule,
                    DomainUserEditComponent,
                ],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                    provideMockDomainSelectorService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DomainUserEditComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
