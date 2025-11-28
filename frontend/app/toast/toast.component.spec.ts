import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { NgbToastModule } from '@ng-bootstrap/ng-bootstrap';
import { ToastComponent } from './toast.component';
import { MockHighlightDirective, provideMockAuthService, provideMockHighlightLoaderStub } from '../_utils/_mocks.spec';

describe('ToastComponent', () => {

    let component: ToastComponent;
    let fixture: ComponentFixture<ToastComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    NgbToastModule,
                    ToastComponent,
                    MockHighlightDirective,
                ],
                providers: [
                    provideMockAuthService(),
                    provideMockHighlightLoaderStub(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(ToastComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
