import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommentPropertiesComponent } from './comment-properties.component';
import { MockHighlightDirective, provideMockActivatedRoute, provideMockApiGeneralService, provideMockDialogService, provideMockDomainSelectorService, provideMockHighlightLoaderStub } from '../../../../../_utils/_mocks.spec';

describe('CommentPropertiesComponent', () => {

    let component: CommentPropertiesComponent;
    let fixture: ComponentFixture<CommentPropertiesComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [CommentPropertiesComponent, MockHighlightDirective],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDialogService(),
                    provideMockDomainSelectorService(),
                    provideMockHighlightLoaderStub(),
                    provideMockActivatedRoute(),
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
