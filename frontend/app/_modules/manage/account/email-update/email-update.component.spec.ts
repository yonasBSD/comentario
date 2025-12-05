import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EmailUpdateComponent } from './email-update.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockAuthService } from '../../../../_utils/_mocks.spec';

describe('EmailUpdateComponent', () => {

    let component: EmailUpdateComponent;
    let fixture: ComponentFixture<EmailUpdateComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [EmailUpdateComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockAuthService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(EmailUpdateComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
