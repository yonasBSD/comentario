import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { CommentPropertiesComponent } from './comment-properties.component';
import { MockHighlightDirective, provideMockApiGeneralService, provideMockDialogService, provideMockDomainSelectorService, provideMockHighlightLoaderStub } from '../../../../../_utils/_mocks.spec';

describe('CommentPropertiesComponent', () => {

    let component: CommentPropertiesComponent;
    let fixture: ComponentFixture<CommentPropertiesComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    FontAwesomeTestingModule,
                    CommentPropertiesComponent,
                    MockHighlightDirective,
                ],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDialogService(),
                    provideMockDomainSelectorService(),
                    provideMockHighlightLoaderStub(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(CommentPropertiesComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
