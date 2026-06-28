import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ValidationErrorsComponent } from './validation-errors.component';

describe('ValidationErrorsComponent', () => {

    let component: ValidationErrorsComponent;
    let fixture: ComponentFixture<ValidationErrorsComponent>;

    beforeEach(async () => {
        const mockField = signal({
            touched: signal(false),
            valid:   signal(false),
            invalid: signal(false),
        });
        await TestBed.configureTestingModule({
            imports: [ValidationErrorsComponent],
        })
            .compileComponents();

        fixture = TestBed.createComponent(ValidationErrorsComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('formField', mockField);
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
